import { memo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ThemeColors } from '@/hooks/useThemeColors';
import { formatTaka } from '@/utils/money';

export interface MonthPoint { label: string; income: number; expense: number }

export const IncomeExpenseBar = memo(function IncomeExpenseBar({ data, c }: { data: MonthPoint[]; c: ThemeColors }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barGap={2}>
        <CartesianGrid vertical={false} stroke={c.border} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 11 }} />
        <YAxis width={40} tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 10 }} tickFormatter={(v: number) => formatTaka(v, { compact: true, symbol: false })} />
        <Tooltip cursor={{ fill: c.elevated, opacity: 0.5 }} contentStyle={{ background: c.card, border: `1px solid ${c.border}`, borderRadius: 12, color: c.fg, fontSize: 12 }} formatter={(v) => formatTaka(Number(v))} />
        <Bar dataKey="income" name="Income" fill={c.income} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
        <Bar dataKey="expense" name="Expense" fill={c.expense} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
});
