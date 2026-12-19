import { useMemo, useState } from 'react';
import { Check, ChevronRight, Search, UserPlus, X } from 'lucide-react';
import { useContacts, useDebts } from '@/hooks/useData';
import { totalsByPerson } from '@/lib/finance';
import { formatTaka } from '@/utils/money';
import { Sheet, SheetContent } from './ui/sheet';
import { Input } from './ui/input';
import { Avatar } from './DebtBits';
import { cn } from '@/lib/utils';

/**
 * Searchable person selector. Picking an existing contact or typing a new name both
 * resolve to a name; the transaction service links (or creates) the contact on save.
 */
export function PersonPicker({ value, onChange, placeholder = 'Choose a person', optional }: { value: string; onChange: (name: string) => void; placeholder?: string; optional?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const contacts = useContacts();
  const debts = useDebts();
  const totals = useMemo(() => totalsByPerson(debts ?? []), [debts]);
  const query = q.trim().toLowerCase();
  const list = (contacts ?? []).filter((c) => !c.archived && (!query || c.name.toLowerCase().includes(query) || c.phone.includes(query)));
  const exact = (contacts ?? []).some((c) => !c.archived && c.name.toLowerCase() === query);
  const current = (contacts ?? []).find((c) => c.name.toLowerCase() === value.trim().toLowerCase());

  const pick = (name: string) => { onChange(name); setOpen(false); setQ(''); };

  return (
    <>
      <div className="flex h-14 w-full items-center gap-3 rounded-xl bg-elevated px-3">
        <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {value ? <Avatar name={value} src={current?.avatar} size={34} /> : <span className="flex size-[34px] items-center justify-center rounded-full border border-dashed border-white/20 text-muted"><UserPlus className="size-4" /></span>}
          <span className={cn('flex-1 truncate text-base', !value && 'text-muted')}>{value || placeholder}</span>
          {!value && <ChevronRight className="size-5 text-muted" />}
        </button>
        {value && optional && <button type="button" onClick={() => onChange('')} className="rounded-full p-1.5 text-muted" aria-label="Clear person"><X className="size-4" /></button>}
        {value && !optional && <ChevronRight className="size-5 text-muted" />}
      </div>
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(''); }}>
        <SheetContent title="Choose person">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or type a new name" className="pl-10" autoCapitalize="words" autoComplete="off" enterKeyHint="done"
              onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) pick(list.length === 1 && !exact ? list[0].name : q.trim()); }} />
          </div>
          <div className="mt-3 pb-4">
            {q.trim() && !exact && (
              <button onClick={() => pick(q.trim())} className="flex w-full items-center gap-3 rounded-xl bg-primary/10 px-3 py-3 text-left text-primary">
                <UserPlus className="size-5" /> <span className="font-semibold">Add “{q.trim()}” as new person</span>
              </button>
            )}
            <div className="mt-1 divide-y divide-border/50">
              {list.map((c) => {
                const t = totals.get(c.id);
                return (
                  <button key={c.id} onClick={() => pick(c.name)} className="flex w-full items-center gap-3 py-2.5 text-left">
                    <Avatar name={c.name} src={c.avatar} size={38} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{c.name}</p>
                      <p className="truncate text-[12px] text-muted">
                        {t && t.net !== 0 ? (t.net > 0 ? `Owes you ${formatTaka(t.net)}` : `You owe ${formatTaka(-t.net)}`) : c.description || c.phone || 'Settled'}
                      </p>
                    </div>
                    {c.name === value && <Check className="size-4 text-primary" />}
                  </button>
                );
              })}
            </div>
            {list.length === 0 && !q.trim() && <p className="py-6 text-center text-[14px] text-muted">No people yet. Type a name to add one.</p>}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
