import { z } from 'zod';
import { db, TABLE_NAMES } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { TX_TYPES, type Transaction } from '@/types';
import { TX_TYPE_META } from '@/lib/txTypes';
import { toISODate } from '@/utils/date';

export const BACKUP_APP = 'MyHisab';
export const BACKUP_VERSION = 3;

const ts = z.number().int().nonnegative();
const paisa = z.number().int();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id = z.string().min(1);

const walletS = z.object({ id, name: z.string(), kind: z.enum(['cash', 'bank', 'bkash']), openingBalance: paisa, color: z.string(), icon: z.string(), order: z.number(), createdAt: ts, updatedAt: ts });
const categoryS = z.object({ id, name: z.string().min(1), kind: z.enum(['expense', 'income', 'debt']), icon: z.string(), color: z.string(), parentId: z.string().nullable(), isActive: z.boolean(), isDefault: z.boolean(), order: z.number(), createdAt: ts, updatedAt: ts });
const transactionS = z.object({
  id, type: z.enum(TX_TYPES), amount: paisa.positive(), categoryId: z.string().nullable(), categoryName: z.string(), categoryIcon: z.string(), categoryColor: z.string(),
  walletId: id, toWalletId: z.string().nullable(), date, contactId: z.string().nullable(), personName: z.string(), description: z.string(), notes: z.string(),
  debtId: z.string().nullable(), debtPaymentId: z.string().nullable(), createdAt: ts, updatedAt: ts,
});
const contactS = z.object({
  id, name: z.string(), phone: z.string().default(''), notes: z.string().default(''), description: z.string().default(''), avatar: z.string().default(''), archived: z.boolean().default(false), createdAt: ts, updatedAt: ts,
});
const reminderS = z.object({
  id, title: z.string(), date, amount: paisa.nullable().default(null), notes: z.string().default(''), repeat: z.enum(['none', 'monthly', 'yearly']).default('none'),
  contactId: z.string().nullable().default(null), done: z.boolean().default(false), createdAt: ts, updatedAt: ts,
});
const profileS = z.object({ id: z.literal('me'), name: z.string(), email: z.string().default(''), avatar: z.string().default(''), createdAt: ts, updatedAt: ts });
const debtS = z.object({ id, direction: z.enum(['lent', 'borrowed']), contactId: z.string(), personName: z.string(), amount: paisa.positive(), date, dueDate: date.nullable(), walletId: id, description: z.string(), notes: z.string(), transactionId: id, createdAt: ts, updatedAt: ts });
const paymentS = z.object({ id, debtId: id, amount: paisa.positive(), date, walletId: id, notes: z.string(), transactionId: id, createdAt: ts, updatedAt: ts });
const settingS = z.object({ key: z.string(), value: z.unknown() });

export const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.number().int().max(BACKUP_VERSION, 'This backup was made by a newer version of MyHisab'),
  exportedAt: z.string(),
  data: z.object({
    wallets: z.array(walletS),
    categories: z.array(categoryS),
    transactions: z.array(transactionS),
    contacts: z.array(contactS),
    debts: z.array(debtS),
    debtPayments: z.array(paymentS),
    settings: z.array(settingS),
    profiles: z.array(profileS).default([]),
    reminders: z.array(reminderS).default([]),
  }),
});

export type Backup = z.infer<typeof backupSchema>;

export async function buildBackup(): Promise<Backup> {
  return db.transaction('r', db.all, async () => {
    const [wallets, categories, transactions, contacts, debts, debtPayments, settings, profiles, reminders] = await Promise.all([
      db.wallets.toArray(), db.categories.toArray(), db.transactions.toArray(), db.contacts.toArray(), db.debts.toArray(), db.debtPayments.toArray(), db.settings.toArray(), db.profiles.toArray(), db.reminders.toArray(),
    ]);
    return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: { wallets, categories, transactions, contacts, debts, debtPayments, settings, profiles, reminders } } as Backup;
  });
}

export interface BackupCheck {
  ok: boolean;
  backup?: Backup;
  errors: string[];
  counts?: Record<string, number>;
  duplicatesInFile?: number;
  alreadyPresent?: number;
}

