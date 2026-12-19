import { memo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, XAxis, YAxis, LabelList } from 'recharts';
import type { DebtTotals } from '@/lib/finance';
import type { ThemeColors } from '@/hooks/useThemeColors';
import { formatTaka } from '@/utils/money';

export const DebtOverview = memo(function DebtOverview({ t, c }: { t: DebtTotals; c: ThemeColors }) {
  const data = [
    { name: 'Lent', value: t.lent, fill: c.income, op: 0.45 },
    { name: 'Receivable', value: t.receivable, fill: c.income, op: 1 },
    { name: 'Borrowed', value: t.borrowed, fill: c.expense, op: 0.45 },
    { name: 'Payable', value: t.payable, fill: c.expense, op: 1 },
  ];
  return (
    <ResponsiveContainer width="100%" height={170}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width={78} tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 12 }} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={16} isAnimationActive={false} background={{ fill: c.elevated, radius: 6 }}>
          {data.map((d) => <Cell key={d.name} fill={d.fill} fillOpacity={d.op} />)}
          <LabelList dataKey="value" position="right" formatter={(v) => formatTaka(Number(v), { compact: true })} style={{ fill: c.fg, fontSize: 12, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
});
