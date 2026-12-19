import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { buildDueItems, buildIcs, dueLabel, icsForItem, nextOccurrence, renderTemplate, smsLink, toInternational, whatsappLink } from '@/lib/reminders';
import { reminderRepository } from '@/repositories/reminderRepository';
import { debtRepository } from '@/repositories/debtRepository';
import { addRepayment, createDebt } from '@/services/transactionService';
import { buildBackup, inspectBackup, restoreBackup } from '@/services/backupService';
import { DEFAULT_SETTINGS } from '@/repositories/settingsRepository';

beforeEach(async () => {
  await Promise.all(db.all.map((t) => t.clear()));
  await ensureSeeded();
});

describe('reminder logic', () => {
  it('repeats keep the day of month sensibly', () => {
    expect(nextOccurrence('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(nextOccurrence('2026-12-15', 'monthly')).toBe('2027-01-15');
    expect(nextOccurrence('2028-02-29', 'yearly')).toBe('2029-02-28');
    expect(nextOccurrence('2026-05-01', 'none')).toBeNull();
  });

  it('builds due items from debts and reminders', async () => {
    const lent = await createDebt({ direction: 'lent', personName: 'Rahim', amount: 10_000_00, date: '2026-12-01', dueDate: '2026-12-18', walletId: 'wallet-cash', description: '', notes: '' });
    await addRepayment(lent, { amount: 3_000_00, date: '2026-12-05', walletId: 'wallet-cash', notes: '' });
    const paid = await createDebt({ direction: 'borrowed', personName: 'Karim', amount: 1_000_00, date: '2026-12-01', dueDate: '2026-12-21', walletId: 'wallet-cash', description: '', notes: '' });
    await createDebt({ direction: 'borrowed', personName: 'Nila', amount: 500_00, date: '2026-12-01', dueDate: '2026-12-22', walletId: 'wallet-cash', description: '', notes: '' });
    await createDebt({ direction: 'lent', personName: 'NoDue', amount: 100, date: '2026-12-01', dueDate: null, walletId: 'wallet-cash', description: '', notes: '' });
    await addRepayment(paid, { amount: 1_000_00, date: '2026-12-02', walletId: 'wallet-cash', notes: '' });
    await reminderRepository.create({ title: 'Rent', date: '2026-12-20', amount: 12_000_00, notes: '', repeat: 'monthly', contactId: null });
    await reminderRepository.create({ title: 'Internet', date: '2027-01-30', amount: null, notes: '', repeat: 'none', contactId: null });

    const items = buildDueItems(await debtRepository.listWithStats(), await db.reminders.toArray(), '2026-12-20', 2);
    expect(items.map((i) => [i.title, i.status])).toEqual([
      ['Rahim owes you', 'overdue'],
      ['Rent', 'today'],
      ['Pay back Nila', 'soon'],
      ['Internet', 'later'],
    ]);
    expect(items[0].amount).toBe(7_000_00);
    expect(dueLabel(items[0])).toBe('Overdue by 2 days');
    expect(dueLabel(items[2])).toBe('Due in 2 days');

    const rent = (await db.reminders.where('date').equals('2026-12-20').first())!;
    expect(await reminderRepository.complete(rent.id)).toBe('rescheduled');
    expect((await db.reminders.get(rent.id))!.date).toBe('2027-01-20');
    const internet = (await db.reminders.toArray()).find((r) => r.title === 'Internet')!;
    expect(await reminderRepository.complete(internet.id)).toBe('done');
    await expect(reminderRepository.create({ title: ' ', date: '2026-12-20', amount: null, notes: '', repeat: 'none', contactId: null })).rejects.toThrow(/title/);

    const ics = buildIcs([icsForItem(items[0], 2), icsForItem(items[1], 0)], new Date('2026-12-20T00:00:00Z'));
    expect(ics).toContain('DTSTART;VALUE=DATE:20261218');
    expect(ics).toContain('SUMMARY:Collect ৳7\\,000 from Rahim');
    expect(ics).toContain('TRIGGER:-P2DT15H');
    expect(ics).toContain('RRULE:FREQ=MONTHLY');
    expect(ics.split('BEGIN:VALARM').length - 1).toBe(3);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('renders customizable messages and links', () => {
    const msg = renderTemplate(DEFAULT_SETTINGS.askTemplate, { name: 'Rahim Uddin', amount: 7_000_00, due: '2026-12-18', me: 'Shariful' });
    expect(msg).toBe('Hi Rahim, just a friendly reminder about the ৳7,000 I lent you (due 18 Dec 2026). Could you let me know when you can return it? Thanks! — Shariful');
    expect(renderTemplate('Pay {amount}{due} — {me}', { name: 'A', amount: 100, due: null, me: '' })).toBe('Pay ৳1');
    expect(toInternational('01711-000000')).toBe('8801711000000');
    expect(toInternational('+8801711000000')).toBe('8801711000000');
    expect(whatsappLink('01711000000', 'hi there')).toBe('https://wa.me/8801711000000?text=hi%20there');
    expect(smsLink('01711000000', 'a&b')).toBe('sms:01711000000&body=a%26b');
    expect(smsLink('', 'x')).toBe('sms:?body=x');
  });

  it('reminders survive backup and restore', async () => {
    await reminderRepository.create({ title: 'Rent', date: '2026-12-25', amount: 100, notes: 'flat', repeat: 'monthly', contactId: null });
    const b = await buildBackup();
    await Promise.all(db.all.map((t) => t.clear()));
    const chk = await inspectBackup(JSON.stringify(b));
    expect(chk.ok).toBe(true);
    await restoreBackup(chk.backup!, 'replace');
    expect((await db.reminders.toArray())[0]).toMatchObject({ title: 'Rent', repeat: 'monthly', notes: 'flat' });
  });
});
