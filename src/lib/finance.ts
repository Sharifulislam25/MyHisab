/**
 * Centralised financial calculation rules for MyHisab.
 * Pure functions only — no database or UI access — so they are easy to test and reuse
 * (e.g. in a future Expo app).
 *
 * Rules
 *  - Income increases wallet balance.
 *  - Expense / Transportation decrease wallet balance.
 *  - Money lent decreases wallet, increases receivable.
 *  - Money borrowed increases wallet, increases payable.
 *  - Repayment received increases wallet, decreases receivable.
 *  - Repayment made decreases wallet, decreases payable.
 *  - Transfers move money between wallets and are never income or expense.
 *  - Debt balances are derived from the debt + its repayment rows only (never from both
 *    transactions and payments), so repayments are never double-counted.
 */
import type { Debt, DebtPayment, DebtStatus, DebtWithStats, Paisa, Transaction, Wallet } from '@/types';
import { TX_TYPE_META, isExpenseType } from './txTypes';

/** Signed effect of a transaction on one wallet, in paisa. */
export function walletEffect(tx: Pick<Transaction, 'type' | 'amount' | 'walletId' | 'toWalletId'>, walletId: string): Paisa {
  if (tx.type === 'transfer') {
    let d = 0;
    if (tx.walletId === walletId) d -= tx.amount;
    if (tx.toWalletId === walletId) d += tx.amount;
    return d;
  }
  if (tx.walletId !== walletId) return 0;
  return TX_TYPE_META[tx.type].walletSign * tx.amount;
}

export function computeWalletBalances(wallets: Wallet[], txs: Transaction[]): Record<string, Paisa> {
  const out: Record<string, Paisa> = {};
  for (const w of wallets) out[w.id] = w.openingBalance;
  for (const tx of txs) {
    if (tx.type === 'transfer') {
      if (tx.walletId in out) out[tx.walletId] -= tx.amount;
      if (tx.toWalletId && tx.toWalletId in out) out[tx.toWalletId] += tx.amount;
    } else if (tx.walletId in out) {
      out[tx.walletId] += TX_TYPE_META[tx.type].walletSign * tx.amount;
    }
  }
  return out;
}

export function totalBalance(balances: Record<string, Paisa>): Paisa {
  return Object.values(balances).reduce((a, b) => a + b, 0);
}

export interface PeriodSummary {
  income: Paisa;
  expense: Paisa;
  net: Paisa;
  lent: Paisa;
  borrowed: Paisa;
  repaymentReceived: Paisa;
  repaymentMade: Paisa;
  transfers: Paisa;
  count: number;
}

export function summarize(txs: Transaction[]): PeriodSummary {
  const s: PeriodSummary = { income: 0, expense: 0, net: 0, lent: 0, borrowed: 0, repaymentReceived: 0, repaymentMade: 0, transfers: 0, count: txs.length };
  for (const tx of txs) {
    switch (tx.type) {
      case 'income': s.income += tx.amount; break;
      case 'expense':
      case 'transportation': s.expense += tx.amount; break;
      case 'lent': s.lent += tx.amount; break;
      case 'borrowed': s.borrowed += tx.amount; break;
      case 'repayment_received': s.repaymentReceived += tx.amount; break;
      case 'repayment_made': s.repaymentMade += tx.amount; break;
      case 'transfer': s.transfers += tx.amount; break;
    }
  }
  s.net = s.income - s.expense;
  return s;
}

export function debtStatus(amount: Paisa, paid: Paisa): DebtStatus {
  if (paid <= 0) return 'active';
  if (paid >= amount) return 'paid';
  return 'partial';
}

export function withStats(debt: Debt, payments: DebtPayment[]): DebtWithStats {
  const mine = payments.filter((p) => p.debtId === debt.id).sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date.localeCompare(b.date)));
  const paid = mine.reduce((a, p) => a + p.amount, 0);
  return { ...debt, payments: mine, paid, outstanding: Math.max(0, debt.amount - paid), status: debtStatus(debt.amount, paid) };
}

export interface DebtTotals {
  lent: Paisa;
  borrowed: Paisa;
  received: Paisa;
  repaid: Paisa;
  receivable: Paisa;
  payable: Paisa;
}

export function debtTotals(debts: DebtWithStats[]): DebtTotals {
  const t: DebtTotals = { lent: 0, borrowed: 0, received: 0, repaid: 0, receivable: 0, payable: 0 };
  for (const d of debts) {
    if (d.direction === 'lent') {
      t.lent += d.amount;
      t.received += d.paid;
      t.receivable += d.outstanding;
    } else {
      t.borrowed += d.amount;
      t.repaid += d.paid;
      t.payable += d.outstanding;
    }
  }
  return t;
}

export interface CategorySlice {
  key: string;
  name: string;
  color: string;
  icon: string;
  value: Paisa;
}

/** Category-wise spending, grouped by parent category when one exists. */
export function expenseByCategory(txs: Transaction[], parentOf: (categoryId: string | null) => { id: string; name: string; color: string; icon: string } | null): CategorySlice[] {
  const map = new Map<string, CategorySlice>();
  for (const tx of txs) {
    if (!isExpenseType(tx.type)) continue;
    const parent = parentOf(tx.categoryId);
    const key = parent?.id ?? tx.categoryId ?? tx.categoryName;
    const cur = map.get(key) ?? { key, name: parent?.name ?? tx.categoryName, color: parent?.color ?? tx.categoryColor, icon: parent?.icon ?? tx.categoryIcon, value: 0 };
    cur.value += tx.amount;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.value - a.value);
}

/** Validate that a repayment fits the outstanding balance. */
export function canRepay(debt: DebtWithStats, amount: Paisa, excludePaymentId?: string): boolean {
  const paidOthers = debt.payments.filter((p) => p.id !== excludePaymentId).reduce((a, p) => a + p.amount, 0);
  return amount > 0 && paidOthers + amount <= debt.amount;
}

export interface PersonTotals {
  lent: Paisa;
  borrowed: Paisa;
  received: Paisa;
  repaid: Paisa;
  receivable: Paisa;
  payable: Paisa;
  /** receivable − payable: positive means they owe you. */
  net: Paisa;
  openDebts: number;
}

/** Per-person debt totals, keyed by contactId. */
export function totalsByPerson(debts: DebtWithStats[]): Map<string, PersonTotals> {
  const out = new Map<string, PersonTotals>();
  for (const d of debts) {
    const t = out.get(d.contactId) ?? { lent: 0, borrowed: 0, received: 0, repaid: 0, receivable: 0, payable: 0, net: 0, openDebts: 0 };
    if (d.direction === 'lent') { t.lent += d.amount; t.received += d.paid; t.receivable += d.outstanding; }
    else { t.borrowed += d.amount; t.repaid += d.paid; t.payable += d.outstanding; }
    if (d.outstanding > 0) t.openDebts++;
    t.net = t.receivable - t.payable;
    out.set(d.contactId, t);
  }
  return out;
}
