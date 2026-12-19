import { useMemo } from 'react';
import { IncomeExpenseBar } from './IncomeExpenseBar';
import { useTransactions } from '@/hooks/useData';
import { useThemeColors } from '@/hooks/useThemeColors';
import { summarize } from '@/lib/finance';
import { formatMonth, lastNMonths, monthKey, monthRange } from '@/utils/date';

/** Lazy-loaded so the chart library doesn't slow the first paint of Home. */
export default function HomeTrend() {
  const months = useMemo(() => lastNMonths(monthKey(), 6), []);
  const range = useMemo(() => ({ start: monthRange(months[0]).start, end: monthRange(months[5]).end }), [months]);
  const txs = useTransactions(range);
  const c = useThemeColors();
  const data = useMemo(() => months.map((m) => {
    const s = summarize((txs ?? []).filter((t) => t.date.startsWith(m)));
    return { label: formatMonth(m, false), income: s.income, expense: s.expense };
  }), [txs, months]);
  return <IncomeExpenseBar data={data} c={c} />;
}
