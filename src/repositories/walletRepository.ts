import { db } from '@/database/db';
import type { Paisa, Wallet } from '@/types';

export const walletRepository = {
  list(): Promise<Wallet[]> {
    return db.wallets.orderBy('order').toArray();
  },
  get(id: string) {
    return db.wallets.get(id);
  },
  async update(id: string, patch: Partial<Pick<Wallet, 'name' | 'openingBalance' | 'color'>>) {
    if (patch.openingBalance !== undefined && !Number.isSafeInteger(patch.openingBalance)) throw new Error('Invalid opening balance');
    if (patch.name !== undefined && !patch.name.trim()) throw new Error('Wallet name is required');
    await db.wallets.update(id, { ...patch, updatedAt: Date.now() });
  },
  async setOpeningBalance(id: string, amount: Paisa) {
    await this.update(id, { openingBalance: amount });
  },
};
