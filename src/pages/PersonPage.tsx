import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArchiveRestore, ChevronRight, MessageSquareText, Pencil, Phone, Plus, StickyNote, Trash2 } from 'lucide-react';
import { AskMessageSheet, type AskTarget } from '@/components/AskMessageSheet';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { useContact, useDebts, useWalletMap } from '@/hooks/useData';
import { totalsByPerson } from '@/lib/finance';
import { byNewest } from '@/repositories/transactionRepository';
import { contactAdmin } from '@/repositories/contactRepository';
import { PageHeader } from '@/components/PageHeader';
import { Card, SectionTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, Progress, StatusBadge } from '@/components/DebtBits';
import { TransactionList } from '@/components/TransactionList';
import { TransactionDetailSheet } from '@/components/TransactionDetailSheet';
import { ContactEditSheet } from '@/components/ContactEditSheet';
import { useFeedback } from '@/components/Feedback';
import { formatTaka } from '@/utils/money';
import { formatDate, isOverdue } from '@/utils/date';
import { cn } from '@/lib/utils';

export default function PersonPage() {
  const { contactId } = useParams();
  const contact = useContact(contactId);
  const debts = useDebts();
  const wallets = useWalletMap();
  const nav = useNavigate();
  const { confirm, toast } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [txId, setTxId] = useState<string | null>(null);
  const [ask, setAsk] = useState<AskTarget | null>(null);
  const [tab, setTab] = useState<'debts' | 'repayments' | 'all'>('debts');
  const txs = useLiveQuery(async () => (contactId ? (await db.transactions.where('contactId').equals(contactId).toArray()).sort(byNewest) : []), [contactId]);

  const mine = useMemo(() => (debts ?? []).filter((d) => d.contactId === contactId), [debts, contactId]);
  const t = useMemo(() => totalsByPerson(mine).get(contactId ?? '') ?? { lent: 0, borrowed: 0, received: 0, repaid: 0, receivable: 0, payable: 0, net: 0, openDebts: 0 }, [mine, contactId]);
  const repayments = useMemo(
    () => mine.flatMap((d) => d.payments.map((p) => ({ ...p, direction: d.direction }))).sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date))),
    [mine],
  );

  if (contact === undefined) return <PageHeader title="Person" back="/people" />;
  const name = contact.name;
  const first = name.split(' ')[0];
  const net = t.net;

  const onDelete = async () => {
    const u = await contactAdmin.usage(contact.id);
    const linked = u.transactions + u.debts > 0;
    const ok = await confirm({
      title: linked ? `Archive ${name}?` : `Delete ${name}?`,
      message: linked
        ? `${name} has ${u.transactions} linked record(s). They will be hidden from People, but every transaction, debt and repayment stays exactly as it is. You can restore them later.`
        : 'This person has no records and will be removed.',
      confirmText: linked ? 'Archive' : 'Delete',
      destructive: !linked,
    });
    if (!ok) return;
    const r = await contactAdmin.remove(contact.id);
    toast(r === 'deleted' ? 'Person deleted' : 'Person archived');
    nav('/people', { replace: true });
  };

  return (
    <>
      <PageHeader title={name} back action={<button onClick={() => setEditing(true)} className="rounded-full bg-card p-2.5 text-primary" aria-label="Edit person"><Pencil className="size-4" /></button>} />

      {contact.archived && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-amber-500/10 px-4 py-3 text-[14px] text-amber-500">
          <span className="flex-1">This person is archived.</span>
          <button className="flex items-center gap-1 font-semibold" onClick={async () => { await contactAdmin.restore(contact.id); toast('Restored'); }}><ArchiveRestore className="size-4" /> Restore</button>
        </div>
      )}

      <Card className="glow-hero shadow-card">
        <div className="flex items-center gap-4">
          <Avatar name={name} src={contact.avatar} size={56} />
          <div className="min-w-0 flex-1">
            {contact.description && <p className="truncate text-[13px] text-muted">{contact.description}</p>}
            <p className="text-[13px] text-muted">{net === 0 ? 'All settled' : net > 0 ? `${first} owes you` : `You owe ${first}`}</p>
            <p className={cn('text-[28px] font-bold leading-tight tabular-nums', net > 0 ? 'text-income' : net < 0 ? 'text-expense' : 'text-muted')}>{formatTaka(Math.abs(net))}</p>
          </div>
          {contact.phone && <a href={`tel:${contact.phone}`} className="rounded-full bg-background/50 p-3 text-primary" aria-label={`Call ${name}`}><Phone className="size-5" /></a>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
          <Stat label="Total lent" value={t.lent} />
          <Stat label="Total borrowed" value={t.borrowed} />
          <Stat label="To receive" value={t.receivable} tone="text-income" />
          <Stat label="To pay" value={t.payable} tone="text-expense" />
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to={`/add?type=lent&person=${encodeURIComponent(name)}`} className="flex h-12 items-center justify-center gap-1 rounded-xl bg-card text-[14px] font-semibold"><Plus className="size-4 text-income" /> Lend</Link>
        <Link to={`/add?type=borrowed&person=${encodeURIComponent(name)}`} className="flex h-12 items-center justify-center gap-1 rounded-xl bg-card text-[14px] font-semibold"><Plus className="size-4 text-expense" /> Borrow</Link>
      </div>

      {(t.receivable > 0 || t.payable > 0) && (
        <Button variant="secondary" className="mt-2 w-full" onClick={() => {
          const kind = t.receivable > 0 ? 'receive' : 'pay';
          const due = mine.filter((d) => d.outstanding > 0 && d.direction === (kind === 'receive' ? 'lent' : 'borrowed') && d.dueDate).map((d) => d.dueDate!).sort()[0] ?? null;
          setAsk({ name, phone: contact.phone, amount: kind === 'receive' ? t.receivable : t.payable, due, kind });
        }}>
          <MessageSquareText /> {t.receivable > 0 ? `Ask ${first} for ${formatTaka(t.receivable)}` : `Message ${first} about ${formatTaka(t.payable)}`}
        </Button>
      )}

      {contact.notes && (
        <Card className="mt-3">
          <p className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-muted"><StickyNote className="size-3.5" /> Notes</p>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{contact.notes}</p>
        </Card>
      )}

      <div className="mt-5 grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
        {([['debts', `Debts (${mine.length})`], ['repayments', `Repaid (${repayments.length})`], ['all', `All (${txs?.length ?? 0})`]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={cn('h-9 rounded-xl text-[13px] font-semibold', tab === k ? 'bg-primary text-primary-foreground' : 'text-muted')}>{label}</button>
        ))}
      </div>

      <div className="mt-3">
        {tab === 'debts' && (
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
                  <span>{formatTaka(d.outstanding)} outstanding</span>
                  <ChevronRight className="size-4" />
                </div>
              </Link>
            ))}
            {mine.length === 0 && <Card><p className="py-3 text-center text-[14px] text-muted">No debts with {first}.</p></Card>}
          </div>
        )}
        {tab === 'repayments' && (
          repayments.length ? (
            <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
              {repayments.map((p) => (
                <button key={p.id} onClick={() => setTxId(p.transactionId)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-white/5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{p.direction === 'lent' ? 'Received from' : 'Paid to'} {first}</p>
                    <p className="truncate text-[12px] text-muted">{formatDate(p.date)} · {wallets.get(p.walletId)?.name}{p.notes ? ` · ${p.notes}` : ''}</p>
                  </div>
                  <span className={cn('font-semibold tabular-nums', p.direction === 'lent' ? 'text-income' : 'text-expense')}>{p.direction === 'lent' ? '+' : '-'}{formatTaka(p.amount)}</span>
                </button>
              ))}
            </div>
          ) : <Card><p className="py-3 text-center text-[14px] text-muted">No repayments yet.</p></Card>
        )}
        {tab === 'all' && (txs && txs.length ? <TransactionList txs={txs} /> : <Card><p className="py-3 text-center text-[14px] text-muted">No transactions with {first}.</p></Card>)}
      </div>

      <SectionTitle>&nbsp;</SectionTitle>
      {!contact.archived && <Button variant="ghost" className="w-full text-expense" onClick={onDelete}><Trash2 /> Delete person</Button>}

      <ContactEditSheet open={editing} contact={contact} onClose={() => setEditing(false)} />
      <TransactionDetailSheet id={txId} onClose={() => setTxId(null)} />
      <AskMessageSheet target={ask} onClose={() => setAsk(null)} />
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl bg-background/50 p-2.5">
      <p className="text-muted">{label}</p>
      <p className={cn('text-[15px] font-semibold tabular-nums', tone)}>{formatTaka(value)}</p>
    </div>
  );
}
