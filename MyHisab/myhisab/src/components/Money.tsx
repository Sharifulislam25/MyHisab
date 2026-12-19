import { cn } from '@/lib/utils';
import { formatTaka } from '@/utils/money';
import type { TxType } from '@/types';
import { TX_TYPE_META } from '@/lib/txTypes';

export function Money({ value, className, sign, compact }: { value: number; className?: string; sign?: boolean; compact?: boolean }) {
  return <span className={cn('tabular-nums', className)}>{formatTaka(value, { sign, compact })}</span>;
}

/** Amount coloured by direction: green money-in, red money-out, neutral transfers. */
export function TxAmount({ type, amount, className }: { type: TxType; amount: number; className?: string }) {
  const m = TX_TYPE_META[type];
  const color = m.walletSign > 0 ? 'text-income' : m.walletSign < 0 ? 'text-expense' : 'text-white/80';
  const prefix = m.walletSign > 0 ? '+' : m.walletSign < 0 ? '-' : '';
  return <span className={cn('font-semibold tabular-nums', color, className)}>{prefix}{formatTaka(amount)}</span>;
}
