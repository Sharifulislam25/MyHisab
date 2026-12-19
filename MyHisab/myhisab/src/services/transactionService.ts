/**
 * All writes that touch money go through this service. Every operation that affects
 * more than one record runs inside a single Dexie (IndexedDB) transaction, so a failure
 * never leaves half-written data behind.
 */
import { db } from '@/database/db';
import type { Category, Debt, DebtPayment, Transaction, TxType } from '@/types';
import { uuid } from '@/utils/id';
import { canRepay, withStats } from '@/lib/finance';
import { isDebtOpenType, isRepaymentType, TX_TYPE_META } from '@/lib/txTypes';
import { contactRepository } from '@/repositories/contactRepository';
import { fieldErrors, txInputSchema, ValidationError, type TxInput, type TxInputParsed } from './validation';
import { formatTaka } from '@/utils/money';

const TABLES = () => [db.transactions, db.debts, db.debtPayments, db.contacts, db.categories, db.wallets];

function parse(input: TxInput): TxInputParsed {
  const r = txInputSchema.safeParse(input);
  if (!r.success) throw new ValidationError(fieldErrors(r.error));
  return r.data;
}

const TRANSFER_SNAPSHOT = { categoryName: 'Transfer', categoryIcon: 'ArrowLeftRight', categoryColor: '#64748B' };

async function snapshot(v: TxInputParsed): Promise<Pick<Transaction, 'categoryId' | 'categoryName' | 'categoryIcon' | 'categoryColor'>> {
  if (v.type === 'transfer') return { categoryId: null, ...TRANSFER_SNAPSHOT };
  const cat: Category | undefined = v.categoryId ? await db.categories.get(v.categoryId) : undefined;
  if (!cat) throw new ValidationError({ categoryId: 'Category not found' });
  const expected = TX_TYPE_META[v.type].categoryKind;
  if (expected && cat.kind !== expected) throw new ValidationError({ categoryId: 'This category does not match the transaction type' });
  return { categoryId: cat.id, categoryName: cat.name, categoryIcon: cat.icon, categoryColor: cat.color };
}

async function assertWallets(v: TxInputParsed) {
  if (!(await db.wallets.get(v.walletId))) throw new ValidationError({ walletId: 'Wallet not found' });
  if (v.type === 'transfer' && v.toWalletId && !(await db.wallets.get(v.toWalletId))) throw new ValidationError({ toWalletId: 'Wallet not found' });
}

const expectedDirection = (t: TxType) => (t === 'repayment_received' ? 'lent' : 'borrowed');

async function loadDebtForRepayment(v: TxInputParsed, excludePaymentId?: string): Promise<Debt> {
  const debt = v.debtId ? await db.debts.get(v.debtId) : undefined;
  if (!debt) throw new ValidationError({ debtId: 'Debt not found' });
  if (debt.direction !== expectedDirection(v.type)) {
    throw new ValidationError({ debtId: v.type === 'repayment_received' ? 'Pick money you lent' : 'Pick money you borrowed' });
  }
  const stats = withStats(debt, await db.debtPayments.where('debtId').equals(debt.id).toArray());
  if (!canRepay(stats, v.amount, excludePaymentId)) {
    const paidOthers = stats.payments.filter((p) => p.id !== excludePaymentId).reduce((a, p) => a + p.amount, 0);
    throw new ValidationError({ amount: `Max repayable is ${formatTaka(debt.amount - paidOthers)}` });
  }
  return debt;
}

