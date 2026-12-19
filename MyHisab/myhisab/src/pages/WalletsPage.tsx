import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ChevronRight, Pencil } from 'lucide-react';
import type { Wallet } from '@/types';
import { useWalletBalances } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Money } from '@/components/Money';
import { Icon } from '@/components/Icon';
import { WalletEditSheet } from '@/components/WalletEditSheet';
import { formatTaka } from '@/utils/money';

export default function WalletsPage() {
  const wb = useWalletBalances();
  const nav = useNavigate();
  const [editing, setEditing] = useState<Wallet | null>(null);

  return (
    <>
      <PageHeader title="Wallets" back="/" />
      <div className="glow-hero rounded-3xl p-5 shadow-card">
        <p className="text-[13px] text-muted">Total across wallets</p>
        <Money value={wb?.total ?? 0} className="mt-1 block text-[32px] font-bold" />
      </div>
      <Button variant="secondary" className="mt-3 w-full" onClick={() => nav('/add?type=transfer')}><ArrowLeftRight /> Transfer between wallets</Button>

      <div className="mt-4 space-y-2">
        {wb?.wallets.map((w) => (
          <div key={w.id} className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card">
            <Link to={`/wallets/${w.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-full" style={{ background: w.color + '26', color: w.color }}><Icon name={w.icon} className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">{w.name}</p>
                <p className="text-[12px] text-muted">Opening {formatTaka(w.openingBalance)}</p>
              </div>
              <span className={'text-[16px] font-bold tabular-nums ' + ((wb.balances[w.id] ?? 0) < 0 ? 'text-expense' : '')}>{formatTaka(wb.balances[w.id] ?? 0)}</span>
              <ChevronRight className="size-4 text-muted" />
            </Link>
            <button onClick={() => setEditing(w)} className="rounded-full bg-elevated p-2 text-muted" aria-label={`Edit ${w.name}`}><Pencil className="size-4" /></button>
          </div>
        ))}
      </div>
      <p className="mt-3 px-1 text-[12px] text-muted">Set an opening balance for each wallet to match what you actually hold today. Transfers move money between wallets and never count as income or expense.</p>
      <WalletEditSheet wallet={editing} onClose={() => setEditing(null)} />
    </>
  );
}
