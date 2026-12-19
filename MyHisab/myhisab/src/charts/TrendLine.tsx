import { memo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ThemeColors } from '@/hooks/useThemeColors';
import type { MonthPoint } from './IncomeExpenseBar';
import { formatTaka } from '@/utils/money';

export const TrendLine = memo(function TrendLine({ data, c }: { data: MonthPoint[]; c: ThemeColors }) {
  return (
    <ResponsiveContainer width="100%" height={190}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.border} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 10 }} interval="preserveStartEnd" />
        <YAxis width={40} tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 10 }} tickFormatter={(v: number) => formatTaka(v, { compact: true, symbol: false })} />
        <Tooltip contentStyle={{ background: c.card, border: `1px solid ${c.border}`, borderRadius: 12, color: c.fg, fontSize: 12 }} formatter={(v) => formatTaka(Number(v))} />
        <Line type="monotone" dataKey="income" name="Income" stroke={c.income} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="expense" name="Expense" stroke={c.expense} strokeWidth={2.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
});
