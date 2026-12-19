import { memo } from 'react';
import { StickyNote, ArrowRight } from 'lucide-react';
import type { Transaction, Wallet } from '@/types';
import { IconBadge } from './Icon';
import { TxAmount } from './Money';
import { TX_TYPE_META } from '@/lib/txTypes';

export function txTitle(tx: Transaction): string {
  if (tx.description) return tx.description;
  if (tx.type === 'transfer') return 'Wallet transfer';
  if (tx.personName && TX_TYPE_META[tx.type].needsPerson) return `${TX_TYPE_META[tx.type].label} · ${tx.personName}`;
  return tx.categoryName;
}

export const TransactionRow = memo(function TransactionRow({ tx, wallets, onClick, showDate }: { tx: Transaction; wallets: Map<string, Wallet>; onClick?: () => void; showDate?: boolean }) {
  const w = wallets.get(tx.walletId)?.name ?? '—';
  const to = tx.toWalletId ? wallets.get(tx.toWalletId)?.name ?? '—' : null;
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-white/5">
      <IconBadge name={tx.categoryIcon} color={tx.categoryColor} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-[15px] font-medium">{txTitle(tx)}</p>
          {tx.notes && <StickyNote className="size-3.5 shrink-0 text-muted" aria-label="Has notes" />}
        </div>
        <p className="flex items-center gap-1 truncate text-[13px] text-muted">
          {to ? (<>{w} <ArrowRight className="size-3" /> {to}</>) : (<>{tx.description ? tx.categoryName + ' · ' : ''}{w}</>)}
          {showDate && <span> · {tx.date.slice(8)}/{tx.date.slice(5, 7)}</span>}
        </p>
      </div>
      <TxAmount type={tx.type} amount={tx.amount} className="text-[15px]" />
    </button>
  );
});
