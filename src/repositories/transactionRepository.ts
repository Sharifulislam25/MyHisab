import { db } from '@/database/db';
import type { ISODate, Transaction } from '@/types';

const byNewest = (a: Transaction, b: Transaction) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date));

export const transactionRepository = {
  get(id: string) {
    return db.transactions.get(id);
  },
  async all(): Promise<Transaction[]> {
    return (await db.transactions.toArray()).sort(byNewest);
  },
  /** Uses the date index — efficient for month views. */
  async between(start: ISODate, end: ISODate): Promise<Transaction[]> {
    return (await db.transactions.where('date').between(start, end, true, true).toArray()).sort(byNewest);
  },
  async recent(limit = 8): Promise<Transaction[]> {
    const rows = await db.transactions.orderBy('date').reverse().limit(limit * 3).toArray();
    return rows.sort(byNewest).slice(0, limit);
  },
  async forWallet(walletId: string): Promise<Transaction[]> {
    const [a, b] = await Promise.all([
      db.transactions.where('walletId').equals(walletId).toArray(),
      db.transactions.where('toWalletId').equals(walletId).toArray(),
    ]);
    const map = new Map<string, Transaction>();
    for (const t of [...a, ...b]) map.set(t.id, t);
    return [...map.values()].sort(byNewest);
  },
};

export { byNewest };