/** Create a transaction (and its debt / repayment rows where relevant). Returns the transaction id. */
export async function createTransaction(input: TxInput): Promise<string> {
  const v = parse(input);
  return db.transaction('rw', TABLES(), async () => {
    await assertWallets(v);
    const snap = await snapshot(v);
    const t = Date.now();
    const txId = uuid();
    const base: Transaction = {
      id: txId,
      type: v.type,
      amount: v.amount,
      ...snap,
      walletId: v.walletId,
      toWalletId: v.type === 'transfer' ? v.toWalletId : null,
      date: v.date,
      contactId: null,
      personName: v.personName,
      description: v.description,
      notes: v.notes,
      debtId: null,
      debtPaymentId: null,
      createdAt: t,
      updatedAt: t,
    };

    if (isDebtOpenType(v.type)) {
      const contact = await contactRepository.findOrCreate(v.personName);
      const debt: Debt = {
        id: uuid(),
        direction: v.type as 'lent' | 'borrowed',
        contactId: contact.id,
        personName: contact.name,
        amount: v.amount,
        date: v.date,
        dueDate: v.dueDate,
        walletId: v.walletId,
        description: v.description,
        notes: v.notes,
        transactionId: txId,
        createdAt: t,
        updatedAt: t,
      };
      await db.debts.add(debt);
      await db.transactions.add({ ...base, contactId: contact.id, personName: contact.name, debtId: debt.id });
      return txId;
    }

    if (isRepaymentType(v.type)) {
      const debt = await loadDebtForRepayment(v);
      const pay: DebtPayment = { id: uuid(), debtId: debt.id, amount: v.amount, date: v.date, walletId: v.walletId, notes: v.notes, transactionId: txId, createdAt: t, updatedAt: t };
      await db.debtPayments.add(pay);
      await db.transactions.add({ ...base, contactId: debt.contactId, personName: debt.personName, debtId: debt.id, debtPaymentId: pay.id });
      return txId;
    }

    let contactId: string | null = null;
    let personName = v.personName;
    if (personName) {
      const c = await contactRepository.findOrCreate(personName);
      contactId = c.id;
      personName = c.name;
    }
    await db.transactions.add({ ...base, contactId, personName });
    return txId;
  });
}

/** Update a transaction, keeping linked debt / repayment rows consistent. */
export async function updateTransaction(id: string, input: TxInput): Promise<void> {
  const v = parse(input);
  await db.transaction('rw', TABLES(), async () => {
    const cur = await db.transactions.get(id);
    if (!cur) throw new Error('Transaction not found');
    const linked = isDebtOpenType(cur.type) || isRepaymentType(cur.type);
    if (cur.type !== v.type && (linked || isDebtOpenType(v.type) || isRepaymentType(v.type))) {
      if (linked) throw new ValidationError({ type: 'Debt records cannot change type. Delete and re-create instead.' });
      // plain -> debt type: replace the record atomically
      await db.transactions.delete(id);
      await createTransaction(input);
      return;
    }
    await assertWallets(v);
    const snap = await snapshot(v);
    const t = Date.now();
    const patch: Partial<Transaction> = {
      type: v.type,
      amount: v.amount,
      ...snap,
      walletId: v.walletId,
      toWalletId: v.type === 'transfer' ? v.toWalletId : null,
      date: v.date,
      description: v.description,
      notes: v.notes,
      updatedAt: t,
    };

    if (isDebtOpenType(cur.type) && cur.debtId) {
      const debt = await db.debts.get(cur.debtId);
      if (!debt) throw new Error('Linked debt missing');
      const paid = (await db.debtPayments.where('debtId').equals(debt.id).toArray()).reduce((a, p) => a + p.amount, 0);
      if (v.amount < paid) throw new ValidationError({ amount: `Already repaid ${formatTaka(paid)} — amount cannot be lower` });
      const contact = await contactRepository.findOrCreate(v.personName || debt.personName);
      await db.debts.update(debt.id, { amount: v.amount, date: v.date, dueDate: v.dueDate, walletId: v.walletId, description: v.description, notes: v.notes, contactId: contact.id, personName: contact.name, updatedAt: t });
      await db.transactions.update(id, { ...patch, contactId: contact.id, personName: contact.name });
      return;
    }

    if (isRepaymentType(cur.type) && cur.debtPaymentId) {
      if (v.debtId !== cur.debtId) throw new ValidationError({ debtId: 'A repayment cannot be moved to another debt' });
      await loadDebtForRepayment(v, cur.debtPaymentId);
      await db.debtPayments.update(cur.debtPaymentId, { amount: v.amount, date: v.date, walletId: v.walletId, notes: v.notes, updatedAt: t });
      await db.transactions.update(id, patch);
      return;
    }

    let contactId: string | null = null;
    let personName = v.personName;
    if (personName) {
      const c = await contactRepository.findOrCreate(personName);
      contactId = c.id;
      personName = c.name;
    }
    await db.transactions.update(id, { ...patch, contactId, personName });
  });
}

