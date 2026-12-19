import { useState } from 'react';
import { ChevronRight, Check } from 'lucide-react';
import type { Category, CategoryKind, Wallet } from '@/types';
import { useCategoryTree } from '@/hooks/useData';
import { Sheet, SheetContent } from './ui/sheet';
import { Icon, IconBadge } from './Icon';
import { cn } from '@/lib/utils';
import { formatTaka } from '@/utils/money';

export function WalletPicker({ wallets, value, onChange, balances, exclude }: { wallets: Wallet[]; value: string; onChange: (id: string) => void; balances?: Record<string, number>; exclude?: string }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {wallets.map((w) => {
        const active = w.id === value;
        const disabled = w.id === exclude;
        return (
          <button
            key={w.id}
            disabled={disabled}
            onClick={() => onChange(w.id)}
            className={cn('flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition', active ? 'border-primary bg-primary/10' : 'border-transparent bg-elevated', disabled && 'opacity-30')}
          >
            <span className="flex items-center gap-1.5 text-[14px] font-semibold">
              <Icon name={w.icon} className="size-4" />
              {w.name}
            </span>
            {balances && <span className="mt-0.5 text-[12px] tabular-nums text-muted">{formatTaka(balances[w.id] ?? 0, { compact: true })}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function CategoryPicker({ kind, value, onChange, fallback }: { kind: CategoryKind; value: string | null; onChange: (c: Category) => void; fallback?: { name: string; icon: string; color: string } }) {
  const [open, setOpen] = useState(false);
  const tree = useCategoryTree(kind);
  const all = tree?.flatMap((g) => [g.parent, ...g.children]) ?? [];
  const current = all.find((c) => c.id === value);
  const shown = current ?? (value && fallback ? fallback : null);

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex h-14 w-full items-center gap-3 rounded-xl bg-elevated px-3 text-left">
        {shown ? <IconBadge name={shown.icon} color={shown.color} size={34} /> : <span className="size-[34px] rounded-full border border-dashed border-white/20" />}
        <span className={cn('flex-1 text-base', !shown && 'text-muted')}>{shown?.name ?? 'Choose category'}</span>
        <ChevronRight className="size-5 text-muted" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Choose category">
          <div className="space-y-4 pb-4">
            {tree?.map(({ parent, children }) => (
              <div key={parent.id}>
                <CatButton c={parent} active={parent.id === value} onPick={() => { onChange(parent); setOpen(false); }} />
                {children.length > 0 && (
                  <div className="ml-6 mt-1 grid grid-cols-2 gap-1.5 border-l border-white/10 pl-3">
                    {children.map((c) => (
                      <CatButton key={c.id} c={c} small active={c.id === value} onPick={() => { onChange(c); setOpen(false); }} />
                    ))}
                  </div>
                )}
              </div>
            ))}
            {tree && tree.length === 0 && <p className="py-6 text-center text-muted">No active categories. Add one in Categories.</p>}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function CatButton({ c, active, onPick, small }: { c: Category; active: boolean; onPick: () => void; small?: boolean }) {
  return (
    <button onClick={onPick} className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-white/5', active && 'bg-primary/10')}>
      <IconBadge name={c.icon} color={c.color} size={small ? 30 : 38} />
      <span className={cn('flex-1 truncate', small ? 'text-[14px]' : 'text-[15px] font-medium')}>{c.name}</span>
      {active && <Check className="size-4 text-primary" />}
    </button>
  );
}
