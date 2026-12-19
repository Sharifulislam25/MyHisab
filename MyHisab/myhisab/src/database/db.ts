import Dexie, { type EntityTable } from 'dexie';
import type { Category, Contact, Debt, DebtPayment, Setting, Transaction, Wallet } from '@/types';

export class MyHisabDB extends Dexie {
  wallets!: EntityTable<Wallet, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  contacts!: EntityTable<Contact, 'id'>;
  debts!: EntityTable<Debt, 'id'>;
  debtPayments!: EntityTable<DebtPayment, 'id'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'myhisab') {
    super(name);
    this.version(1).stores({
      wallets: 'id, order',
      categories: 'id, kind, parentId, order',
      transactions: 'id, date, type, walletId, toWalletId, categoryId, contactId, debtId, createdAt',
      contacts: 'id, name',
      debts: 'id, direction, contactId, date, transactionId',
      debtPayments: 'id, debtId, date, transactionId',
      settings: 'key',
    });
  }

  /** All tables, for multi-record transactions. */
  get all() {
    return [this.wallets, this.categories, this.transactions, this.contacts, this.debts, this.debtPayments, this.settings];
  }
}

export const db = new MyHisabDB();

export const TABLE_NAMES = ['wallets', 'categories', 'transactions', 'contacts', 'debts', 'debtPayments', 'settings'] as const;
export type TableName = (typeof TABLE_NAMES)[number];
