import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, HandCoins, Plus, Settings, ShieldAlert, Wallet as WalletIcon } from 'lucide-react';
import { useDebtTotals, useRecentTransactions, useSettings, useTransactions, useWalletBalances } from '@/hooks/useData';
import { Card, SectionTitle } from '@/components/ui/card';
import { Money } from '@/components/Money';
import { Icon } from '@/components/Icon';
import { TransactionList } from '@/components/TransactionList';
import { EmptyState } from '@/components/EmptyState';
import { summarize } from '@/lib/finance';
import { formatMonth, monthKey, monthRange } from '@/utils/date';
import { formatTaka } from '@/utils/money';

export default function HomePage() {
  const nav = useNavigate();
  const wb = useWalletBalances();
  const month = monthKey();
  const range = useMemo(() => monthRange(month), [month]);
  const monthTxs = useTransactions(range);
  const recent = useRecentTransactions(6);
  const debts = useDebtTotals();
  const settings = useSettings();
  const s = useMemo(() => summarize(monthTxs ?? []), [monthTxs]);

  const backupDue = settings.lastBackupAt == null
    ? (recent?.length ?? 0) > 0
    : Date.now() - settings.lastBackupAt > settings.backupReminderDays * 86_400_000;

  const spentPct = s.income > 0 ? Math.min(100, Math.round((s.expense / s.income) * 100)) : s.expense > 0 ? 100 : 0;

  return (
    <div className="pt-[calc(env(safe-area-inset-top)+12px)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[13px] text-muted">{formatMonth(month)}</p>
          <h1 className="text-[24px] font-bold leading-tight">MyHisab</h1>
        </div>
        <Link to="/settings" className="rounded-full bg-card p-2.5 text-muted" aria-label="Settings"><Settings className="size-5" /></Link>
      </div>

      {/* Hero: total balance + this month */}
      <div className="glow-hero overflow-hidden rounded-3xl p-5 shadow-card">
        <p className="text-[13px] text-muted">Total balance</p>
        <Money value={wb?.total ?? 0} className="mt-1 block text-[34px] font-bold leading-none tracking-tight" />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-background/50 p-3">
            <p className="flex items-center gap-1 text-[12px] text-muted"><ArrowDownLeft className="size-3.5 text-income" /> Income</p>
            <Money value={s.income} className="mt-1 block text-[17px] font-semibold text-income" />
          </div>
          <div className="rounded-2xl bg-background/50 p-3">
            <p className="flex items-center gap-1 text-[12px] text-muted"><ArrowUpRight className="size-3.5 text-expense" /> Expenses</p>
            <Money value={s.expense} className="mt-1 block text-[17px] font-semibold text-expense" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <QuickAction icon={Plus} label="Add" onClick={() => nav('/add')} primary />
          <QuickAction icon={ArrowLeftRight} label="Transfer" onClick={() => nav('/add?type=transfer')} />
          <QuickAction icon={HandCoins} label="Debts" onClick={() => nav('/debts')} />
        </div>
      </div>

      {backupDue && (
        <Link to="/settings#backup" className="mt-3 flex items-center gap-3 rounded-2xl bg-amber-500/10 px-4 py-3 text-[14px] text-amber-500">
          <ShieldAlert className="size-5 shrink-0" />
          <span className="flex-1">Your data lives only on this device. Back it up now.</span>
          <ChevronRight className="size-4" />
        </Link>
      )}

      {/* Wallets */}
      <SectionTitle action={<Link to="/wallets" className="text-[13px] font-medium text-primary">Manage</Link>}>Wallets</SectionTitle>
      <div className="grid grid-cols-3 gap-2">
        {wb?.wallets.map((w) => (
          <Link key={w.id} to={`/wallets/${w.id}`} className="rounded-2xl bg-card p-3 shadow-card active:opacity-80">
            <span className="mb-2 inline-flex size-8 items-center justify-center rounded-full" style={{ backgroundColor: w.color + '26', color: w.color }}>
              <Icon name={w.icon} className="size-4" />
            </span>
            <p className="text-[13px] text-muted">{w.name}</p>
            <p className={'truncate text-[15px] font-semibold tabular-nums ' + ((wb.balances[w.id] ?? 0) < 0 ? 'text-expense' : '')}>
              {formatTaka(wb.balances[w.id] ?? 0, { compact: true })}
            </p>
          </Link>
        ))}
      </div>

      {/* Debts */}
      <SectionTitle action={<Link to="/debts" className="text-[13px] font-medium text-primary">Open</Link>}>Debts</SectionTitle>
      <Link to="/debts" className="grid grid-cols-2 gap-2">
        <Card className="shadow-card">
          <p className="text-[12px] text-muted">Others owe me</p>
          <Money value={debts?.receivable ?? 0} className="mt-1 block text-[18px] font-bold text-income" />
          <p className="mt-1 text-[12px] text-muted">Lent {formatTaka(debts?.lent ?? 0, { compact: true })}</p>
        </Card>
        <Card className="shadow-card">
          <p className="text-[12px] text-muted">I owe others</p>
          <Money value={debts?.payable ?? 0} className="mt-1 block text-[18px] font-bold text-expense" />
          <p className="mt-1 text-[12px] text-muted">Borrowed {formatTaka(debts?.borrowed ?? 0, { compact: true })}</p>
        </Card>
      </Link>

      {/* Monthly summary */}
      <SectionTitle action={<Link to="/reports" className="text-[13px] font-medium text-primary">Reports</Link>}>{formatMonth(month)} summary</SectionTitle>
      <Card className="shadow-card">
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] text-muted">Net savings</span>
          <Money value={s.net} sign className={'text-[18px] font-bold ' + (s.net >= 0 ? 'text-income' : 'text-expense')} />
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-elevated">
          <div className="h-full rounded-full bg-expense transition-all" style={{ width: `${spentPct}%` }} />
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {s.income > 0 ? `Spent ${spentPct}% of income` : s.expense > 0 ? 'No income recorded this month' : 'Nothing recorded this month yet'}
          {s.count > 0 && ` · ${s.count} records`}
        </p>
        {(s.lent > 0 || s.borrowed > 0 || s.transfers > 0) && (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-[12px]">
            <div><p className="text-muted">Lent</p><p className="font-semibold tabular-nums">{formatTaka(s.lent, { compact: true })}</p></div>
            <div><p className="text-muted">Borrowed</p><p className="font-semibold tabular-nums">{formatTaka(s.borrowed, { compact: true })}</p></div>
            <div><p className="text-muted">Transfers</p><p className="font-semibold tabular-nums">{formatTaka(s.transfers, { compact: true })}</p></div>
          </div>
        )}
      </Card>

      {/* Recent */}
      <SectionTitle action={<Link to="/transactions" className="text-[13px] font-medium text-primary">See all</Link>}>Recent</SectionTitle>
      {recent && recent.length > 0 ? (
        <TransactionList txs={recent} grouped={false} />
      ) : (
        <Card>
          <EmptyState icon={WalletIcon} title="No transactions yet" text="Record your first income or expense — it takes a few seconds." action={<Link to="/add" className="font-semibold text-primary">Add transaction</Link>} />
        </Card>
      )}
    </div>
  );
}

function QuickAction({ icon: I, label, onClick, primary }: { icon: typeof Plus; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button onClick={onClick} className={'flex h-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold active:scale-[0.98] ' + (primary ? 'bg-primary text-primary-foreground' : 'bg-background/50 text-fg')}>
      <I className="size-4" /> {label}
    </button>
  );
}
