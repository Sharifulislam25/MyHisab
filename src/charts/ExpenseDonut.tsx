import { memo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import type { CategorySlice } from '@/lib/finance';
import type { ThemeColors } from '@/hooks/useThemeColors';
import { formatTaka } from '@/utils/money';

export const ExpenseDonut = memo(function ExpenseDonut({ data, total, c }: { data: CategorySlice[]; total: number; c: ThemeColors }) {
  const shown = data.length ? data : [{ key: 'none', name: 'None', color: c.elevated, icon: '', value: 1 }];
  return (
    <div className="relative mx-auto h-[210px] w-full max-w-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={shown} dataKey="value" nameKey="name" innerRadius="72%" outerRadius="96%" paddingAngle={data.length > 1 ? 2 : 0} cornerRadius={6} stroke="none" isAnimationActive={false}>
            {shown.map((s) => <Cell key={s.key} fill={s.color} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[12px] text-muted">Total spent</span>
        <span className="text-[22px] font-bold tabular-nums">{formatTaka(total, { compact: total >= 1_000_000_00 })}</span>
      </div>
    </div>
  );
});
