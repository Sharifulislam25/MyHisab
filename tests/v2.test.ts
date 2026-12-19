import { beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { db, MyHisabDB } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { computeWalletBalances, totalsByPerson } from '@/lib/finance';
import { addRepayment, createDebt, createTransaction } from '@/services/transactionService';
import { contactAdmin } from '@/repositories/contactRepository';
import { profileRepository } from '@/repositories/profileRepository';
import { debtRepository } from '@/repositories/debtRepository';
import { buildBackup, inspectBackup, restoreBackup } from '@/services/backupService';

beforeEach(async () => {
  await Promise.all(db.all.map((t) => t.clear()));
  await ensureSeeded();
});

describe('database migration v1 → v2', () => {
  it('keeps every existing record and upgrades contacts', async () => {
    const name = 'legacy-db';
    const v1 = new Dexie(name);
    v1.version(1).stores({
      wallets: 'id, order', categories: 'id, kind, parentId, order', transactions: 'id, date, type, walletId, toWalletId, categoryId, contactId, debtId, createdAt',
      contacts: 'id, name', debts: 'id, direction, contactId, date, transactionId', debtPayments: 'id, debtId, date, transactionId', settings: 'key',
    });
    await v1.table('wallets').put({ id: 'wallet-cash', name: 'Cash', kind: 'cash', openingBalance: 500_00, color: '#000000', icon: 'Banknote', order: 0, createdAt: 1, updatedAt: 1 });
    await v1.table('contacts').put({ id: 'c1', name: 'Rahim', phone: '', notes: 'old note', createdAt: 1, updatedAt: 1 });
    await v1.table('transactions').put({ id: 't1', type: 'expense', amount: 100_00, categoryId: 'x', categoryName: 'Food', categoryIcon: 'Utensils', categoryColor: '#fff', walletId: 'wallet-cash', toWalletId: null, date: '2026-12-01', contactId: 'c1', personName: 'Rahim', description: '', notes: '', debtId: null, debtPaymentId: null, createdAt: 1, updatedAt: 1 });
    v1.close();

    const v2 = new MyHisabDB(name);
    await v2.open();
    expect(v2.verno).toBe(3);
    const c = await v2.contacts.get('c1');
    expect(c).toMatchObject({ name: 'Rahim', notes: 'old note', description: '', avatar: '', archived: false });
    expect(await v2.transactions.count()).toBe(1);
    const b = computeWalletBalances(await v2.wallets.toArray(), await v2.transactions.toArray());
    expect(b['wallet-cash']).toBe(400_00);
    expect(await v2.profiles.count()).toBe(0);
    v2.close();
  });
});

describe('profile', () => {
  it('creates, edits and validates the local profile', async () => {
    await expect(profileRepository.save({ name: ' ', email: '', avatar: '' })).rejects.toThrow(/name/);
    await expect(profileRepository.save({ name: 'Shariful', email: 'bad', avatar: '' })).rejects.toThrow(/email/);
    await profileRepository.save({ name: 'Shariful Islam', email: '', avatar: '' });
    const created = (await profileRepository.get())!.createdAt;
    await profileRepository.save({ name: 'Shariful', email: 's@example.com', avatar: 'data:image/jpeg;base64,AA' });
    const p = (await profileRepository.get())!;
    expect(p).toMatchObject({ name: 'Shariful', email: 's@example.com' });
    expect(p.createdAt).toBe(created);
    const other = new MyHisabDB('myhisab');
    expect((await other.profiles.get('me'))?.name).toBe('Shariful');
    other.close();
  });
});

describe('people', () => {
  it('reuses contacts, links records, keeps history on rename and delete', async () => {
    const rahim = await contactAdmin.create({ name: 'Rahim Uddin', phone: '017', description: 'Cousin', notes: '', avatar: '' });
    await expect(contactAdmin.create({ name: 'rahim uddin', phone: '', description: '', notes: '', avatar: '' })).rejects.toThrow(/already exists/);

    // picking the saved name from the transaction form links to the same contact
    const debtId = await createDebt({ direction: 'lent', personName: 'Rahim Uddin', amount: 10_000_00, date: '2026-12-01', dueDate: null, walletId: 'wallet-cash', description: '', notes: '' });
    await addRepayment(debtId, { amount: 3_000_00, date: '2026-12-02', walletId: 'wallet-cash', notes: '' });
    await createDebt({ direction: 'borrowed', personName: 'rahim uddin', amount: 2_000_00, date: '2026-12-03', dueDate: null, walletId: 'wallet-bank', description: '', notes: '' });
    const lunch = await createTransaction({ type: 'expense', amount: 500_00, categoryId: 'cat-food', walletId: 'wallet-cash', toWalletId: null, date: '2026-12-04', personName: 'Rahim Uddin', description: 'Lunch', notes: '', dueDate: null, debtId: null });
    expect(await db.contacts.count()).toBe(1);

    const linked = await db.transactions.where('contactId').equals(rahim.id).toArray();
    expect(linked).toHaveLength(4);
    expect((await db.transactions.get(lunch))!.contactId).toBe(rahim.id);

    const t = totalsByPerson(await debtRepository.listWithStats()).get(rahim.id)!;
    expect(t).toMatchObject({ lent: 10_000_00, borrowed: 2_000_00, receivable: 7_000_00, payable: 2_000_00, net: 5_000_00 });

    // rename updates display name everywhere, ids unchanged
    await contactAdmin.update(rahim.id, { name: 'Rahim U.', phone: '', description: '', notes: 'Pays late', avatar: '' });
    expect((await db.transactions.where('contactId').equals(rahim.id).toArray()).every((x) => x.personName === 'Rahim U.')).toBe(true);
    expect((await db.debts.get(debtId))!.personName).toBe('Rahim U.');

    // delete with history → archive only; nothing financial removed
    const before = { tx: await db.transactions.count(), debts: await db.debts.count(), pays: await db.debtPayments.count() };
    expect(await contactAdmin.remove(rahim.id)).toBe('archived');
    expect((await db.contacts.get(rahim.id))!.archived).toBe(true);
    expect({ tx: await db.transactions.count(), debts: await db.debts.count(), pays: await db.debtPayments.count() }).toEqual(before);

    // using the name again restores the same person
    await createTransaction({ type: 'income', amount: 100, categoryId: 'cat-gift', walletId: 'wallet-cash', toWalletId: null, date: '2026-12-05', personName: 'Rahim U.', description: '', notes: '', dueDate: null, debtId: null });
    expect((await db.contacts.get(rahim.id))!.archived).toBe(false);
    expect(await db.contacts.count()).toBe(1);

    // a contact with no records is really deleted
    const temp = await contactAdmin.create({ name: 'Temp', phone: '', description: '', notes: '', avatar: '' });
    expect(await contactAdmin.remove(temp.id)).toBe('deleted');
    expect(await db.contacts.get(temp.id)).toBeUndefined();
  });

  it('backups carry profile + contacts, and old v1 backups still restore', async () => {
    await profileRepository.save({ name: 'Me', email: '', avatar: '' });
    await contactAdmin.create({ name: 'Karim', phone: '018', description: 'Friend', notes: '', avatar: '' });
    const b = await buildBackup();
    expect(b.version).toBe(3);
    await Promise.all(db.all.map((t) => t.clear()));
    const ok = await inspectBackup(JSON.stringify(b));
    expect(ok.ok).toBe(true);
    await restoreBackup(ok.backup!, 'replace');
    expect((await profileRepository.get())!.name).toBe('Me');
    expect((await db.contacts.toArray())[0]).toMatchObject({ name: 'Karim', description: 'Friend' });

    const v1 = structuredClone(b) as unknown as { version: number; data: Record<string, unknown[]> };
    v1.version = 1;
    delete v1.data.profiles;
    v1.data.contacts = [{ id: 'old', name: 'Old Friend', phone: '', notes: '', createdAt: 1, updatedAt: 1 }];
    const chk = await inspectBackup(JSON.stringify(v1));
    expect(chk.ok).toBe(true);
    await restoreBackup(chk.backup!, 'replace');
    expect(await db.contacts.get('old')).toMatchObject({ archived: false, avatar: '', description: '' });
  });
});
