import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus, Users, ChevronRight } from 'lucide-react';
import { useContacts, useDebts } from '@/hooks/useData';
import { totalsByPerson } from '@/lib/finance';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/EmptyState';
import { Avatar } from '@/components/DebtBits';
import { ContactEditSheet } from '@/components/ContactEditSheet';
import { formatTaka } from '@/utils/money';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'owe_me' | 'i_owe';

export default function PeoplePage() {
  const contacts = useContacts();
  const debts = useDebts();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim().toLowerCase());
  const [filter, setFilter] = useState<Filter>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const totals = useMemo(() => totalsByPerson(debts ?? []), [debts]);

  const { list, owedToMe, iOwe, archivedCount } = useMemo(() => {
    let owedToMe = 0, iOwe = 0;
    for (const t of totals.values()) { owedToMe += t.receivable; iOwe += t.payable; }
    const all = contacts ?? [];
    const list = all
      .filter((c) => c.archived === showArchived)
      .filter((c) => !query || c.name.toLowerCase().includes(query) || c.phone.includes(query) || c.description.toLowerCase().includes(query))
      .filter((c) => {
        const t = totals.get(c.id);
        if (filter === 'owe_me') return (t?.receivable ?? 0) > 0;
        if (filter === 'i_owe') return (t?.payable ?? 0) > 0;
        return true;
      })
      .sort((a, b) => Math.abs(totals.get(b.id)?.net ?? 0) - Math.abs(totals.get(a.id)?.net ?? 0) || a.name.localeCompare(b.name));
    return { list, owedToMe, iOwe, archivedCount: all.filter((c) => c.archived).length };
  }, [contacts, totals, query, filter, showArchived]);

  return (
    <>
      <PageHeader title="People" action={<Button size="sm" onClick={() => setAdding(true)}><UserPlus /> Add</Button>} />
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setFilter(filter === 'owe_me' ? 'all' : 'owe_me')} className={cn('rounded-2xl bg-card p-3 text-left shadow-card', filter === 'owe_me' && 'ring-1 ring-income/60')}>
          <p className="text-[12px] text-muted">Owed to me</p>
          <p className="text-[17px] font-bold text-income tabular-nums">{formatTaka(owedToMe)}</p>
        </button>
        <button onClick={() => setFilter(filter === 'i_owe' ? 'all' : 'i_owe')} className={cn('rounded-2xl bg-card p-3 text-left shadow-card', filter === 'i_owe' && 'ring-1 ring-expense/60')}>
          <p className="text-[12px] text-muted">I owe</p>
          <p className="text-[17px] font-bold text-expense tabular-nums">{formatTaka(iOwe)}</p>
        </button>
      </div>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="pl-10" type="search" />
      </div>
      {filter !== 'all' && <button onClick={() => setFilter('all')} className="mt-2 text-[13px] font-medium text-primary">Show everyone</button>}

      <div className="mt-3">
        {list.length > 0 ? (
          <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
            {list.map((c) => {
              const t = totals.get(c.id);
              const net = t?.net ?? 0;
              return (
                <Link key={c.id} to={`/people/${c.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/5">
                  <Avatar name={c.name} src={c.avatar} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{c.name}</p>
                    <p className="truncate text-[12px] text-muted">{net > 0 ? 'Owes you' : net < 0 ? 'You owe' : c.description || 'Settled'}</p>
                  </div>
                  {net !== 0 && <span className={cn('text-[15px] font-semibold tabular-nums', net > 0 ? 'text-income' : 'text-expense')}>{formatTaka(Math.abs(net))}</span>}
                  <ChevronRight className="size-4 text-muted" />
                </Link>
              );
            })}
          </div>
        ) : contacts ? (
          <Card>
            <EmptyState icon={Users} title={q || filter !== 'all' ? 'No matches' : showArchived ? 'No archived people' : 'No people yet'}
              text={q || filter !== 'all' ? undefined : 'Save the people you lend to, borrow from or spend with.'}
              action={!q && filter === 'all' && !showArchived ? <Button size="sm" onClick={() => setAdding(true)}><UserPlus /> Add person</Button> : undefined} />
          </Card>
        ) : null}
      </div>

      {(archivedCount > 0 || showArchived) && (
        <button onClick={() => setShowArchived((v) => !v)} className="mt-4 w-full text-center text-[13px] font-medium text-muted">
          {showArchived ? '← Back to people' : `Archived (${archivedCount})`}
        </button>
      )}

      <ContactEditSheet open={adding} contact={null} onClose={() => setAdding(false)} />
    </>
  );
}
