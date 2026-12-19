import { db } from '@/database/db';
import type { DebtWithStats } from '@/types';
import { withStats } from '@/lib/finance';

export const debtRepository = {
  async listWithStats(): Promise<DebtWithStats[]> {
    const [debts, payments] = await Promise.all([db.debts.toArray(), db.debtPayments.toArray()]);
    return debts.map((d) => withStats(d, payments)).sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
  },
  async getWithStats(id: string): Promise<DebtWithStats | undefined> {
    const d = await db.debts.get(id);
    if (!d) return undefined;
    const payments = await db.debtPayments.where('debtId').equals(id).toArray();
    return withStats(d, payments);
  },
};
