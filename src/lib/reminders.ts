/** Pure helpers for reminders, calendar files and "ask for money" messages. */
import type { DebtWithStats, ISODate, Reminder } from '@/types';
import { formatDate, parseISO, toISODate } from '@/utils/date';
import { formatTaka } from '@/utils/money';

export type DueStatus = 'overdue' | 'today' | 'soon' | 'later';

export interface DueItem {
  key: string;
  kind: 'receive' | 'pay' | 'custom';
  title: string;
  subtitle: string;
  date: ISODate;
  amount: number | null;
  status: DueStatus;
  daysLeft: number;
  debt?: DebtWithStats;
  reminder?: Reminder;
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / 86_400_000);
}

export function statusFor(date: ISODate, today: ISODate, soonDays: number): { status: DueStatus; daysLeft: number } {
  const d = daysBetween(today, date);
  return { daysLeft: d, status: d < 0 ? 'overdue' : d === 0 ? 'today' : d <= soonDays ? 'soon' : 'later' };
}

/** Open debts with a due date + undone custom reminders, soonest first. */
export function buildDueItems(debts: DebtWithStats[], reminders: Reminder[], today: ISODate, soonDays: number): DueItem[] {
  const items: DueItem[] = [];
  for (const d of debts) {
    if (!d.dueDate || d.outstanding <= 0) continue;
    const s = statusFor(d.dueDate, today, soonDays);
    const lent = d.direction === 'lent';
    items.push({
      key: `debt-${d.id}`, kind: lent ? 'receive' : 'pay', debt: d, date: d.dueDate, amount: d.outstanding, ...s,
      title: lent ? `${d.personName} owes you` : `Pay back ${d.personName}`,
      subtitle: d.description || (lent ? 'Money lent' : 'Money borrowed'),
    });
  }
  for (const r of reminders) {
    if (r.done) continue;
    items.push({ key: `rem-${r.id}`, kind: 'custom', reminder: r, title: r.title, subtitle: r.repeat === 'none' ? 'Reminder' : r.repeat === 'monthly' ? 'Every month' : 'Every year', date: r.date, amount: r.amount, ...statusFor(r.date, today, soonDays) });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** Next occurrence for repeating reminders, keeping the day of month where possible (31 Jan → 28/29 Feb). */
export function nextOccurrence(date: ISODate, repeat: Reminder['repeat']): ISODate | null {
  if (repeat === 'none') return null;
  const d = parseISO(date);
  const day = d.getDate();
  const target = new Date(d.getFullYear() + (repeat === 'yearly' ? 1 : 0), d.getMonth() + (repeat === 'monthly' ? 1 : 0), 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return toISODate(target);
}

export function dueLabel(i: { status: DueStatus; daysLeft: number }): string {
  if (i.status === 'overdue') return i.daysLeft === -1 ? 'Overdue by 1 day' : `Overdue by ${-i.daysLeft} days`;
  if (i.status === 'today') return 'Due today';
  if (i.daysLeft === 1) return 'Due tomorrow';
  return `Due in ${i.daysLeft} days`;
}

/* ---------- message templates ---------- */

export const TEMPLATE_TOKENS = ['{name}', '{amount}', '{due}', '{me}'] as const;

export function renderTemplate(tpl: string, v: { name: string; amount: number; due: ISODate | null; me: string }): string {
  const first = v.name.trim().split(/\s+/)[0] || v.name;
  return tpl
    .replace(/\{name\}/g, first)
    .replace(/\{amount\}/g, formatTaka(v.amount))
    .replace(/\{due\}/g, v.due ? ` (due ${formatDate(v.due)})` : '')
    .replace(/\{me\}/g, v.me || '')
    .replace(/\s+—\s*$/, '')
    .trim();
}

/** Bangladeshi numbers: 01XXXXXXXXX → 8801XXXXXXXXX for WhatsApp. */
export function toInternational(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01') && digits.length === 11) return '88' + digits;
  if (digits.startsWith('1') && digits.length === 10) return '880' + digits;
  return digits;
}

export function smsLink(phone: string, body: string): string {
  // iOS uses "&body=", which also works on Android when the number is present.
  return `sms:${phone.replace(/[^\d+]/g, '')}${phone ? '&' : '?'}body=${encodeURIComponent(body)}`;
}

export function whatsappLink(phone: string, body: string): string {
  const n = toInternational(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(body)}`;
}

/* ---------- calendar (.ics) ---------- */

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
const icsDate = (d: ISODate) => d.replace(/-/g, '');
function fold(line: string): string {
  const out: string[] = [];
  let l = line;
  while (l.length > 72) { out.push(l.slice(0, 72)); l = ' ' + l.slice(72); }
  out.push(l);
  return out.join('\r\n');
}

export interface IcsEvent { uid: string; title: string; date: ISODate; description: string; alarmDaysBefore: number; repeat?: Reminder['repeat'] }

/**
 * All-day event with two alerts: 9:00 on the day, and 9:00 N days before.
 * Opening the file on iPhone offers "Add to Calendar"; Calendar then sends the notifications.
 */
export function buildIcs(events: IcsEvent[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyHisab//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    const end = toISODate(new Date(parseISO(e.date).getTime() + 86_400_000));
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@myhisab`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(e.date)}`, `DTEND;VALUE=DATE:${icsDate(end)}`,
      fold(`SUMMARY:${icsEscape(e.title)}`), fold(`DESCRIPTION:${icsEscape(e.description)}`));
    if (e.repeat === 'monthly') lines.push('RRULE:FREQ=MONTHLY');
    if (e.repeat === 'yearly') lines.push('RRULE:FREQ=YEARLY');
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${icsEscape(e.title)}`), 'TRIGGER:PT9H', 'END:VALARM');
    if (e.alarmDaysBefore > 0) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${icsEscape(e.title)}`), `TRIGGER:-P${e.alarmDaysBefore}DT15H`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function icsForItem(i: DueItem, daysBefore: number): IcsEvent {
  const amount = i.amount ? ` ${formatTaka(i.amount)}` : '';
  const title = i.kind === 'receive' ? `Collect${amount} from ${i.debt!.personName}` : i.kind === 'pay' ? `Pay${amount} to ${i.debt!.personName}` : `${i.title}${amount}`;
  const desc = [i.subtitle, i.debt?.notes || i.reminder?.notes || '', 'From MyHisab'].filter(Boolean).join('\n');
  return { uid: i.key, title, date: i.date, description: desc, alarmDaysBefore: daysBefore, repeat: i.reminder?.repeat };
}
