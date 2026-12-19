import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, CalendarPlus, Check, ChevronRight, HandCoins, Info, MessageSquareText, Pencil, Plus, Receipt } from 'lucide-react';
import type { Reminder } from '@/types';
import { useContacts, useDueItems, useReminders, useSettings } from '@/hooks/useData';
import { dueLabel, icsForItem, type DueItem } from '@/lib/reminders';
import { reminderRepository } from '@/repositories/reminderRepository';
import { openCalendarEvents } from '@/utils/calendar';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { ReminderEditSheet } from '@/components/ReminderEditSheet';
import { AskMessageSheet, type AskTarget } from '@/components/AskMessageSheet';
import { useFeedback } from '@/components/Feedback';
import { formatTaka } from '@/utils/money';
import { formatDate } from '@/utils/date';
import { cn } from '@/lib/utils';

const GROUPS: { id: string; label: string; test: (i: DueItem) => boolean }[] = [
  { id: 'overdue', label: 'Overdue', test: (i) => i.status === 'overdue' },
  { id: 'today', label: 'Today', test: (i) => i.status === 'today' },
  { id: 'soon', label: 'Next 7 days', test: (i) => i.daysLeft >= 1 && i.daysLeft <= 7 },
  { id: 'later', label: 'Later', test: (i) => i.daysLeft > 7 },
];

export function DueIcon({ item }: { item: DueItem }) {
  const I = item.kind === 'receive' ? HandCoins : item.kind === 'pay' ? HandCoins : Receipt;
  const tone = item.kind === 'receive' ? 'bg-income/15 text-income' : item.kind === 'pay' ? 'bg-expense/15 text-expense' : 'bg-primary/15 text-primary';
  return <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', tone)}><I className="size-5" /></span>;
}

export function dueTone(i: DueItem) {
  return i.status === 'overdue' ? 'text-expense' : i.status === 'today' ? 'text-amber-500' : 'text-muted';
}

export default function RemindersPage() {
  const items = useDueItems();
  const reminders = useReminders();
  const contacts = useContacts();
  const settings = useSettings();
  const nav = useNavigate();
  const { toast } = useFeedback();
  const [selected, setSelected] = useState<DueItem | null>(null);
  const [editing, setEditing] = useState<{ open: boolean; r: Reminder | null }>({ open: false, r: null });
  const [ask, setAsk] = useState<AskTarget | null>(null);
  const phoneOf = useMemo(() => new Map((contacts ?? []).map((c) => [c.id, c.phone])), [contacts]);
  const done = (reminders ?? []).filter((r) => r.done);

  const askFor = (i: DueItem) => {
    if (!i.debt) return;
    setSelected(null);
    setAsk({ name: i.debt.personName, phone: phoneOf.get(i.debt.contactId) ?? '', amount: i.debt.outstanding, due: i.debt.dueDate, kind: i.kind === 'receive' ? 'receive' : 'pay' });
  };

  return (
    <>
      <PageHeader title="Reminders" back action={<Button size="sm" onClick={() => setEditing({ open: true, r: null })}><Plus /> New</Button>} />

      <Card className="flex gap-3 text-[13px] text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>Debts with a due date appear here automatically. Tap <b className="text-fg">Add to Calendar</b> and your iPhone will notify you at 9:00 on the day and {settings.reminderDaysBefore} day(s) before — even when MyHisab is closed.</p>
      </Card>

      {items && items.length > 0 && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => openCalendarEvents(items.map((i) => icsForItem(i, settings.reminderDaysBefore)))}>
          <CalendarPlus /> Add all {items.length} to Calendar
        </Button>
      )}

      {items && items.length === 0 && (
        <Card className="mt-3">
          <EmptyState icon={BellRing} title="Nothing coming up" text="Add a due date when you lend or borrow, or create a reminder for bills and payments."
            action={<Button size="sm" onClick={() => setEditing({ open: true, r: null })}><Plus /> New reminder</Button>} />
        </Card>
      )}

      {GROUPS.map((g) => {
        const list = (items ?? []).filter(g.test);
        if (!list.length) return null;
        return (
          <div key={g.id}>
            <h2 className={cn('mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide', g.id === 'overdue' ? 'text-expense' : 'text-muted')}>{g.label}</h2>
            <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
              {list.map((i) => (
                <button key={i.key} onClick={() => setSelected(i)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-white/5">
                  <DueIcon item={i} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{i.title}</p>
                    <p className={cn('truncate text-[12px]', dueTone(i))}>{dueLabel(i)} · {formatDate(i.date)}</p>
                  </div>
                  {i.amount != null && <span className="text-[15px] font-semibold tabular-nums">{formatTaka(i.amount)}</span>}
                  <ChevronRight className="size-4 text-muted" />
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {done.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Done</h2>
          <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card opacity-70">
            {done.slice(-10).reverse().map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <Check className="size-4 text-primary" />
                <span className="flex-1 truncate text-[14px] line-through">{r.title}</span>
                <button className="text-[13px] font-medium text-primary" onClick={() => reminderRepository.reopen(r.id)}>Undo</button>
              </div>
            ))}
          </div>
        </>
      )}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <SheetContent title={selected.title} description={`${dueLabel(selected)} · ${formatDate(selected.date)}${selected.amount ? ` · ${formatTaka(selected.amount)}` : ''}`}>
            <div className="grid gap-2 pb-2">
              <Button onClick={() => { openCalendarEvents([icsForItem(selected, settings.reminderDaysBefore)]); setSelected(null); }}><CalendarPlus /> Add to Calendar</Button>
              {selected.debt && (
                <>
                  <Button variant="secondary" onClick={() => askFor(selected)}><MessageSquareText /> {selected.kind === 'receive' ? `Ask ${selected.debt.personName.split(' ')[0]} for money` : `Message ${selected.debt.personName.split(' ')[0]}`}</Button>
                  <Button variant="secondary" onClick={() => nav(`/debts/${selected.debt!.id}`)}>Open debt</Button>
                </>
              )}
              {selected.reminder && (
                <>
                  <Button variant="secondary" onClick={async () => { const r = await reminderRepository.complete(selected.reminder!.id); toast(r === 'done' ? 'Marked done' : 'Moved to next date'); setSelected(null); }}>
                    <Check /> {selected.reminder.repeat === 'none' ? 'Mark as done' : 'Done — schedule next'}
                  </Button>
                  <Button variant="secondary" onClick={() => { setEditing({ open: true, r: selected.reminder! }); setSelected(null); }}><Pencil /> Edit</Button>
                </>
              )}
            </div>
          </SheetContent>
        )}
      </Sheet>

      <ReminderEditSheet open={editing.open} reminder={editing.r} onClose={() => setEditing({ open: false, r: null })} />
      <AskMessageSheet target={ask} onClose={() => setAsk(null)} />
    </>
  );
}
