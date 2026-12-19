import Dexie, { type EntityTable } from 'dexie';
import type { Category, Contact, Debt, DebtPayment, Profile, Reminder, Setting, Transaction, Wallet } from '@/types';

export class MyHisabDB extends Dexie {
  wallets!: EntityTable<Wallet, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  contacts!: EntityTable<Contact, 'id'>;
  debts!: EntityTable<Debt, 'id'>;
  debtPayments!: EntityTable<DebtPayment, 'id'>;
  settings!: EntityTable<Setting, 'key'>;
  profiles!: EntityTable<Profile, 'id'>;
  reminders!: EntityTable<Reminder, 'id'>;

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
    // v2: local profile + richer contacts. Existing rows are upgraded in place — no data is lost.
    this.version(2)
      .stores({ profiles: 'id' })
      .upgrade(async (tx) => {
        await tx.table('contacts').toCollection().modify((c: Partial<Contact>) => {
          c.description ??= '';
          c.avatar ??= '';
          c.archived ??= false;
          c.phone ??= '';
          c.notes ??= '';
        });
      });
    // v3: reminders (adds a table only; existing data untouched)
    this.version(3).stores({ reminders: 'id, date, contactId' });
  }

  /** All tables, for multi-record transactions. */
  get all() {
    return [this.wallets, this.categories, this.transactions, this.contacts, this.debts, this.debtPayments, this.settings, this.profiles, this.reminders];
  }
}

export const db = new MyHisabDB();

export const TABLE_NAMES = ['wallets', 'categories', 'transactions', 'contacts', 'debts', 'debtPayments', 'settings', 'profiles', 'reminders'] as const;
export type TableName = (typeof TABLE_NAMES)[number];
