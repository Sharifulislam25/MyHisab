import { useNavigate } from 'react-router-dom';
import { Pencil, Trash2, ChevronRight } from 'lucide-react';
import { useTransaction, useWalletMap } from '@/hooks/useData';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { IconBadge } from './Icon';
import { TxAmount } from './Money';
import { TX_TYPE_META, isDebtOpenType } from '@/lib/txTypes';
import { formatDate } from '@/utils/date';
import { deleteImpact, deleteTransaction } from '@/services/transactionService';
import { useFeedback } from './Feedback';
import { txTitle } from './TransactionRow';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <span className="shrink-0 text-[15px] text-muted">{label}</span>
      <span className="min-w-0 text-right text-[15px]">{children}</span>
    </div>
  );
}

export function TransactionDetailSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const tx = useTransaction(id ?? undefined);
  const wallets = useWalletMap();
  const nav = useNavigate();
  const { confirm, toast } = useFeedback();

  const onDelete = async () => {
    if (!tx) return;
    const impact = await deleteImpact(tx.id);
    const ok = await confirm({
      title: 'Delete this record?',
      message: isDebtOpenType(tx.type)
        ? `This removes the debt with ${tx.personName}${impact.repayments ? ` and its ${impact.repayments} repayment(s)` : ''}. Wallet balances will be recalculated.`
        : 'This cannot be undone. Wallet balances will be recalculated.',
      confirmText: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteTransaction(tx.id);
    onClose();
    toast('Deleted');
  };

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      {id && (
        <SheetContent title="Transaction details">
          {tx ? (
            <div>
              <div className="flex flex-col items-center pb-4 text-center">
                <IconBadge name={tx.categoryIcon} color={tx.categoryColor} size={52} />
                <p className="mt-3 text-[15px] text-white/80">{txTitle(tx)}</p>
                <TxAmount type={tx.type} amount={tx.amount} className="mt-1 text-3xl font-bold" />
              </div>
              <div className="divide-y divide-white/5 rounded-2xl bg-elevated/60 px-4">
                <Row label="Type">{TX_TYPE_META[tx.type].label}</Row>
                {tx.type !== 'transfer' && <Row label="Category">{tx.categoryName}</Row>}
                <Row label={tx.type === 'transfer' ? 'From' : 'Wallet'}>{wallets.get(tx.walletId)?.name ?? '—'}</Row>
                {tx.toWalletId && <Row label="To">{wallets.get(tx.toWalletId)?.name ?? '—'}</Row>}
                <Row label="Date">{formatDate(tx.date)}</Row>
                {tx.personName && (
                  <Row label="Person">
                    {tx.contactId ? <button className="font-medium text-primary" onClick={() => { onClose(); nav(`/people/${tx.contactId}`); }}>{tx.personName} ›</button> : tx.personName}
                  </Row>
                )}
                {tx.description && <Row label="Description">{tx.description}</Row>}
              </div>
              {tx.notes && (
                <div className="mt-3 rounded-2xl bg-elevated/60 p-4">
                  <p className="mb-1 text-[13px] font-medium text-muted">Notes</p>
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{tx.notes}</p>
                </div>
              )}
              {tx.debtId && (
                <button onClick={() => { onClose(); nav(`/debts/${tx.debtId}`); }} className="mt-3 flex w-full items-center justify-between rounded-2xl bg-elevated/60 px-4 py-3 text-[15px] text-primary">
                  View debt & repayment history <ChevronRight className="size-4" />
                </button>
              )}
              <div className="mt-5 grid grid-cols-2 gap-3 pb-2">
                <Button variant="secondary" onClick={onDelete} className="text-expense"><Trash2 /> Delete</Button>
                <Button onClick={() => { onClose(); nav(`/edit/${tx.id}`); }}><Pencil /> Edit</Button>
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-muted">Not found.</p>
          )}
        </SheetContent>
      )}
    </Sheet>
  );
}
