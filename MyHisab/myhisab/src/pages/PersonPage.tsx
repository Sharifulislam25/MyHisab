import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { useDebts } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { Card, SectionTitle } from '@/components/ui/card';
import { Avatar, Progress, StatusBadge } from '@/components/DebtBits';
import { TransactionList } from '@/components/TransactionList';
import { formatTaka } from '@/utils/money';
import { formatDate, isOverdue } from '@/utils/date';
import { cn } from '@/lib/utils';

export default function PersonPage() {
  const { contactId } = useParams();
  const contact = useLiveQuery(() => (contactId ? db.contacts.get(contactId) : undefined), [contactId]);
  const debts = useDebts();
  const txs = useLiveQuery(async () => (contactId ? (await db.transactions.where('contactId').equals(contactId).toArray()).sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date))) : []), [contactId]);
  const mine = useMemo(() => (debts ?? []).filter((d) => d.contactId === contactId), [debts, contactId]);
  const receivable = mine.filter((d) => d.direction === 'lent').reduce((a, d) => a + d.outstanding, 0);
  const payable = mine.filter((d) => d.direction === 'borrowed').reduce((a, d) => a + d.outstanding, 0);
  const net = receivable - payable;
  const name = contact?.name ?? mine[0]?.personName ?? 'Person';

  return (
    <>
      <PageHeader title={name} back />
      <Card className="flex items-center gap-4 shadow-card">
        <Avatar name={name} size={52} />
        <div className="flex-1">
          <p className="text-[13px] text-muted">{net === 0 ? 'All settled' : net > 0 ? `${name.split(' ')[0]} owes you` : `You owe ${name.split(' ')[0]}`}</p>
          <p className={cn('text-[26px] font-bold tabular-nums', net > 0 ? 'text-income' : net < 0 ? 'text-expense' : 'text-muted')}>{formatTaka(Math.abs(net))}</p>
        </div>
      </Card>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to={`/add?type=lent&person=${encodeURIComponent(name)}`} className="flex h-11 items-center justify-center gap-1 rounded-xl bg-card text-[14px] font-semibold"><Plus className="size-4 text-income" /> Lend more</Link>
        <Link to={`/add?type=borrowed&person=${encodeURIComponent(name)}`} className="flex h-11 items-center justify-center gap-1 rounded-xl bg-card text-[14px] font-semibold"><Plus className="size-4 text-expense" /> Borrow</Link>
      </div>

      <SectionTitle>Debts</SectionTitle>
      <div className="space-y-2">
        {mine.map((d) => (
          <Link key={d.id} to={`/debts/${d.id}`} className="block rounded-2xl bg-card p-4 shadow-card active:opacity-80">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium">{d.direction === 'lent' ? 'Lent' : 'Borrowed'} {formatTaka(d.amount)}</span>
              <StatusBadge status={d.status} overdue={d.status !== 'paid' && isOverdue(d.dueDate)} />
            </div>
            <p className="mb-2 mt-0.5 text-[12px] text-muted">{formatDate(d.date)}{d.description ? ` · ${d.description}` : ''}</p>
            <Progress value={(d.paid / d.amount) * 100} tone={d.direction === 'lent' ? 'income' : 'expense'} />
            <div className="mt-1.5 flex items-center justify-between text-[12px] text-muted">
              <span>{formatTaka(d.outstanding)} outstanding · {d.payments.length} repayment(s)</span>
              <ChevronRight className="size-4" />
            </div>
          </Link>
        ))}
        {mine.length === 0 && <Card><p className="py-3 text-center text-[14px] text-muted">No debts with this person.</p></Card>}
      </div>

      {txs && txs.length > 0 && (
        <>
          <SectionTitle>Full history</SectionTitle>
          <TransactionList txs={txs} />
        </>
      )}
    </>
  );
}
