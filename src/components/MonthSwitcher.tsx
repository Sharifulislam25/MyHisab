import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonth, monthKey, shiftMonth } from '@/utils/date';

export function MonthSwitcher({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const isCurrent = value >= monthKey();
  return (
    <div className="flex items-center justify-between rounded-2xl bg-card px-2 py-1.5">
      <button className="rounded-full p-2 text-white/80 active:bg-white/10" onClick={() => onChange(shiftMonth(value, -1))} aria-label="Previous month">
        <ChevronLeft className="size-5" />
      </button>
      <label className="relative flex items-center">
        <span className="text-[15px] font-semibold">{formatMonth(value)}</span>
        <input
          type="month"
          value={value}
          max={monthKey()}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 opacity-0"
          aria-label="Choose month"
        />
      </label>
      <button className="rounded-full p-2 text-white/80 active:bg-white/10 disabled:opacity-30" disabled={isCurrent} onClick={() => onChange(shiftMonth(value, 1))} aria-label="Next month">
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
