import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { Card, SectionTitle } from '@/components/ui/card';
import { IconBadge } from '@/components/Icon';
import { useCategories, useDebtTotals, useTransactions } from '@/hooks/useData';
import { useThemeColors } from '@/hooks/useThemeColors';
import { expenseByCategory, summarize } from '@/lib/finance';
import { formatMonth, lastNMonths, monthKey, monthRange } from '@/utils/date';
import { formatTaka } from '@/utils/money';
import { IncomeExpenseBar, type MonthPoint } from '@/charts/IncomeExpenseBar';
import { TrendLine } from '@/charts/TrendLine';
import { ExpenseDonut } from '@/charts/ExpenseDonut';
import { DebtOverview } from '@/charts/DebtOverview';
import { cn } from '@/lib/utils';

export default function ReportsPage() {
  const [month, setMonth] = useState(monthKey());
  const months12 = useMemo(() => lastNMonths(month, 12), [month]);
  const range = useMemo(() => ({ start: monthRange(months12[0]).start, end: monthRange(month).end }), [months12, month]);
  const txs = useTransactions(range);
  const categories = useCategories();
  const debtTotals = useDebtTotals();
  const c = useThemeColors();
  const [showAll, setShowAll] = useState(false);

  const { current, series, slices } = useMemo(() => {
    const all = txs ?? [];
    const byMonth = new Map<string, typeof all>();
    for (const t of all) {
      const k = t.date.slice(0, 7);
      (byMonth.get(k) ?? byMonth.set(k, []).get(k)!).push(t);
    }
    const series: MonthPoint[] = months12.map((m) => {
      const s = summarize(byMonth.get(m) ?? []);
      return { label: formatMonth(m, false), income: s.income, expense: s.expense };
    });
    const monthTxs = byMonth.get(month) ?? [];
    const catMap = new Map((categories ?? []).map((cat) => [cat.id, cat]));
    const slices = expenseByCategory(monthTxs, (id) => {
      const cat = id ? catMap.get(id) : undefined;
      if (!cat) return null;
      return cat.parentId ? catMap.get(cat.parentId) ?? cat : cat;
    });
    return { current: summarize(monthTxs), series, slices };
  }, [txs, months12, month, categories]);

  const shownSlices = showAll ? slices : slices.slice(0, 6);

  return (
    <>
      <PageHeader title="Reports" back />
      <MonthSwitcher value={month} onChange={setMonth} />

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Tile label="Income" value={current.income} tone="text-income" />
        <Tile label="Expense" value={current.expense} tone="text-expense" />
        <Tile label="Net" value={current.net} tone={current.net >= 0 ? 'text-income' : 'text-expense'} />
      </div>

      <SectionTitle>Spending by category</SectionTitle>
      <Card className="shadow-card">
        <ExpenseDonut data={slices} total={current.expense} c={c} />
        {slices.length === 0 ? (
          <p className="pb-2 text-center text-[14px] text-muted">No expenses in {formatMonth(month)}.</p>
        ) : (
          <div className="mt-3 divide-y divide-border/60">
            {shownSlices.map((s) => {
              const pct = current.expense ? Math.round((s.value / current.expense) * 100) : 0;
              return (
                <div key={s.key} className="flex items-center gap-3 py-2.5">
                  <IconBadge name={s.icon} color={s.color} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-[14px]">
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="font-semibold tabular-nums">{formatTaka(s.value)}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: s.color }} /></div>
                      <span className="w-9 text-right text-[11px] tabular-nums text-muted">{pct}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {slices.length > 6 && (
              <button onClick={() => setShowAll((v) => !v)} className="w-full pt-2.5 text-[13px] font-medium text-primary">{showAll ? 'Show less' : `Show all ${slices.length}`}</button>
            )}
          </div>
        )}
      </Card>

      <SectionTitle>Income vs expense · 6 months</SectionTitle>
      <Card className="px-2 shadow-card">
        <Legend c={c} />
        <IncomeExpenseBar data={series.slice(-6)} c={c} />
      </Card>

      <SectionTitle>Trend · 12 months</SectionTitle>
      <Card className="px-2 shadow-card">
        <Legend c={c} />
        <TrendLine data={series} c={c} />
      </Card>

      <SectionTitle>Debt overview · all time</SectionTitle>
      <Card className="px-3 shadow-card">
        {debtTotals && <DebtOverview t={debtTotals} c={c} />}
      </Card>
    </>
  );
}

function Tile({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <Card className="px-3 py-3 shadow-card">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={cn('truncate text-[15px] font-bold tabular-nums', tone)}>{formatTaka(value, { compact: true })}</p>
    </Card>
  );
}

function Legend({ c }: { c: { income: string; expense: string } }) {
  return (
    <div className="mb-1 flex gap-4 px-2 text-[12px] text-muted">
      <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: c.income }} />Income</span>
      <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: c.expense }} />Expense</span>
    </div>
  );
}
