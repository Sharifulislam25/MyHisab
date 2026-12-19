import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, ChevronRight, Database, HandCoins, Info, List, Palette, PieChart, Settings, Shapes, UserRound, Wallet, type LucideIcon } from 'lucide-react';
import { useDebtTotals, useDueItems, useProfile, useWalletBalances } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { Avatar } from '@/components/DebtBits';
import { ProfileEditSheet } from '@/components/ProfileEditSheet';
import { formatTaka } from '@/utils/money';

interface Item { to: string; label: string; icon: LucideIcon; color: string; detail?: string }

function Group({ title, items }: { title: string; items: Item[] }) {
  return (
    <>
      <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card shadow-card">
        {items.map((it) => (
          <Link key={it.label} to={it.to} className="flex min-h-[52px] items-center gap-3 px-4 py-2.5 active:bg-white/5">
            <span className="flex size-8 items-center justify-center rounded-lg" style={{ background: it.color + '26', color: it.color }}><it.icon className="size-[18px]" /></span>
            <span className="flex-1 text-[15px]">{it.label}</span>
            {it.detail && <span className="text-[13px] tabular-nums text-muted">{it.detail}</span>}
            <ChevronRight className="size-4 text-muted" />
          </Link>
        ))}
      </div>
    </>
  );
}

export default function ProfilePage() {
  const profile = useProfile();
  const wb = useWalletBalances();
  const debts = useDebtTotals();
  const [edit, setEdit] = useState(false);
  const dueItems = useDueItems();
  const due = dueItems?.filter((i) => i.status !== 'later').length ?? 0;

  return (
    <>
      <PageHeader title="Profile" />
      <button onClick={() => setEdit(true)} className="flex w-full items-center gap-4 rounded-2xl bg-card p-4 text-left shadow-card">
        {profile ? <Avatar name={profile.name} src={profile.avatar} size={60} /> : <span className="flex size-[60px] items-center justify-center rounded-full bg-primary/15 text-primary"><UserRound className="size-7" /></span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-semibold">{profile?.name ?? 'Create your profile'}</p>
          <p className="truncate text-[13px] text-muted">{profile ? profile.email || 'Stored on this device only' : 'Add your name and photo'}</p>
        </div>
        <span className="text-[14px] font-medium text-primary">{profile ? 'Edit' : 'Set up'}</span>
      </button>

      <Group title="Financial management" items={[
        { to: '/wallets', label: 'Wallets', icon: Wallet, color: '#22C55E', detail: wb ? formatTaka(wb.total, { compact: true }) : undefined },
        { to: '/debts', label: 'Debts & loans', icon: HandCoins, color: '#F59E0B', detail: debts && (debts.receivable || debts.payable) ? `${formatTaka(debts.receivable, { compact: true })} / ${formatTaka(debts.payable, { compact: true })}` : undefined },
        { to: '/reminders', label: 'Reminders', icon: BellRing, color: '#F43F5E', detail: due ? `${due} due` : undefined },
        { to: '/transactions', label: 'Income & expenses', icon: List, color: '#3B82F6' },
        { to: '/categories', label: 'Categories', icon: Shapes, color: '#8B5CF6' },
        { to: '/reports', label: 'Reports', icon: PieChart, color: '#06B6D4' },
      ]} />

      <Group title="Application" items={[
        { to: '/settings#backup', label: 'Backup & restore', icon: Database, color: '#14B8A6' },
        { to: '/settings#appearance', label: 'Theme', icon: Palette, color: '#EC4899' },
        { to: '/settings', label: 'Settings', icon: Settings, color: '#8E8E93' },
        { to: '/settings#about', label: 'About MyHisab', icon: Info, color: '#64748B' },
      ]} />

      <p className="mt-4 px-1 text-[12px] text-muted">Your profile and all financial data are stored only on this device. There is no online account. Export a backup to keep a copy.</p>
      <ProfileEditSheet open={edit} onClose={() => setEdit(false)} />
    </>
  );
}
