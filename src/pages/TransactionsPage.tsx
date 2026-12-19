import { useDeferredValue, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X, ReceiptText } from 'lucide-react';
import { useCategories, useContacts, useTransactions, useWallets } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { TransactionList } from '@/components/TransactionList';
import { EmptyState } from '@/components/EmptyState';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input, Label, NativeSelect } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { TX_TYPE_META, TX_TYPE_ORDER } from '@/lib/txTypes';
import { summarize } from '@/lib/finance';
import { formatTaka } from '@/utils/money';
import { cn } from '@/lib/utils';
import type { TxType } from '@/types';

interface Filters {
  from: string;
  to: string;
  type: TxType | '';
  categoryId: string;
  walletId: string;
  person: string;
}
const EMPTY: Filters = { from: '', to: '', type: '', categoryId: '', walletId: '', person: '' };

export default function TransactionsPage() {
  const txs = useTransactions();
  const wallets = useWallets();
  const categories = useCategories();
  const contacts = useContacts();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim().toLowerCase());
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [open, setOpen] = useState(false);

  const active = Object.values(filters).filter(Boolean).length;

  const filtered = useMemo(() => {
    if (!txs) return undefined;
    const catIds = filters.categoryId ? new Set([filters.categoryId, ...(categories ?? []).filter((c) => c.parentId === filters.categoryId).map((c) => c.id)]) : null;
    const person = filters.person.toLowerCase();
    return txs.filter((t) => {
      if (filters.from && t.date < filters.from) return false;
      if (filters.to && t.date > filters.to) return false;
      if (filters.type && t.type !== filters.type) return false;
      if (catIds && !(t.categoryId && catIds.has(t.categoryId))) return false;
      if (filters.walletId && t.walletId !== filters.walletId && t.toWalletId !== filters.walletId) return false;
      if (person && !t.personName.toLowerCase().includes(person)) return false;
      if (query) {
        const hay = `${t.description} ${t.notes} ${t.categoryName} ${t.personName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [txs, filters, query, categories]);

  const sum = useMemo(() => summarize(filtered ?? []), [filtered]);

  return (
    <>
      <PageHeader title="Transactions" />
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search description, notes, person" className="pl-10 pr-9" type="search" enterKeyHint="search" />
          {q && <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label="Clear search"><X className="size-4" /></button>}
        </div>
        <button onClick={() => { setDraft(filters); setOpen(true); }} className={cn('relative flex size-12 items-center justify-center rounded-xl bg-elevated', active && 'text-primary')} aria-label="Filters">
          <SlidersHorizontal className="size-5" />
          {active > 0 && <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{active}</span>}
        </button>
      </div>

      {(active > 0 || query) && filtered && (
        <Card className="mt-3 grid grid-cols-3 gap-2 py-3 text-center">
          <div><p className="text-[11px] text-muted">Income</p><p className="text-[14px] font-semibold text-income tabular-nums">{formatTaka(sum.income, { compact: true })}</p></div>
          <div><p className="text-[11px] text-muted">Expense</p><p className="text-[14px] font-semibold text-expense tabular-nums">{formatTaka(sum.expense, { compact: true })}</p></div>
          <div><p className="text-[11px] text-muted">Records</p><p className="text-[14px] font-semibold tabular-nums">{sum.count}</p></div>
        </Card>
      )}
      {active > 0 && (
        <button onClick={() => setFilters(EMPTY)} className="mt-2 text-[13px] font-medium text-primary">Clear filters</button>
      )}

      <div className="mt-3">
        {filtered && filtered.length > 0 ? (
          <TransactionList txs={filtered} />
        ) : filtered ? (
          <Card><EmptyState icon={ReceiptText} title={txs?.length ? 'No matches' : 'No transactions yet'} text={txs?.length ? 'Try a different search or filter.' : 'Tap + to add your first one.'} /></Card>
        ) : null}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Filter transactions">
          <div className="space-y-4 pb-2">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>From</Label><Input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></div>
              <div><Label>To</Label><Input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></div>
            </div>
            <div>
              <Label>Type</Label>
              <NativeSelect value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as TxType | '' })}>
                <option value="">All types</option>
                {TX_TYPE_ORDER.map((t) => <option key={t} value={t}>{TX_TYPE_META[t].label}</option>)}
              </NativeSelect>
            </div>
            <div>
              <Label>Category</Label>
              <NativeSelect value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
                <option value="">All categories</option>
                {(['expense', 'income', 'debt'] as const).map((k) => (
                  <optgroup key={k} label={k === 'debt' ? 'Debt / Loan' : k[0].toUpperCase() + k.slice(1)}>
                    {categories?.filter((c) => c.kind === k).map((c) => (
                      <option key={c.id} value={c.id}>{c.parentId ? '— ' : ''}{c.name}{c.isActive ? '' : ' (inactive)'}</option>
                    ))}
                  </optgroup>
                ))}
              </NativeSelect>
            </div>
            <div>
              <Label>Wallet</Label>
              <NativeSelect value={draft.walletId} onChange={(e) => setDraft({ ...draft, walletId: e.target.value })}>
                <option value="">All wallets</option>
                {wallets?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </NativeSelect>
            </div>
            <div>
              <Label>Person</Label>
              <Input list="filter-contacts" value={draft.person} onChange={(e) => setDraft({ ...draft, person: e.target.value })} placeholder="Any person" autoComplete="off" />
              <datalist id="filter-contacts">{contacts?.map((c) => <option key={c.id} value={c.name} />)}</datalist>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button variant="secondary" onClick={() => setDraft(EMPTY)}>Reset</Button>
              <Button onClick={() => { setFilters(draft); setOpen(false); }}>Apply</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
