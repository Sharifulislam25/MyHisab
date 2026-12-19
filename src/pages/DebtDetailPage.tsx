import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Plus, Trash2, CalendarClock, CalendarPlus, MessageSquareText, StickyNote } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { useSettings } from '@/hooks/useData';
import { AskMessageSheet, type AskTarget } from '@/components/AskMessageSheet';
import { buildDueItems, icsForItem } from '@/lib/reminders';
import { openCalendarEvents } from '@/utils/calendar';
import { todayISO } from '@/utils/date';
import { useDebt, useWalletMap } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { Card, SectionTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, Progress, StatusBadge } from '@/components/DebtBits';
import { RepaymentSheet } from '@/components/RepaymentSheet';
import { TransactionDetailSheet } from '@/components/TransactionDetailSheet';
import { useFeedback } from '@/components/Feedback';
import { deleteDebt } from '@/services/transactionService';
import { formatTaka } from '@/utils/money';
import { formatDate, isOverdue } from '@/utils/date';
import { cn } from '@/lib/utils';

export default function DebtDetailPage() {
  const { id } = useParams();
  const debt = useDebt(id);
  const wallets = useWalletMap();
  const nav = useNavigate();
  const { confirm, toast } = useFeedback();
  const [repayOpen, setRepayOpen] = useState(false);
  const [txId, setTxId] = useState<string | null>(null);
  const [ask, setAsk] = useState<AskTarget | null>(null);
  const settings = useSettings();
  const contact = useLiveQuery(() => (debt ? db.contacts.get(debt.contactId) : undefined), [debt?.contactId]);

  if (debt === undefined) return <PageHeader title="Debt" back="/debts" />;

  const lent = debt.direction === 'lent';
  const pct = Math.round((debt.paid / debt.amount) * 100);
  const overdue = debt.status !== 'paid' && isOverdue(debt.dueDate);

  const onDelete = async () => {
    const ok = await confirm({
      title: 'Delete this debt?',
      message: `This removes the ${formatTaka(debt.amount)} ${lent ? 'loan to' : 'loan from'} ${debt.personName}${debt.payments.length ? ` and its ${debt.payments.length} repayment(s)` : ''}. Wallet balances will be recalculated.`,
      confirmText: 'Delete', destructive: true,
    });
    if (!ok) return;
    await deleteDebt(debt.id);
    toast('Debt deleted');
    nav('/debts', { replace: true });
  };

  return (
    <>
      <PageHeader title={lent ? 'Money lent' : 'Money borrowed'} back action={<button onClick={() => nav(`/edit/${debt.transactionId}`)} className="rounded-full bg-card p-2.5 text-primary" aria-label="Edit"><Pencil className="size-4" /></button>} />
      <Card className="shadow-card">
        <Link to={`/people/${debt.contactId}`} className="flex items-center gap-3">
          <Avatar name={debt.personName} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold">{debt.personName}</p>
            <p className="text-[12px] text-muted">{formatDate(debt.date)} · {wallets.get(debt.walletId)?.name}</p>
          </div>
          <StatusBadge status={debt.status} overdue={overdue} />
        </Link>
        <div className="mt-5 text-center">
          <p className="text-[13px] text-muted">{debt.status === 'paid' ? 'Fully settled' : lent ? 'Still to receive' : 'Still to pay'}</p>
          <p className={cn('text-[36px] font-bold tabular-nums', debt.status === 'paid' ? 'text-muted' : lent ? 'text-income' : 'text-expense')}>{formatTaka(debt.outstanding)}</p>
        </div>
        <div className="mt-3"><Progress value={pct} tone={lent ? 'income' : 'expense'} /></div>
        <div className="mt-2 flex justify-between text-[12px] text-muted">
          <span>{lent ? 'Received' : 'Paid'} {formatTaka(debt.paid)} ({pct}%)</span>
          <span>of {formatTaka(debt.amount)}</span>
        </div>
        {debt.dueDate && (
          <p className={cn('mt-3 flex items-center gap-1.5 text-[13px]', overdue ? 'text-expense' : 'text-muted')}><CalendarClock className="size-4" /> Due {formatDate(debt.dueDate)}</p>
        )}
        {debt.description && <p className="mt-3 text-[14px]">{debt.description}</p>}
        {debt.notes && <p className="mt-2 flex gap-1.5 whitespace-pre-wrap text-[14px] text-muted"><StickyNote className="mt-0.5 size-4 shrink-0" />{debt.notes}</p>}
      </Card>

      {debt.status !== 'paid' && (
        <Button className="mt-3 w-full" onClick={() => setRepayOpen(true)}><Plus /> {lent ? 'Record repayment received' : 'Record repayment made'}</Button>
      )}

      {debt.status !== 'paid' && (
        <div className={cn('mt-2 grid gap-2', debt.dueDate ? 'grid-cols-2' : 'grid-cols-1')}>
          <Button variant="secondary" onClick={() => setAsk({ name: debt.personName, phone: contact?.phone ?? '', amount: debt.outstanding, due: debt.dueDate, kind: lent ? 'receive' : 'pay' })}>
            <MessageSquareText /> {lent ? 'Ask for money' : 'Message'}
          </Button>
          {debt.dueDate && (
            <Button variant="secondary" onClick={() => { const [item] = buildDueItems([debt], [], todayISO(), settings.reminderDaysBefore); if (item) openCalendarEvents([icsForItem(item, settings.reminderDaysBefore)]); }}>
              <CalendarPlus /> Remind me
            </Button>
          )}
        </div>
      )}

      <SectionTitle>Repayment history</SectionTitle>
      {debt.payments.length === 0 ? (
        <Card><p className="py-4 text-center text-[14px] text-muted">No repayments yet.</p></Card>
      ) : (
        <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
          {[...debt.payments].reverse().map((p, i, arr) => (
            <button key={p.id} onClick={() => setTxId(p.transactionId)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-white/5">
              <span className="flex size-8 items-center justify-center rounded-full bg-elevated text-[12px] font-semibold text-muted">#{arr.length - i}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">{formatDate(p.date)}</p>
                <p className="truncate text-[12px] text-muted">{wallets.get(p.walletId)?.name}{p.notes ? ` · ${p.notes}` : ''}</p>
              </div>
              <span className={cn('font-semibold tabular-nums', lent ? 'text-income' : 'text-expense')}>{lent ? '+' : '-'}{formatTaka(p.amount)}</span>
            </button>
          ))}
        </div>
      )}

      <Button variant="ghost" className="mt-6 w-full text-expense" onClick={onDelete}><Trash2 /> Delete debt</Button>

      <RepaymentSheet debt={debt} open={repayOpen} onOpenChange={setRepayOpen} />
      <TransactionDetailSheet id={txId} onClose={() => setTxId(null)} />
      <AskMessageSheet target={ask} onClose={() => setAsk(null)} />
    </>
  );
}