/**
 * Delete a transaction. Deleting the transaction that opened a debt removes the debt,
 * all its repayments and their transactions. Deleting a repayment transaction removes
 * that repayment only.
 */
export async function deleteTransaction(id: string): Promise<void> {
  await db.transaction('rw', TABLES(), async () => {
    const tx = await db.transactions.get(id);
    if (!tx) return;
    if (isDebtOpenType(tx.type) && tx.debtId) {
      const pays = await db.debtPayments.where('debtId').equals(tx.debtId).toArray();
      await db.transactions.bulkDelete(pays.map((p) => p.transactionId));
      await db.debtPayments.bulkDelete(pays.map((p) => p.id));
      await db.debts.delete(tx.debtId);
    } else if (isRepaymentType(tx.type) && tx.debtPaymentId) {
      await db.debtPayments.delete(tx.debtPaymentId);
    }
    await db.transactions.delete(id);
  });
}

/** How many extra records a delete will remove (for the confirmation dialog). */
export async function deleteImpact(id: string): Promise<{ repayments: number }> {
  const tx = await db.transactions.get(id);
  if (!tx || !isDebtOpenType(tx.type) || !tx.debtId) return { repayments: 0 };
  return { repayments: await db.debtPayments.where('debtId').equals(tx.debtId).count() };
}

/* ---------- Debt helpers (thin wrappers so there is one code path) ---------- */

export interface DebtInput {
  direction: 'lent' | 'borrowed';
  personName: string;
  amount: number;
  date: string;
  dueDate: string | null;
  walletId: string;
  description: string;
  notes: string;
}

const debtCategory = (d: 'lent' | 'borrowed') => (d === 'lent' ? 'cat-loan' : 'cat-debt');

export async function createDebt(d: DebtInput): Promise<string> {
  const txId = await createTransaction({ type: d.direction, amount: d.amount, categoryId: await debtCategoryId(d.direction), walletId: d.walletId, toWalletId: null, date: d.date, personName: d.personName, description: d.description, notes: d.notes, dueDate: d.dueDate, debtId: null });
  const tx = await db.transactions.get(txId);
  return tx!.debtId!;
}

async function debtCategoryId(direction: 'lent' | 'borrowed'): Promise<string> {
  const preferred = await db.categories.get(debtCategory(direction));
  if (preferred) return preferred.id;
  const any = await db.categories.where('kind').equals('debt').first();
  if (!any) throw new Error('No debt category available');
  return any.id;
}

async function repaymentCategoryId(type: 'repayment_received' | 'repayment_made'): Promise<string> {
  const preferred = await db.categories.get(type === 'repayment_received' ? 'cat-debt-collection' : 'cat-repayment');
  if (preferred) return preferred.id;
  const any = await db.categories.where('kind').equals('debt').first();
  if (!any) throw new Error('No debt category available');
  return any.id;
}

export interface RepaymentInput {
  amount: number;
  date: string;
  walletId: string;
  notes: string;
}

export async function addRepayment(debtId: string, r: RepaymentInput): Promise<string> {
  const debt = await db.debts.get(debtId);
  if (!debt) throw new Error('Debt not found');
  const type = debt.direction === 'lent' ? 'repayment_received' : 'repayment_made';
  return createTransaction({ type, amount: r.amount, categoryId: await repaymentCategoryId(type), walletId: r.walletId, toWalletId: null, date: r.date, personName: debt.personName, description: `Repayment — ${debt.personName}`, notes: r.notes, dueDate: null, debtId });
}

export async function deleteDebt(debtId: string): Promise<void> {
  const debt = await db.debts.get(debtId);
  if (!debt) return;
  await deleteTransaction(debt.transactionId);
}
