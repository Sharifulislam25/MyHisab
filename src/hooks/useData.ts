import { useLiveQuery } from 'dexie-react-hooks';
import { buildDueItems } from '@/lib/reminders';
import { toISODate } from '@/utils/date';
import { useMemo } from 'react';
import { db } from '@/database/db';
import type { Category, CategoryKind, Contact, DebtWithStats, Transaction, Wallet } from '@/types';
import { computeWalletBalances, debtTotals, totalBalance } from '@/lib/finance';
import { debtRepository } from '@/repositories/debtRepository';
import { transactionRepository } from '@/repositories/transactionRepository';
import { settingsRepository, DEFAULT_SETTINGS, type AppSettings } from '@/repositories/settingsRepository';

export function useWallets(): Wallet[] | undefined {
  return useLiveQuery(() => db.wallets.orderBy('order').toArray(), []);
}

/** Live wallet balances: opening balance + every transaction effect. */
export function useWalletBalances() {
  const data = useLiveQuery(async () => {
    const [wallets, txs] = await Promise.all([db.wallets.orderBy('order').toArray(), db.transactions.toArray()]);
    const balances = computeWalletBalances(wallets, txs);
    return { wallets, balances, total: totalBalance(balances) };
  }, []);
  return data;
}

export function useCategories(): Category[] | undefined {
  return useLiveQuery(() => db.categories.orderBy('order').toArray(), []);
}

export function useCategoryTree(kind: CategoryKind, includeInactive = false) {
  const cats = useCategories();
  return useMemo(() => {
    if (!cats) return undefined;
    const list = cats.filter((c) => c.kind === kind && (includeInactive || c.isActive));
    const parents = list.filter((c) => !c.parentId);
    return parents.map((p) => ({ parent: p, children: list.filter((c) => c.parentId === p.id) }));
  }, [cats, kind, includeInactive]);
}

export function useTransactions(range?: { start: string; end: string }): Transaction[] | undefined {
  return useLiveQuery(() => (range ? transactionRepository.between(range.start, range.end) : transactionRepository.all()), [range?.start, range?.end]);
}

export function useRecentTransactions(limit = 8) {
  return useLiveQuery(() => transactionRepository.recent(limit), [limit]);
}

export function useTransaction(id: string | undefined) {
  return useLiveQuery(() => (id ? db.transactions.get(id) : undefined), [id]);
}

export function useDebts(): DebtWithStats[] | undefined {
  return useLiveQuery(() => debtRepository.listWithStats(), []);
}

export function useDebt(id: string | undefined) {
  return useLiveQuery(() => (id ? debtRepository.getWithStats(id) : undefined), [id]);
}

export function useDebtTotals() {
  const debts = useDebts();
  return useMemo(() => (debts ? debtTotals(debts) : undefined), [debts]);
}

export function useContacts(): Contact[] | undefined {
  return useLiveQuery(() => db.contacts.orderBy('name').toArray(), []);
}

export function useSettings(): AppSettings {
  return useLiveQuery(() => settingsRepository.getAll(), []) ?? DEFAULT_SETTINGS;
}

export function useWalletMap() {
  const wallets = useWallets();
  return useMemo(() => new Map((wallets ?? []).map((w) => [w.id, w])), [wallets]);
}

export function useProfile() {
  return useLiveQuery(() => db.profiles.get('me'), []);
}

export function useContact(id: string | undefined) {
  return useLiveQuery(() => (id ? db.contacts.get(id) : undefined), [id]);
}

export function useReminders() {
  return useLiveQuery(() => db.reminders.orderBy('date').toArray(), []);
}

/** Everything with a deadline (open debts with a due date + custom reminders), soonest first. */
export function useDueItems() {
  const debts = useDebts();
  const reminders = useReminders();
  const settings = useSettings();
  return useMemo(() => {
    if (!debts || !reminders) return undefined;
    return buildDueItems(debts, reminders, toISODate(), settings.reminderDaysBefore);
  }, [debts, reminders, settings.reminderDaysBefore]);
}
