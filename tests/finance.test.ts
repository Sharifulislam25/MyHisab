import { describe, expect, it } from 'vitest';
import { computeWalletBalances, debtStatus, summarize, walletEffect, withStats } from '@/lib/finance';
import { formatTaka, parseTakaToPaisa, paisaToInput } from '@/utils/money';
import type { Transaction, Wallet } from '@/types';

const w = (id: string, opening = 0): Wallet => ({ id, name: id, kind: 'cash', openingBalance: opening, color: '#000000', icon: 'Wallet', order: 0, createdAt: 0, updatedAt: 0 });
let n = 0;
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${n++}`, type: 'expense', amount: 0, categoryId: 'c', categoryName: 'c', categoryIcon: '', categoryColor: '', walletId: 'cash', toWalletId: null, date: '2026-12-01',
  contactId: null, personName: '', description: '', notes: '', debtId: null, debtPaymentId: null, createdAt: 0, updatedAt: 0, ...p,
});

describe('money', () => {
  it('parses taka into integer paisa', () => {
    expect(parseTakaToPaisa('100')).toBe(10_000);
    expect(parseTakaToPaisa('1,250.5')).toBe(125_050);
    expect(parseTakaToPaisa('0.1')).toBe(10);
    expect(parseTakaToPaisa('19.99')).toBe(1999);
    expect(parseTakaToPaisa('৳ 300')).toBe(30_000);
    expect(parseTakaToPaisa('1.234')).toBeNull();
    expect(parseTakaToPaisa('abc')).toBeNull();
    expect(parseTakaToPaisa('')).toBeNull();
  });
  it('formats with lakh grouping', () => {
    expect(formatTaka(1_234_567_00)).toBe('৳12,34,567');
    expect(formatTaka(10_050)).toBe('৳100.50');
    expect(formatTaka(-500_00)).toBe('-৳500');
    expect(formatTaka(1_500_00, { compact: true })).toBe('৳1.5K');
    expect(paisaToInput(125_050)).toBe('1250.5');
  });
});

describe('wallet calculations', () => {
  const wallets = [w('cash', 1000_00), w('bank', 5000_00), w('bkash')];
  const txs = [
    tx({ type: 'income', amount: 2000_00, walletId: 'bank' }),
    tx({ type: 'expense', amount: 300_00, walletId: 'cash' }),
    tx({ type: 'transportation', amount: 50_00, walletId: 'cash' }),
    tx({ type: 'transfer', amount: 1000_00, walletId: 'bank', toWalletId: 'bkash', categoryId: null }),
    tx({ type: 'lent', amount: 400_00, walletId: 'bkash' }),
    tx({ type: 'borrowed', amount: 700_00, walletId: 'cash' }),
    tx({ type: 'repayment_received', amount: 100_00, walletId: 'cash' }),
    tx({ type: 'repayment_made', amount: 200_00, walletId: 'bank' }),
  ];
  it('applies every rule', () => {
    const b = computeWalletBalances(wallets, txs);
    expect(b.cash).toBe(1000_00 - 300_00 - 50_00 + 700_00 + 100_00);
    expect(b.bank).toBe(5000_00 + 2000_00 - 1000_00 - 200_00);
    expect(b.bkash).toBe(1000_00 - 400_00);
    const sumEffects = wallets.reduce((a, x) => a + txs.reduce((s, t) => s + walletEffect(t, x.id), 0) + x.openingBalance, 0);
    expect(sumEffects).toBe(b.cash + b.bank + b.bkash);
  });
  it('never counts transfers as income or expense', () => {
    const s = summarize(txs);
    expect(s.income).toBe(2000_00);
    expect(s.expense).toBe(350_00);
    expect(s.transfers).toBe(1000_00);
    expect(s.net).toBe(1650_00);
  });
  it('transfer to self nets zero', () => {
    expect(walletEffect(tx({ type: 'transfer', amount: 5, walletId: 'a', toWalletId: 'b' }), 'a')).toBe(-5);
    expect(walletEffect(tx({ type: 'transfer', amount: 5, walletId: 'a', toWalletId: 'b' }), 'b')).toBe(5);
  });
});

describe('debt status', () => {
  it('derives status from payments', () => {
    expect(debtStatus(100, 0)).toBe('active');
    expect(debtStatus(100, 30)).toBe('partial');
    expect(debtStatus(100, 100)).toBe('paid');
    const d = withStats({ id: 'd', direction: 'lent', contactId: 'c', personName: 'A', amount: 10_000_00, date: '2026-12-01', dueDate: null, walletId: 'cash', description: '', notes: '', transactionId: 't', createdAt: 0, updatedAt: 0 },
      [{ id: 'p', debtId: 'd', amount: 3_000_00, date: '2026-12-02', walletId: 'cash', notes: '', transactionId: 'tp', createdAt: 0, updatedAt: 0 }]);
    expect(d.outstanding).toBe(7_000_00);
    expect(d.status).toBe('partial');
  });
});
