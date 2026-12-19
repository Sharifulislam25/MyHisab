import { db } from '@/database/db';
import type { Contact } from '@/types';
import { uuid } from '@/utils/id';

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export const contactRepository = {
  list(): Promise<Contact[]> {
    return db.contacts.orderBy('name').toArray();
  },
  /** Finds a contact by case-insensitive name, creating it if needed. Must run inside a rw transaction that includes contacts. */
  async findOrCreate(name: string): Promise<Contact> {
    const clean = name.trim().replace(/\s+/g, ' ');
    const all = await db.contacts.toArray();
    const found = all.find((c) => norm(c.name) === norm(clean));
    if (found) {
      if (found.archived) await db.contacts.update(found.id, { archived: false, updatedAt: Date.now() });
      return { ...found, archived: false };
    }
    const t = Date.now();
    const c: Contact = { id: uuid(), name: clean, phone: '', notes: '', description: '', avatar: '', archived: false, createdAt: t, updatedAt: t };
    await db.contacts.add(c);
    return c;
  },
};

export interface ContactInput {
  name: string;
  phone: string;
  description: string;
  notes: string;
  avatar: string;
}

function clean(i: ContactInput) {
  const name = i.name.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Name is required');
  if (name.length > 80) throw new Error('Name is too long');
  return { name, phone: i.phone.trim().slice(0, 30), description: i.description.trim().slice(0, 120), notes: i.notes.trim().slice(0, 2000), avatar: i.avatar };
}

export const contactAdmin = {
  async create(i: ContactInput): Promise<Contact> {
    const v = clean(i);
    return db.transaction('rw', db.contacts, async () => {
      const all = await db.contacts.toArray();
      const dup = all.find((c) => norm(c.name) === norm(v.name));
      if (dup && !dup.archived) throw new Error(`“${dup.name}” already exists`);
      const t = Date.now();
      if (dup) {
        await db.contacts.update(dup.id, { ...v, archived: false, updatedAt: t });
        return { ...dup, ...v, archived: false, updatedAt: t };
      }
      const c: Contact = { id: uuid(), ...v, archived: false, createdAt: t, updatedAt: t };
      await db.contacts.add(c);
      return c;
    });
  },

  /** Renaming updates the display name on linked records so history stays consistent. */
  async update(id: string, i: ContactInput): Promise<void> {
    const v = clean(i);
    await db.transaction('rw', db.contacts, db.transactions, db.debts, async () => {
      const cur = await db.contacts.get(id);
      if (!cur) throw new Error('Contact not found');
      const all = await db.contacts.toArray();
      if (all.some((c) => c.id !== id && norm(c.name) === norm(v.name))) throw new Error('Another person already has this name');
      const t = Date.now();
      await db.contacts.update(id, { ...v, updatedAt: t });
      if (cur.name !== v.name) {
        await db.transactions.where('contactId').equals(id).modify({ personName: v.name });
        await db.debts.where('contactId').equals(id).modify({ personName: v.name });
      }
    });
  },

  async usage(id: string): Promise<{ transactions: number; debts: number }> {
    const [transactions, debts] = await Promise.all([db.transactions.where('contactId').equals(id).count(), db.debts.where('contactId').equals(id).count()]);
    return { transactions, debts };
  },

  /**
   * Removes a person. If any record references them, they are archived instead:
   * hidden from People and pickers, while every transaction, debt and repayment
   * keeps its link and name. Never deletes financial records.
   */
  async remove(id: string): Promise<'deleted' | 'archived'> {
    return db.transaction('rw', db.contacts, db.transactions, db.debts, async () => {
      const u = await this.usage(id);
      if (u.transactions + u.debts > 0) {
        await db.contacts.update(id, { archived: true, updatedAt: Date.now() });
        return 'archived';
      }
      await db.contacts.delete(id);
      return 'deleted';
    });
  },

  async restore(id: string) {
    await db.contacts.update(id, { archived: false, updatedAt: Date.now() });
  },
};
