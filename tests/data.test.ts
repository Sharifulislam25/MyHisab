import { beforeEach, describe, expect, it } from 'vitest';
import { db, MyHisabDB } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { computeWalletBalances, debtTotals } from '@/lib/finance';
import { addRepayment, createDebt, createTransaction, deleteDebt, deleteTransaction, updateTransaction } from '@/services/transactionService';
import { debtRepository } from '@/repositories/debtRepository';
import { categoryRepository } from '@/repositories/categoryRepository';
import { walletRepository } from '@/repositories/walletRepository';
import { buildBackup, clearAllData, inspectBackup, restoreBackup, buildTransactionsCsv } from '@/services/backupService';
import { ValidationError } from '@/services/validation';

async function balances() {
  const [w, t] = await Promise.all([db.wallets.toArray(), db.transactions.toArray()]);
  return computeWalletBalances(w, t);
}
const base = { categoryId: 'cat-food', toWalletId: null, personName: '', description: '', notes: '', dueDate: null, debtId: null } as const;

beforeEach(async () => {
  await Promise.all(db.all.map((t) => t.clear()));
  await ensureSeeded();
});

describe('seed', () => {
  it('creates exactly three wallets and default categories, idempotently', async () => {
    await ensureSeeded();
    await ensureSeeded();
    expect((await walletRepository.list()).map((w) => w.name)).toEqual(['Cash', 'Bank', 'bKash']);
    expect(await db.categories.where('kind').equals('expense').count()).toBe(10);
    expect(await db.categories.where('kind').equals('income').count()).toBe(6);
    expect(await db.categories.where('kind').equals('debt').count()).toBe(4);
  });
});

describe('transaction CRUD', () => {
  it('creates, edits and deletes with correct balances', async () => {
    await walletRepository.setOpeningBalance('wallet-cash', 1000_00);
    const inc = await createTransaction({ ...base, type: 'income', amount: 5000_00, categoryId: 'cat-salary', walletId: 'wallet-bank', date: '2026-12-01' });
    const exp = await createTransaction({ ...base, type: 'expense', amount: 250_00, walletId: 'wallet-cash', date: '2026-12-02', notes: 'Lunch with friends' });
    await createTransaction({ ...base, type: 'transfer', amount: 2000_00, categoryId: null, walletId: 'wallet-bank', toWalletId: 'wallet-bkash', date: '2026-12-03' });
    let b = await balances();
    expect(b).toEqual({ 'wallet-cash': 750_00, 'wallet-bank': 3000_00, 'wallet-bkash': 2000_00 });
    expect((await db.transactions.get(exp))!.notes).toBe('Lunch with friends');

    await updateTransaction(exp, { ...base, type: 'expense', amount: 400_00, walletId: 'wallet-bkash', date: '2026-12-02' });
    b = await balances();
    expect(b['wallet-cash']).toBe(1000_00);
    expect(b['wallet-bkash']).toBe(1600_00);

    await deleteTransaction(inc);
    b = await balances();
    expect(b['wallet-bank']).toBe(-2000_00);
    expect(await db.transactions.count()).toBe(2);
  });

  it('rejects invalid input', async () => {
    await expect(createTransaction({ ...base, type: 'expense', amount: 0, walletId: 'wallet-cash', date: '2026-12-01' })).rejects.toBeInstanceOf(ValidationError);
    await expect(createTransaction({ ...base, type: 'transfer', amount: 5, categoryId: null, walletId: 'wallet-cash', toWalletId: 'wallet-cash', date: '2026-12-01' })).rejects.toBeInstanceOf(ValidationError);
    await expect(createTransaction({ ...base, type: 'income', amount: 5, categoryId: 'cat-food', walletId: 'wallet-cash', date: '2026-12-01' })).rejects.toThrow(/does not match/);
    await expect(createTransaction({ ...base, type: 'lent', amount: 5, categoryId: 'cat-loan', walletId: 'wallet-cash', date: '2026-12-01' })).rejects.toThrow(/name/);
  });
});

