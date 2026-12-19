import type { DebtStatus } from '@/types';
import { Badge } from './ui/card';

export function StatusBadge({ status, overdue }: { status: DebtStatus; overdue?: boolean }) {
  if (status === 'paid') return <Badge tone="green">Paid</Badge>;
  if (overdue) return <Badge tone="red">Overdue</Badge>;
  if (status === 'partial') return <Badge tone="amber">Partially paid</Badge>;
  return <Badge>Active</Badge>;
}

export function Avatar({ name, size = 40, src }: { name: string; size?: number; src?: string }) {
  if (src) return <img src={src} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold" style={{ width: size, height: size, background: `hsl(${h} 60% 50% / 0.18)`, color: `hsl(${h} 70% 60%)`, fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}

export function Progress({ value, tone = 'primary' }: { value: number; tone?: 'primary' | 'income' | 'expense' }) {
  const bg = tone === 'income' ? 'bg-income' : tone === 'expense' ? 'bg-expense' : 'bg-primary';
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
      <div className={'h-full rounded-full ' + bg} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
