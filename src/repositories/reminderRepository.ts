import { db } from '@/database/db';
import type { Reminder, ReminderRepeat } from '@/types';
import { uuid } from '@/utils/id';
import { nextOccurrence } from '@/lib/reminders';

export interface ReminderInput { title: string; date: string; amount: number | null; notes: string; repeat: ReminderRepeat; contactId: string | null }

function clean(i: ReminderInput) {
  const title = i.title.trim();
  if (!title) throw new Error('Give the reminder a title');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) throw new Error('Pick a date');
  if (i.amount != null && (!Number.isSafeInteger(i.amount) || i.amount <= 0)) throw new Error('Amount must be more than 0');
  return { title: title.slice(0, 100), date: i.date, amount: i.amount, notes: i.notes.trim().slice(0, 1000), repeat: i.repeat, contactId: i.contactId };
}

export const reminderRepository = {
  async create(i: ReminderInput): Promise<Reminder> {
    const t = Date.now();
    const r: Reminder = { id: uuid(), ...clean(i), done: false, createdAt: t, updatedAt: t };
    await db.reminders.add(r);
    return r;
  },
  async update(id: string, i: ReminderInput) {
    await db.reminders.update(id, { ...clean(i), updatedAt: Date.now() });
  },
  /** One-off reminders are marked done; repeating ones move to their next date. */
  async complete(id: string): Promise<'done' | 'rescheduled'> {
    return db.transaction('rw', db.reminders, async () => {
      const r = await db.reminders.get(id);
      if (!r) throw new Error('Reminder not found');
      const next = nextOccurrence(r.date, r.repeat);
      if (next) { await db.reminders.update(id, { date: next, updatedAt: Date.now() }); return 'rescheduled'; }
      await db.reminders.update(id, { done: true, updatedAt: Date.now() });
      return 'done';
    });
  },
  async reopen(id: string) { await db.reminders.update(id, { done: false, updatedAt: Date.now() }); },
  async remove(id: string) { await db.reminders.delete(id); },
};
