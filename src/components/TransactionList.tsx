import { useMemo, useState } from 'react';
import type { Transaction } from '@/types';
import { useWalletMap } from '@/hooks/useData';
import { friendlyDay } from '@/utils/date';
import { TX_TYPE_META } from '@/lib/txTypes';
import { formatTaka } from '@/utils/money';
import { TransactionRow } from './TransactionRow';
import { TransactionDetailSheet } from './TransactionDetailSheet';

const PAGE = 60;

export function TransactionList({ txs, grouped = true }: { txs: Transaction[]; grouped?: boolean }) {
  const wallets = useWalletMap();
  const [selected, setSelected] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const visible = txs.slice(0, limit);
  const groups = useMemo(() => {
    if (!grouped) return [{ date: '', items: visible, net: 0 }];
    const out: { date: string; items: Transaction[]; net: number }[] = [];
    for (const tx of visible) {
      let g = out[out.length - 1];
      if (!g || g.date !== tx.date) out.push((g = { date: tx.date, items: [], net: 0 }));
      g.items.push(tx);
      g.net += TX_TYPE_META[tx.type].walletSign * tx.amount;
    }
    return out;
  }, [visible, grouped]);

  return (
    <>
      <div className="space-y-3">
        {groups.map((g) => (
          <div key={g.date || 'all'} className="overflow-hidden rounded-2xl bg-card">
            {grouped && (
              <div className="flex items-center justify-between border-b border-white/5 px-4 py-2 text-[13px]">
                <span className="font-semibold text-white/80">{friendlyDay(g.date)}</span>
                <span className={'tabular-nums ' + (g.net > 0 ? 'text-income' : g.net < 0 ? 'text-expense' : 'text-muted')}>{formatTaka(g.net, { sign: true })}</span>
              </div>
            )}
            <div className="divide-y divide-white/5">
              {g.items.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} wallets={wallets} onClick={() => setSelected(tx.id)} showDate={!grouped} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {txs.length > limit && (
        <button className="mt-3 w-full rounded-xl bg-card py-3 text-sm font-semibold text-primary" onClick={() => setLimit((l) => l + PAGE)}>
          Show more ({txs.length - limit} left)
        </button>
      )}
      <TransactionDetailSheet id={selected} onClose={() => setSelected(null)} />
    </>
  );
}
