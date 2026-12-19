/** All monetary values are stored as integer paisa (৳1 = 100 paisa). */
export type Paisa = number;

/** ISO date string, YYYY-MM-DD (local date). */
export type ISODate = string;

export type WalletKind = 'cash' | 'bank' | 'bkash';

export interface Wallet {
  id: string;
  name: string;
  kind: WalletKind;
  openingBalance: Paisa;
  color: string;
  icon: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export type CategoryKind = 'expense' | 'income' | 'debt';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  parentId: string | null;
  isActive: boolean;
  isDefault: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export const TX_TYPES = [
  'income',
  'expense',
  'transportation',
  'lent',
  'borrowed',
  'repayment_received',
  'repayment_made',
  'transfer',
] as const;

export type TxType = (typeof TX_TYPES)[number];

export interface Transaction {
  id: string;
  type: TxType;
  amount: Paisa;
  /** null only for wallet transfers */
  categoryId: string | null;
  /** Snapshot of the category at the time of recording — keeps history intact. */
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  walletId: string;
  /** Destination wallet for transfers. */
  toWalletId: string | null;
  date: ISODate;
  contactId: string | null;
  personName: string;
  description: string;
  notes: string;
  /** Linked debt for lent / borrowed / repayment transactions. */
  debtId: string | null;
  /** Linked repayment row for repayment transactions. */
  debtPaymentId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  notes: string;
  /** Short description, e.g. "Cousin", "Office colleague". */
  description: string;
  /** Small JPEG data URL (resized on device), or '' */
  avatar: string;
  /** Archived contacts are hidden from lists; their history stays intact. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Local, single-user profile. Stored on this device only — not an account. */
export interface Profile {
  id: 'me';
  name: string;
  email: string;
  avatar: string;
  createdAt: number;
  updatedAt: number;
}

export type DebtDirection = 'lent' | 'borrowed';
export type DebtStatus = 'active' | 'partial' | 'paid';

export interface Debt {
  id: string;
  direction: DebtDirection;
  contactId: string;
  personName: string;
  amount: Paisa;
  date: ISODate;
  dueDate: ISODate | null;
  walletId: string;
  description: string;
  notes: string;
  /** The transaction that moved money when the debt was created. */
  transactionId: string;
  createdAt: number;
  updatedAt: number;
}

export interface DebtPayment {
  id: string;
  debtId: string;
  amount: Paisa;
  date: ISODate;
  walletId: string;
  notes: string;
  transactionId: string;
  createdAt: number;
  updatedAt: number;
}

export interface Setting {
  key: string;
  value: unknown;
}

export interface DebtWithStats extends Debt {
  paid: Paisa;
  outstanding: Paisa;
  status: DebtStatus;
  payments: DebtPayment[];
}

export type ReminderRepeat = 'none' | 'monthly' | 'yearly';

/** A user-made reminder (bills, payments, anything with a date). Debt due dates are shown automatically and are not stored here. */
export interface Reminder {
  id: string;
  title: string;
  date: ISODate;
  amount: Paisa | null;
  notes: string;
  repeat: ReminderRepeat;
  contactId: string | null;
  done: boolean;
  createdAt: number;
  updatedAt: number;
}