/** Parse + validate a backup file: schema, duplicate ids, and cross-references. */
export async function inspectBackup(text: string): Promise<BackupCheck> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['The file is not valid JSON.'] };
  }
  const r = backupSchema.safeParse(raw);
  if (!r.success) {
    return { ok: false, errors: r.error.issues.slice(0, 5).map((i) => `${i.path.join('.') || 'file'}: ${i.message}`) };
  }
  const b = r.data;
  const errors: string[] = [];
  let duplicatesInFile = 0;
  for (const name of TABLE_NAMES) {
    const rows = b.data[name] as { id?: string; key?: string }[];
    const keys = new Set<string>();
    if (!rows) continue;
    for (const row of rows) {
      const k = (row.id ?? row.key)!;
      if (keys.has(k)) duplicatesInFile++;
      keys.add(k);
    }
  }
  const walletIds = new Set(b.data.wallets.map((w) => w.id));
  const debtIds = new Set(b.data.debts.map((d) => d.id));
  const txIds = new Set(b.data.transactions.map((t) => t.id));
  const badWallet = b.data.transactions.filter((t) => !walletIds.has(t.walletId) || (t.toWalletId && !walletIds.has(t.toWalletId))).length;
  if (badWallet) errors.push(`${badWallet} transaction(s) point to a missing wallet.`);
  const badPay = b.data.debtPayments.filter((p) => !debtIds.has(p.debtId) || !txIds.has(p.transactionId)).length;
  if (badPay) errors.push(`${badPay} repayment(s) point to a missing debt or transaction.`);
  const badDebt = b.data.debts.filter((d) => !txIds.has(d.transactionId)).length;
  if (badDebt) errors.push(`${badDebt} debt(s) are missing their transaction.`);
  if (b.data.wallets.length === 0) errors.push('Backup contains no wallets.');

  let alreadyPresent = 0;
  const existing = await db.transactions.bulkGet(b.data.transactions.map((t) => t.id));
  alreadyPresent = existing.filter(Boolean).length;

  const counts = Object.fromEntries(TABLE_NAMES.map((n) => [n, b.data[n].length]));
  return { ok: errors.length === 0 && duplicatesInFile === 0, backup: b, errors: duplicatesInFile ? [...errors, `${duplicatesInFile} duplicate record id(s) inside the file.`] : errors, counts, duplicatesInFile, alreadyPresent };
}

/**
 * Restore a backup.
 *  - replace: wipes every table then writes the backup (exact restore).
 *  - merge: upserts by id, so records already present are updated, never duplicated.
 */
export async function restoreBackup(b: Backup, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction('rw', db.all, async () => {
    if (mode === 'replace') await Promise.all(db.all.map((t) => t.clear()));
    await db.wallets.bulkPut(b.data.wallets);
    await db.categories.bulkPut(b.data.categories);
    await db.contacts.bulkPut(b.data.contacts);
    await db.debts.bulkPut(b.data.debts);
    await db.debtPayments.bulkPut(b.data.debtPayments);
    await db.transactions.bulkPut(b.data.transactions as Transaction[]);
    const keep = mode === 'merge' ? b.data.settings.filter((s) => s.key !== 'lastBackupAt') : b.data.settings;
    await db.settings.bulkPut(keep);
    if (b.data.profiles.length) await db.profiles.bulkPut(b.data.profiles);
    if (b.data.reminders.length) await db.reminders.bulkPut(b.data.reminders);
    await db.settings.put({ key: 'seeded', value: true });
  });
}

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', db.all, async () => {
    await Promise.all(db.all.map((t) => t.clear()));
  });
  await ensureSeeded();
}

const csvCell = (v: string | number) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function buildTransactionsCsv(): Promise<string> {
  const [txs, wallets] = await Promise.all([db.transactions.toArray(), db.wallets.toArray()]);
  const wname = new Map(wallets.map((w) => [w.id, w.name]));
  txs.sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date.localeCompare(b.date)));
  const header = ['Date', 'Type', 'Category', 'Wallet', 'To Wallet', 'Amount (BDT)', 'Signed (BDT)', 'Person', 'Description', 'Notes', 'ID'];
  const lines = [header.join(',')];
  for (const t of txs) {
    const sign = TX_TYPE_META[t.type].walletSign;
    const amt = (t.amount / 100).toFixed(2);
    lines.push([
      t.date, TX_TYPE_META[t.type].label, t.categoryName, wname.get(t.walletId) ?? '', t.toWalletId ? wname.get(t.toWalletId) ?? '' : '',
      amt, sign === 0 ? '0.00' : ((sign * t.amount) / 100).toFixed(2), t.personName, t.description, t.notes, t.id,
    ].map(csvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

export function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Uses the iOS share sheet when available (lets the user save to Files / iCloud), else downloads. */
export async function shareOrDownload(filename: string, text: string, mime: string): Promise<'shared' | 'downloaded'> {
  const file = typeof File !== 'undefined' ? new File([text], filename, { type: mime }) : null;
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (file && nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
    }
  }
  downloadText(filename, text, mime);
  return 'downloaded';
}

export const backupFileName = () => `myhisab-backup-${toISODate()}.json`;
export const csvFileName = () => `myhisab-transactions-${toISODate()}.csv`;

export function describeCounts(c: Record<string, number>): string {
  return `${c.transactions} transactions, ${c.debts} debts, ${c.debtPayments} repayments, ${c.categories} categories`;
}

