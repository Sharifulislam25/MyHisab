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
    if (found) return found;
    const t = Date.now();
    const c: Contact = { id: uuid(), name: clean, phone: '', notes: '', createdAt: t, updatedAt: t };
    await db.contacts.add(c);
    return c;
  },
};