describe('debts & repayments', () => {
  it('lend 10,000, get 3,000 back → 7,000 outstanding, wallet correct', async () => {
    await walletRepository.setOpeningBalance('wallet-cash', 20_000_00);
    const debtId = await createDebt({ direction: 'lent', personName: 'Rahim', amount: 10_000_00, date: '2026-12-01', dueDate: '2026-12-31', walletId: 'wallet-cash', description: '', notes: 'Borrowed for emergency' });
    expect((await balances())['wallet-cash']).toBe(10_000_00);

    const p1 = await addRepayment(debtId, { amount: 3_000_00, date: '2026-12-05', walletId: 'wallet-bkash', notes: 'Partial repayment received' });
    let d = (await debtRepository.getWithStats(debtId))!;
    expect(d.outstanding).toBe(7_000_00);
    expect(d.status).toBe('partial');
    let b = await balances();
    expect(b['wallet-cash']).toBe(10_000_00);
    expect(b['wallet-bkash']).toBe(3_000_00);

    // overpay rejected
    await expect(addRepayment(debtId, { amount: 7_000_01, date: '2026-12-06', walletId: 'wallet-cash', notes: '' })).rejects.toBeInstanceOf(ValidationError);

    // multiple repayments to full
    await addRepayment(debtId, { amount: 2_000_00, date: '2026-12-06', walletId: 'wallet-cash', notes: '' });
    await addRepayment(debtId, { amount: 5_000_00, date: '2026-12-07', walletId: 'wallet-cash', notes: '' });
    d = (await debtRepository.getWithStats(debtId))!;
    expect(d.status).toBe('paid');
    expect(d.payments).toHaveLength(3);
    expect(debtTotals([d]).receivable).toBe(0);
    expect((await balances())['wallet-cash']).toBe(17_000_00);

    // edit a repayment: lower first payment, then delete it
    const tx1 = (await db.transactions.get(p1))!;
    await updateTransaction(p1, { ...base, type: 'repayment_received', amount: 1_000_00, categoryId: tx1.categoryId, walletId: 'wallet-bkash', date: '2026-12-05', debtId });
    d = (await debtRepository.getWithStats(debtId))!;
    expect(d.outstanding).toBe(2_000_00);
    await deleteTransaction(p1);
    d = (await debtRepository.getWithStats(debtId))!;
    expect(d.outstanding).toBe(3_000_00);
    expect((await balances())['wallet-bkash']).toBe(0);

    // debt amount cannot go below repaid
    const open = (await db.transactions.get(d.transactionId))!;
    await expect(updateTransaction(open.id, { ...base, type: 'lent', amount: 6_000_00, categoryId: open.categoryId, walletId: 'wallet-cash', date: '2026-12-01', personName: 'Rahim' })).rejects.toThrow(/Already repaid/);

    // delete debt cascades
    await deleteDebt(debtId);
    expect(await db.debts.count()).toBe(0);
    expect(await db.debtPayments.count()).toBe(0);
    expect(await db.transactions.count()).toBe(0);
    expect((await balances())['wallet-cash']).toBe(20_000_00);
  });

  it('borrowing: payable and wallet move the right way; repayments never double count', async () => {
    const debtId = await createDebt({ direction: 'borrowed', personName: 'karim', amount: 5_000_00, date: '2026-12-01', dueDate: null, walletId: 'wallet-bank', description: '', notes: '' });
    await addRepayment(debtId, { amount: 1_500_00, date: '2026-12-02', walletId: 'wallet-bank', notes: '' });
    const all = await debtRepository.listWithStats();
    const t = debtTotals(all);
    expect(t.borrowed).toBe(5_000_00);
    expect(t.payable).toBe(3_500_00);
    expect((await balances())['wallet-bank']).toBe(3_500_00);
    // same contact reused regardless of case
    await createDebt({ direction: 'borrowed', personName: 'Karim', amount: 100, date: '2026-12-03', dueDate: null, walletId: 'wallet-bank', description: '', notes: '' });
    expect(await db.contacts.count()).toBe(1);
    // wrong direction rejected
    await expect(createTransaction({ ...base, type: 'repayment_received', amount: 100, categoryId: 'cat-debt-collection', walletId: 'wallet-cash', date: '2026-12-03', debtId })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('categories', () => {
  it('custom categories persist and history survives deactivation', async () => {
    const parent = await categoryRepository.create({ name: 'Groceries', kind: 'expense', icon: 'ShoppingCart', color: '#22C55E', parentId: null });
    const child = await categoryRepository.create({ name: 'Vegetables', kind: 'expense', icon: 'ShoppingCart', color: '#22C55E', parentId: parent.id });
    await expect(categoryRepository.create({ name: 'groceries', kind: 'expense', icon: 'Tag', color: '#22C55E', parentId: null })).rejects.toBeInstanceOf(ValidationError);

    const txId = await createTransaction({ ...base, type: 'expense', amount: 120_00, categoryId: child.id, walletId: 'wallet-cash', date: '2026-12-01' });

    // persistence: a fresh connection to the same IndexedDB sees them
    const other = new MyHisabDB('myhisab');
    expect((await other.categories.get(child.id))?.parentId).toBe(parent.id);
    other.close();

    await categoryRepository.update(child.id, { name: 'Veg & Fruit', kind: 'expense', icon: 'Tag', color: '#F97316', parentId: parent.id });
    expect((await db.transactions.get(txId))!.categoryName).toBe('Vegetables');

    expect(await categoryRepository.remove(parent.id)).toBe('deactivated');
    expect((await db.categories.get(child.id))!.isActive).toBe(false);
    expect((await db.transactions.get(txId))!.categoryName).toBe('Vegetables');

    await categoryRepository.setActive(parent.id, true);
    expect((await db.categories.get(parent.id))!.isActive).toBe(true);

    const unused = await categoryRepository.create({ name: 'Temp', kind: 'income', icon: 'Tag', color: '#22C55E', parentId: null });
    expect(await categoryRepository.remove(unused.id)).toBe('deleted');
  });
});

describe('backup & restore', () => {
  it('round-trips, merges without duplicates, and rejects bad files', async () => {
    await walletRepository.setOpeningBalance('wallet-bank', 999_00);
    await createTransaction({ ...base, type: 'expense', amount: 100_00, walletId: 'wallet-cash', date: '2026-12-01', notes: 'Electricity bill for December, "quoted"' });
    const debtId = await createDebt({ direction: 'lent', personName: 'Rahim', amount: 1_000_00, date: '2026-12-01', dueDate: null, walletId: 'wallet-cash', description: '', notes: '' });
    await addRepayment(debtId, { amount: 300_00, date: '2026-12-02', walletId: 'wallet-cash', notes: '' });
    const before = await balances();
    const backup = await buildBackup();
    const text = JSON.stringify(backup);

    await clearAllData();
    expect(await db.transactions.count()).toBe(0);
    expect(await db.wallets.count()).toBe(3);

    const check = await inspectBackup(text);
    expect(check.ok).toBe(true);
    await restoreBackup(check.backup!, 'replace');
    expect(await balances()).toEqual(before);
    expect((await debtRepository.getWithStats(debtId))!.outstanding).toBe(700_00);

    // merge same backup twice → no duplicates
    const again = await inspectBackup(text);
    expect(again.alreadyPresent).toBe(3);
    await restoreBackup(again.backup!, 'merge');
    await restoreBackup(again.backup!, 'merge');
    expect(await db.transactions.count()).toBe(3);
    expect(await db.debtPayments.count()).toBe(1);

    expect((await inspectBackup('not json')).ok).toBe(false);
    expect((await inspectBackup('{"app":"Other"}')).ok).toBe(false);
    const dup = structuredClone(backup);
    dup.data.transactions.push(dup.data.transactions[0]);
    expect((await inspectBackup(JSON.stringify(dup))).ok).toBe(false);
    const broken = structuredClone(backup);
    broken.data.transactions[0].walletId = 'nope';
    expect((await inspectBackup(JSON.stringify(broken))).errors.join()).toMatch(/missing wallet/);

    const csv = await buildTransactionsCsv();
    expect(csv.split('\r\n')).toHaveLength(4);
    expect(csv).toContain('"Electricity bill for December, ""quoted"""');
  });
});
