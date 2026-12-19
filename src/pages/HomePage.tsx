import { lazy, Suspense, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, HandCoins, ShieldAlert, UserRound, Wallet as WalletIcon, X } from 'lucide-react';
import { db } from '@/database/db';
import { useDebtTotals, useDueItems, useProfile, useRecentTransactions, useSettings, useTransactions, useWalletBalances } from '@/hooks/useData';
import { Card, SectionTitle } from '@/components/ui/card';
import { Money } from '@/components/Money';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/DebtBits';
import { TransactionList } from '@/components/TransactionList';
import { EmptyState } from '@/components/EmptyState';
import { summarize } from '@/lib/finance';
import { formatMonth, monthKey, monthRange } from '@/utils/date';
import { formatTaka } from '@/utils/money';
import { dueLabel } from '@/lib/reminders';
import { cn } from '@/lib/utils';

const HomeTrend = lazy(() => import('@/charts/HomeTrend'));

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function HomePage() {
  const nav = useNavigate();
  const profile = useProfile();
  const promptDismissed = useLiveQuery(async () => !!(await db.settings.get('profilePromptDismissed'))?.value, []);
  const wb = useWalletBalances();
  const month = monthKey();
  const range = useMemo(() => monthRange(month), [month]);
  const monthTxs = useTransactions(range);
  const recent = useRecentTransactions(5);
  const debts = useDebtTotals();
  const settings = useSettings();
  const s = useMemo(() => summarize(monthTxs ?? []), [monthTxs]);
  const upcoming = (useDueItems() ?? []).filter((i) => i.status !== 'later');

  const backupDue = settings.lastBackupAt == null
    ? (recent?.length ?? 0) > 0
    : Date.now() - settings.lastBackupAt > settings.backupReminderDays * 86_400_000;
  const spentPct = s.income > 0 ? Math.min(100, Math.round((s.expense / s.income) * 100)) : s.expense > 0 ? 100 : 0;
  const firstName = profile?.name.split(' ')[0];

  return (
    <div className="pt-[calc(env(safe-area-inset-top)+12px)]">
      {/* 1. Greeting + profile shortcut */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[13px] text-muted">{greeting()}</p>
          <h1 className="text-[24px] font-bold leading-tight">{firstName ?? 'MyHisab'}</h1>
        </div>
        <Link to="/profile" aria-label="Profile">
          {profile ? <Avatar name={profile.name} src={profile.avatar} size={42} /> : <span className="flex size-[42px] items-center justify-center rounded-full bg-card text-muted"><UserRound className="size-5" /></span>}
        </Link>
      </div>

      {profile === undefined && promptDismissed === false && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-primary/10 px-4 py-3">
          <UserRound className="size-5 shrink-0 text-primary" />
          <Link to="/profile" className="flex-1 text-[14px] font-medium text-primary">Welcome! Set up your profile</Link>
          <button onClick={() => db.settings.put({ key: 'profilePromptDismissed', value: true })} className="rounded-full p-1 text-muted" aria-label="Dismiss"><X className="size-4" /></button>
        </div>
      )}

      {/* 2. Total balance + 3. wallets + 4. quick actions */}
      <div className="glow-hero overflow-hidden rounded-3xl p-5 shadow-card">
        <p className="text-[13px] text-muted">Total balance</p>
        <Money value={wb?.total ?? 0} className="mt-1 block text-[34px] font-bold leading-none tracking-tight" />
        <div className="mt-4 grid grid-cols-3 gap-2">
          {wb?.wallets.map((w) => (
            <Link key={w.id} to={`/wallets/${w.id}`} className="rounded-2xl bg-background/50 px-3 py-2.5 active:opacity-80">
              <p className="flex items-center gap-1.5 text-[12px] text-muted"><Icon name={w.icon} className="size-3.5" />{w.name}</p>
              <p className={'mt-0.5 truncate text-[15px] font-semibold tabular-nums ' + ((wb.balances[w.id] ?? 0) < 0 ? 'text-expense' : '')}>{formatTaka(wb.balances[w.id] ?? 0, { compact: true })}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        <QuickAction icon={ArrowUpRight} label="Expense" tone="text-expense" onClick={() => nav('/add?type=expense')} />
        <QuickAction icon={ArrowDownLeft} label="Income" tone="text-income" onClick={() => nav('/add?type=income')} />
        <QuickAction icon={ArrowLeftRight} label="Transfer" onClick={() => nav('/add?type=transfer')} />
        <QuickAction icon={HandCoins} label="Lend" tone="text-amber-500" onClick={() => nav('/add?type=lent')} />
      </div>

      {backupDue && (
        <Link to="/settings#backup" className="mt-3 flex items-center gap-3 rounded-2xl bg-amber-500/10 px-4 py-3 text-[14px] text-amber-500">
          <ShieldAlert className="size-5 shrink-0" />
          <span className="flex-1">Data lives only on this device. Back it up.</span>
          <ChevronRight className="size-4" />
        </Link>
      )}

      {upcoming.length > 0 && (
        <>
          <SectionTitle action={<Link to="/reminders" className="text-[13px] font-medium text-primary">All</Link>}>Coming up</SectionTitle>
          <Link to="/reminders" className="block divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
            {upcoming.slice(0, 3).map((i) => (
              <div key={i.key} className="flex items-center gap-3 px-4 py-3">
                <span className={cn('size-2.5 shrink-0 rounded-full', i.status === 'overdue' ? 'bg-expense' : i.status === 'today' ? 'bg-amber-500' : 'bg-primary')} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{i.title}</p>
                  <p className={cn('text-[12px]', i.status === 'overdue' ? 'text-expense' : 'text-muted')}>{dueLabel(i)}</p>
                </div>
                {i.amount != null && <span className="text-[14px] font-semibold tabular-nums">{formatTaka(i.amount, { compact: true })}</span>}
              </div>
            ))}
            {upcoming.length > 3 && <p className="px-4 py-2.5 text-center text-[13px] font-medium text-primary">+{upcoming.length - 3} more</p>}
          </Link>
        </>
      )}

      {/* 5. Monthly summary */}
      <SectionTitle action={<Link to="/reports" className="text-[13px] font-medium text-primary">Details</Link>}>{formatMonth(month)}</SectionTitle>
      <Card className="shadow-card">
        <div className="grid grid-cols-2 gap-3">
          <div><p className="text-[12px] text-muted">Income</p><Money value={s.income} className="text-[18px] font-bold text-income" /></div>
          <div><p className="text-[12px] text-muted">Expenses</p><Money value={s.expense} className="text-[18px] font-bold text-expense" /></div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-elevated">
          <div className="h-full rounded-full bg-expense" style={{ width: `${spentPct}%` }} />
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {s.income > 0 ? `Spent ${spentPct}% of income · saved ${formatTaka(Math.max(0, s.net))}` : s.expense > 0 ? 'No income recorded this month' : 'Nothing recorded this month yet'}
        </p>
      </Card>

      {/* 6. Debts */}
      <SectionTitle action={<Link to="/people" className="text-[13px] font-medium text-primary">People</Link>}>Debts</SectionTitle>
      <Link to="/debts" className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card active:opacity-80">
        <div className="flex-1">
          <p className="text-[12px] text-muted">Owed to me</p>
          <Money value={debts?.receivable ?? 0} className="text-[17px] font-bold text-income" />
        </div>
        <div className="h-8 w-px bg-border" />
        <div className="flex-1 pl-1">
          <p className="text-[12px] text-muted">I owe</p>
          <Money value={debts?.payable ?? 0} className="text-[17px] font-bold text-expense" />
        </div>
        <ChevronRight className="size-4 text-muted" />
      </Link>

      {/* 7. Recent */}
      <SectionTitle action={<Link to="/transactions" className="text-[13px] font-medium text-primary">See all</Link>}>Recent</SectionTitle>
      {recent && recent.length > 0 ? (
        <TransactionList txs={recent} grouped={false} />
      ) : (
        <Card>
          <EmptyState icon={WalletIcon} title="No transactions yet" text="Record your first income or expense — it takes a few seconds." action={<Link to="/add" className="font-semibold text-primary">Add transaction</Link>} />
        </Card>
      )}

      {/* 8. Graph */}
      {recent && recent.length > 0 && (
        <>
          <SectionTitle action={<Link to="/reports" className="text-[13px] font-medium text-primary">Reports</Link>}>Last 6 months</SectionTitle>
          <Card className="px-2 shadow-card">
            <Suspense fallback={<div className="h-[200px]" />}>
              <HomeTrend />
            </Suspense>
          </Card>
        </>
      )}
    </div>
  );
}

function QuickAction({ icon: I, label, onClick, tone }: { icon: typeof ArrowUpRight; label: string; onClick: () => void; tone?: string }) {
  return (
    <button onClick={onClick} className="flex h-[68px] flex-col items-center justify-center gap-1 rounded-2xl bg-card text-[12px] font-medium shadow-card active:scale-[0.98]">
      <I className={'size-5 ' + (tone ?? 'text-primary')} />
      {label}
    </button>
  );
}
