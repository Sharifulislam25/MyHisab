import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftRight, Pencil, Plus, ReceiptText } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useWalletBalances } from '@/hooks/useData';
import { transactionRepository } from '@/repositories/transactionRepository';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Money } from '@/components/Money';
import { TransactionList } from '@/components/TransactionList';
import { EmptyState } from '@/components/EmptyState';
import { WalletEditSheet } from '@/components/WalletEditSheet';
import { walletEffect } from '@/lib/finance';
import { formatTaka } from '@/utils/money';

export default function WalletDetailPage() {
  const { id } = useParams();
  const wb = useWalletBalances();
  const nav = useNavigate();
  const txs = useLiveQuery(() => (id ? transactionRepository.forWallet(id) : []), [id]);
  const [edit, setEdit] = useState(false);
  const wallet = wb?.wallets.find((w) => w.id === id);
  const flows = useMemo(() => {
    let inflow = 0, outflow = 0;
    for (const t of txs ?? []) {
      const e = walletEffect(t, id!);
      if (e > 0) inflow += e; else outflow -= e;
    }
    return { inflow, outflow };
  }, [txs, id]);

  if (!wallet) return <PageHeader title="Wallet" back="/wallets" />;

  return (
    <>
      <PageHeader title={wallet.name} back action={<button onClick={() => setEdit(true)} className="rounded-full bg-card p-2.5 text-primary" aria-label="Edit wallet"><Pencil className="size-4" /></button>} />
      <div className="glow-hero rounded-3xl p-5 shadow-card">
        <p className="text-[13px] text-muted">Current balance</p>
        <Money value={wb!.balances[wallet.id] ?? 0} className="mt-1 block text-[32px] font-bold" />
        <div className="mt-4 grid grid-cols-3 gap-2 text-[12px]">
          <div><p className="text-muted">Opening</p><p className="font-semibold tabular-nums">{formatTaka(wallet.openingBalance, { compact: true })}</p></div>
          <div><p className="text-muted">Money in</p><p className="font-semibold text-income tabular-nums">{formatTaka(flows.inflow, { compact: true })}</p></div>
          <div><p className="text-muted">Money out</p><p className="font-semibold text-expense tabular-nums">{formatTaka(flows.outflow, { compact: true })}</p></div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => nav(`/add?wallet=${wallet.id}`)}><Plus /> Add</Button>
        <Button variant="secondary" onClick={() => nav(`/add?type=transfer&wallet=${wallet.id}`)}><ArrowLeftRight /> Transfer</Button>
      </div>
      <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">History</h2>
      {txs && txs.length > 0 ? <TransactionList txs={txs} /> : <Card><EmptyState icon={ReceiptText} title="No transactions in this wallet" /></Card>}
      <WalletEditSheet wallet={edit ? wallet : null} onClose={() => setEdit(false)} />
    </>
  );
}
