import { z } from 'zod';
import { TX_TYPES } from '@/types';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid date');
const paisa = z.number().int('Amount must be in whole paisa').positive('Enter an amount greater than 0').max(1_000_000_000_00, 'Amount is too large');

export const txInputSchema = z
  .object({
    type: z.enum(TX_TYPES),
    amount: paisa,
    categoryId: z.string().nullable(),
    walletId: z.string().min(1, 'Choose a wallet'),
    toWalletId: z.string().nullable().default(null),
    date: isoDate,
    personName: z.string().trim().max(80).default(''),
    description: z.string().trim().max(200).default(''),
    notes: z.string().trim().max(2000).default(''),
    dueDate: isoDate.nullable().default(null),
    debtId: z.string().nullable().default(null),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'transfer') {
      if (!v.toWalletId) ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: 'Choose the destination wallet' });
      else if (v.toWalletId === v.walletId) ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: 'Source and destination must differ' });
    } else if (!v.categoryId) {
      ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Choose a category' });
    }
    if ((v.type === 'lent' || v.type === 'borrowed') && !v.personName) {
      ctx.addIssue({ code: 'custom', path: ['personName'], message: 'Enter the person’s name' });
    }
    if ((v.type === 'repayment_received' || v.type === 'repayment_made') && !v.debtId) {
      ctx.addIssue({ code: 'custom', path: ['debtId'], message: 'Choose which debt this repayment belongs to' });
    }
    if (v.dueDate && v.dueDate < v.date) {
      ctx.addIssue({ code: 'custom', path: ['dueDate'], message: 'Due date cannot be before the date' });
    }
  });

export type TxInput = z.input<typeof txInputSchema>;
export type TxInputParsed = z.output<typeof txInputSchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40, 'Keep it under 40 characters'),
  kind: z.enum(['expense', 'income', 'debt']),
  icon: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid colour'),
  parentId: z.string().nullable(),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** Flattens a ZodError into { field: message }. */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0] ?? '_');
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

export class ValidationError extends Error {
  constructor(public fields: Record<string, string>) {
    super(Object.values(fields)[0] ?? 'Invalid input');
    this.name = 'ValidationError';
  }
}
