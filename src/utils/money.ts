import type { Paisa } from '@/types';

/**
 * Parse a user-typed Taka amount ("1,250.5", "৳ 300") into integer paisa.
 * Returns null for invalid input. Never uses floating multiplication on the whole value.
 */
export function parseTakaToPaisa(input: string): Paisa | null {
  const cleaned = input.replace(/[৳,\s]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned) && !/^\.\d{1,2}$/.test(cleaned)) return null;
  const [whole = '0', frac = ''] = cleaned.split('.');
  const paisa = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(paisa)) return null;
  return paisa;
}

/** Paisa -> plain editable string ("1250.50" -> "1250.5", whole numbers without decimals). */
export function paisaToInput(p: Paisa): string {
  const neg = p < 0;
  const abs = Math.abs(p);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const s = frac === 0 ? `${whole}` : `${whole}.${String(frac).padStart(2, '0').replace(/0$/, '')}`;
  return neg ? `-${s}` : s;
}

/** Group digits in the South-Asian (lakh/crore) style: 12,34,567 */
function groupBD(n: string): string {
  if (n.length <= 3) return n;
  const last3 = n.slice(-3);
  const rest = n.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

export interface FormatOptions {
  sign?: boolean; // always show +/-
  symbol?: boolean;
  compact?: boolean;
}

export function formatTaka(p: Paisa, opts: FormatOptions = {}): string {
  const { sign = false, symbol = true, compact = false } = opts;
  const neg = p < 0;
  const abs = Math.abs(Math.round(p));
  let body: string;
  if (compact && abs >= 100_000_00) {
    body = `${(abs / 100_000_00).toFixed(abs >= 1_000_000_00 ? 0 : 1).replace(/\.0$/, '')}L`;
  } else if (compact && abs >= 1_000_00) {
    body = `${(abs / 1_000_00).toFixed(abs >= 10_000_00 ? 0 : 1).replace(/\.0$/, '')}K`;
  } else {
    const whole = Math.floor(abs / 100);
    const frac = abs % 100;
    body = groupBD(String(whole)) + (frac ? `.${String(frac).padStart(2, '0')}` : '');
  }
  const prefix = neg ? '-' : sign && abs > 0 ? '+' : '';
  return `${prefix}${symbol ? '৳' : ''}${body}`;
}
