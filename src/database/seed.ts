import type { Category, CategoryKind, Wallet } from '@/types';
import { db } from './db';

export const DEFAULT_WALLETS: Omit<Wallet, 'createdAt' | 'updatedAt'>[] = [
  { id: 'wallet-cash', name: 'Cash', kind: 'cash', openingBalance: 0, color: '#22C55E', icon: 'Banknote', order: 0 },
  { id: 'wallet-bank', name: 'Bank', kind: 'bank', openingBalance: 0, color: '#3B82F6', icon: 'Landmark', order: 1 },
  { id: 'wallet-bkash', name: 'bKash', kind: 'bkash', openingBalance: 0, color: '#E2136E', icon: 'Smartphone', order: 2 },
];

type SeedCat = [id: string, name: string, icon: string, color: string];

const EXPENSE: SeedCat[] = [
  ['cat-food', 'Food & Dining', 'Utensils', '#F97316'],
  ['cat-transport', 'Transportation', 'Bus', '#3B82F6'],
  ['cat-bills', 'Bills & Utilities', 'Receipt', '#EAB308'],
  ['cat-shopping', 'Shopping', 'ShoppingBag', '#EC4899'],
  ['cat-education', 'Education', 'GraduationCap', '#8B5CF6'],
  ['cat-health', 'Health', 'HeartPulse', '#EF4444'],
  ['cat-entertainment', 'Entertainment', 'Clapperboard', '#06B6D4'],
  ['cat-rent', 'Rent', 'House', '#A16207'],
  ['cat-personal', 'Personal', 'User', '#14B8A6'],
  ['cat-other', 'Other', 'CircleEllipsis', '#6B7280'],
];
const INCOME: SeedCat[] = [
  ['cat-salary', 'Salary', 'Briefcase', '#22C55E'],
  ['cat-freelancing', 'Freelancing', 'Laptop', '#10B981'],
  ['cat-business', 'Business', 'Store', '#84CC16'],
  ['cat-allowance', 'Allowance', 'Wallet', '#0EA5E9'],
  ['cat-gift', 'Gift', 'Gift', '#F43F5E'],
  ['cat-other-income', 'Other Income', 'CirclePlus', '#A3A3A3'],
];
const DEBT: SeedCat[] = [
  ['cat-loan', 'Loan', 'HandCoins', '#F59E0B'],
  ['cat-repayment', 'Repayment', 'ArrowUpFromLine', '#F97316'],
  ['cat-debt-collection', 'Debt Collection', 'ArrowDownToLine', '#22C55E'],
  ['cat-debt', 'Debt', 'Landmark', '#EF4444'],
];

function build(list: SeedCat[], kind: CategoryKind, t: number): Category[] {
  return list.map(([id, name, icon, color], i) => ({ id, name, kind, icon, color, parentId: null, isActive: true, isDefault: true, order: i, createdAt: t, updatedAt: t }));
}

export function defaultCategories(t = Date.now()): Category[] {
  return [...build(EXPENSE, 'expense', t), ...build(INCOME, 'income', t), ...build(DEBT, 'debt', t)];
}

export function defaultWallets(t = Date.now()): Wallet[] {
  return DEFAULT_WALLETS.map((w) => ({ ...w, createdAt: t, updatedAt: t }));
}

/** Idempotent: only seeds once (guarded by the `seeded` setting inside one DB transaction). */
export async function ensureSeeded(): Promise<void> {
  await db.transaction('rw', [db.wallets, db.categories, db.settings], async () => {
    const seeded = await db.settings.get('seeded');
    if (seeded?.value) return;
    const t = Date.now();
    if ((await db.wallets.count()) === 0) await db.wallets.bulkPut(defaultWallets(t));
    if ((await db.categories.count()) === 0) await db.categories.bulkPut(defaultCategories(t));
    await db.settings.bulkPut([
      { key: 'seeded', value: true },
      { key: 'defaultWalletId', value: 'wallet-cash' },
      { key: 'installedAt', value: t },
    ]);
  });
}
