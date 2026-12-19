import type { ISODate } from '@/types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date = new Date()): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

/** "2026-12" */
export function monthKey(date: ISODate | Date = new Date()): string {
  if (typeof date === 'string') return date.slice(0, 7);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function monthRange(key: string): { start: ISODate; end: ISODate } {
  const [y, m] = key.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { start: `${key}-01`, end: `${key}-${pad(last)}` };
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

export function lastNMonths(endKey: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftMonth(endKey, i - n + 1));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonth(key: string, long = true): string {
  const [y, m] = key.split('-').map(Number);
  return long ? `${MONTHS[m - 1]} ${y}` : MONTHS[m - 1];
}

export function parseISO(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(date: ISODate): string {
  const d = parseISO(date);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function friendlyDay(date: ISODate): string {
  const today = todayISO();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (date === today) return 'Today';
  if (date === toISODate(y)) return 'Yesterday';
  const d = parseISO(date);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  return `${wd}, ${formatDate(date)}`;
}

export function isOverdue(due: ISODate | null): boolean {
  return !!due && due < todayISO();
}
