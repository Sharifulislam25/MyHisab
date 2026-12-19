import { Suspense } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, List, Plus, UserRound, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const items: { to: string; label: string; icon: typeof Home; end?: boolean; primary?: boolean; also?: string[] }[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/transactions', label: 'Transactions', icon: List },
  { to: '/add', label: 'Add', icon: Plus, primary: true },
  { to: '/people', label: 'People', icon: Users, also: ['/people', '/debts'] },
  { to: '/profile', label: 'Profile', icon: UserRound, also: ['/profile', '/settings', '/reminders', '/wallets', '/categories', '/reports'] },
];

function BottomNav() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-card/90 backdrop-blur-xl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center">
        {items.map((it) =>
          it.primary ? (
            <button key={it.to} onClick={() => nav('/add')} className="flex justify-center" aria-label="Add transaction">
              <span className="-mt-7 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background active:scale-95">
                <Plus className="size-7" strokeWidth={2.6} />
              </span>
            </button>
          ) : (
            <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cn('flex h-full flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium', isActive || it.also?.some((p) => pathname.startsWith(p)) ? 'text-primary' : 'text-muted')}>
              <it.icon className="size-[22px]" />
              {it.label}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}

export function PageFallback() {
  return <div className="flex h-[60vh] items-center justify-center"><div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
}

export function AppLayout() {
  const { pathname } = useLocation();
  const hideNav = pathname.startsWith('/add') || pathname.startsWith('/edit');
  return (
    <div className="mx-auto min-h-[100dvh] max-w-lg px-4" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left))', paddingRight: 'max(16px, env(safe-area-inset-right))' }}>
      <main className={hideNav ? 'pb-[calc(env(safe-area-inset-bottom)+16px)]' : 'pb-nav'}>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      {!hideNav && <BottomNav />}
    </div>
  );
}
