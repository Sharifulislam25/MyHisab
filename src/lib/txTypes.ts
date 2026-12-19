import type { CategoryKind, TxType } from '@/types';

export interface TxTypeMeta {
  type: TxType;
  label: string;
  short: string;
  /** Which category list this type draws from. null = no category (transfer). */
  categoryKind: CategoryKind | null;
  /** Default category name picked automatically. */
  defaultCategory: string | null;
  /** +1 adds to the wallet, -1 takes from it, 0 = transfer (handled separately). */
  walletSign: 1 | -1 | 0;
  needsPerson: boolean;
  tone: 'income' | 'expense' | 'neutral';
  icon: string;
}

export const TX_TYPE_META: Record<TxType, TxTypeMeta> = {
  income: { type: 'income', label: 'Income', short: 'Income', categoryKind: 'income', defaultCategory: 'Salary', walletSign: 1, needsPerson: false, tone: 'income', icon: 'ArrowDownLeft' },
  expense: { type: 'expense', label: 'Expense', short: 'Expense', categoryKind: 'expense', defaultCategory: 'Food & Dining', walletSign: -1, needsPerson: false, tone: 'expense', icon: 'ArrowUpRight' },
  transportation: { type: 'transportation', label: 'Transportation', short: 'Transport', categoryKind: 'expense', defaultCategory: 'Transportation', walletSign: -1, needsPerson: false, tone: 'expense', icon: 'Bus' },
  lent: { type: 'lent', label: 'Money Lent', short: 'Lent', categoryKind: 'debt', defaultCategory: 'Loan', walletSign: -1, needsPerson: true, tone: 'expense', icon: 'HandCoins' },
  borrowed: { type: 'borrowed', label: 'Money Borrowed', short: 'Borrowed', categoryKind: 'debt', defaultCategory: 'Debt', walletSign: 1, needsPerson: true, tone: 'income', icon: 'HandHeart' },
  repayment_received: { type: 'repayment_received', label: 'Repayment Received', short: 'Got back', categoryKind: 'debt', defaultCategory: 'Debt Collection', walletSign: 1, needsPerson: true, tone: 'income', icon: 'ArrowDownToLine' },
  repayment_made: { type: 'repayment_made', label: 'Repayment Made', short: 'Paid back', categoryKind: 'debt', defaultCategory: 'Repayment', walletSign: -1, needsPerson: true, tone: 'expense', icon: 'ArrowUpFromLine' },
  transfer: { type: 'transfer', label: 'Wallet Transfer', short: 'Transfer', categoryKind: null, defaultCategory: null, walletSign: 0, needsPerson: false, tone: 'neutral', icon: 'ArrowLeftRight' },
};

/** Order used by the entry screen chips. */
export const TX_TYPE_ORDER: TxType[] = ['expense', 'income', 'transportation', 'lent', 'borrowed', 'repayment_received', 'repayment_made', 'transfer'];

export const isExpenseType = (t: TxType) => t === 'expense' || t === 'transportation';
export const isIncomeType = (t: TxType) => t === 'income';
export const isDebtType = (t: TxType) => t === 'lent' || t === 'borrowed' || t === 'repayment_received' || t === 'repayment_made';
export const isRepaymentType = (t: TxType) => t === 'repayment_received' || t === 'repayment_made';
export const isDebtOpenType = (t: TxType) => t === 'lent' || t === 'borrowed';
