import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

export function PageHeader({ title, back, action, subtitle }: { title: string; back?: boolean | string; action?: ReactNode; subtitle?: string }) {
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-2 bg-background/90 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur-md">
      <div className="flex min-h-[40px] items-center gap-2">
        {back && (
          <button
            onClick={() => (typeof back === 'string' ? nav(back) : window.history.length > 1 ? nav(-1) : nav('/'))}
            className="-ml-2 flex items-center rounded-full p-1.5 text-primary"
            aria-label="Back"
          >
            <ChevronLeft className="size-7" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[22px] font-bold leading-tight">{title}</h1>
          {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}
