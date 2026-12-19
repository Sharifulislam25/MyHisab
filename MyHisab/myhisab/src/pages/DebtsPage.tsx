import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDownToLine, ArrowUpFromLine, HandCoins, Plus, ChevronRight } from 'lucide-react';
import { useDebts } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import { Avatar, Progress } from '@/components/DebtBits';
import { debtTotals } from '@/lib/finance';
import { formatTaka } from '@/utils/money';
import { isOverdue } from '@/utils/date';
import { cn } from '@/lib/utils';
import type { DebtDirection } from '@/types';

export default function DebtsPage() {
  const debts = useDebts();
  const nav = useNavigate();
  const [dir, setDir] = useState<DebtDirection>('lent');
  const [showPaid, setShowPaid] = useState(false);
  const totals = useMemo(() => debtTotals(debts ?? []), [debts]);
  const net = totals.receivable - totals.payable;

  const people = useMemo(() => {
    const map = new Map<string, { contactId: string; name: string; amount: number; paid: number; outstanding: number; count: number; open: number; overdue: boolean }>();
    for (const d of debts ?? []) {
      if (d.direction !== dir) continue;
      const p = map.get(d.contactId) ?? { contactId: d.contactId, name: d.personName, amount: 0, paid: 0, outstanding: 0, count: 0, open: 0, overdue: false };
      p.amount += d.amount; p.paid += d.paid; p.outstanding += d.outstanding; p.count++;
      if (d.status !== 'paid') { p.open++; if (isOverdue(d.dueDate)) p.overdue = true; }
      map.set(d.contactId, p);
    }
    return [...map.values()].filter((p) => showPaid || p.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding);
  }, [debts, dir, showPaid]);

  const lentPct = totals.lent ? Math.round((totals.received / totals.lent) * 100) : 0;
  const borrowPct = totals.borrowed ? Math.round((totals.repaid / totals.borrowed) * 100) : 0;

  return (
    <>
      <PageHeader title="Debts" back="/" />
      <div className="glow-hero rounded-3xl p-5 shadow-card">
        <p className="text-[13px] text-muted">{net >= 0 ? 'Overall, you are owed' : 'Overall, you owe'}</p>
        <p className={cn('mt-1 text-[34px] font-bold leading-none tabular-nums', net >= 0 ? 'text-income' : 'text-expense')}>{formatTaka(Math.abs(net))}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={() => setDir('lent')} className={cn('rounded-2xl p-3 text-left', dir === 'lent' ? 'bg-income/15 ring-1 ring-income/40' : 'bg-background/50')}>
            <p className="text-[12px] text-muted">Money I lent</p>
            <p className="text-[17px] font-bold text-income tabular-nums">{formatTaka(totals.receivable, { compact: true })}</p>
            <p className="mb-1.5 text-[11px] text-muted">to collect · {lentPct}% back</p>
            <Progress value={lentPct} tone="income" />
          </button>
          <button onClick={() => setDir('borrowed')} className={cn('rounded-2xl p-3 text-left', dir === 'borrowed' ? 'bg-expense/15 ring-1 ring-expense/40' : 'bg-background/50')}>
            <p className="text-[12px] text-muted">Money I borrowed</p>
            <p className="text-[17px] font-bold text-expense tabular-nums">{formatTaka(totals.payable, { compact: true })}</p>
            <p className="mb-1.5 text-[11px] text-muted">to repay · {borrowPct}% paid</p>
            <Progress value={borrowPct} tone="expense" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => nav('/add?type=lent')}><ArrowUpFromLine className="text-income" /> Lend money</Button>
        <Button variant="secondary" onClick={() => nav('/add?type=borrowed')}><ArrowDownToLine className="text-expense" /> Borrow money</Button>
      </div>

      <div className="mb-2 mt-6 flex items-center justify-between px-1">
        <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">{dir === 'lent' ? 'People who owe me' : 'People I owe'}</h2>
        <button onClick={() => setShowPaid((v) => !v)} className="text-[13px] font-medium text-primary">{showPaid ? 'Hide settled' : 'Show settled'}</button>
      </div>

      {people.length === 0 ? (
        <Card>
          <EmptyState icon={HandCoins} title={dir === 'lent' ? 'Nobody owes you' : 'You don’t owe anyone'} text="Debts you record will appear here with their repayment progress."
            action={<Link to={`/add?type=${dir}`} className="inline-flex items-center gap-1 font-semibold text-primary"><Plus className="size-4" /> Record {dir === 'lent' ? 'money lent' : 'money borrowed'}</Link>} />
        </Card>
      ) : (
        <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
          {people.map((p) => {
            const pct = p.amount ? Math.round((p.paid / p.amount) * 100) : 0;
            return (
              <Link key={p.contactId} to={`/people/${p.contactId}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/5">
                <Avatar name={p.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[15px] font-medium">{p.name}</span>
                    <span className={cn('text-[15px] font-semibold tabular-nums', p.outstanding === 0 ? 'text-muted' : dir === 'lent' ? 'text-income' : 'text-expense')}>{formatTaka(p.outstanding)}</span>
                  </div>
                  <p className="mb-1.5 text-[12px] text-muted">
                    {p.outstanding === 0 ? 'Settled' : `Repaid ${pct}% of ${formatTaka(p.amount, { compact: true })}`}
                    {p.overdue && <span className="text-expense"> · overdue</span>}
                    {p.count > 1 && ` · ${p.count} records`}
                  </p>
                  <Progress value={pct} tone={dir === 'lent' ? 'income' : 'expense'} />
                </div>
                <ChevronRight className="size-4 text-muted" />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
