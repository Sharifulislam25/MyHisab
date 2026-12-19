import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { Input } from './ui/input';

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmText?: string;
  destructive?: boolean;
  /** Require typing this word to enable the confirm button. */
  typeToConfirm?: string;
}

interface FeedbackCtx {
  toast: (message: string, tone?: 'success' | 'error') => void;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
}

const Ctx = createContext<FeedbackCtx | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toastState, setToast] = useState<{ id: number; message: string; tone: 'success' | 'error' } | null>(null);
  const timer = useRef<number>(0);
  const [confirmState, setConfirm] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState('');

  const toast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => {
    setTyped('');
    setConfirm({ ...o, resolve });
  }), []);

  const close = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirm(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  const blocked = !!confirmState?.typeToConfirm && typed.trim() !== confirmState.typeToConfirm;

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastState && (
        <div key={toastState.id} className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-[60] flex justify-center px-4 animate-fade-in">
          <div className="flex items-center gap-2 rounded-full bg-elevated px-4 py-2.5 text-sm font-medium shadow-xl ring-1 ring-white/10">
            {toastState.tone === 'success' ? <CheckCircle2 className="size-4 text-primary" /> : <AlertCircle className="size-4 text-expense" />}
            {toastState.message}
          </div>
        </div>
      )}
      <Sheet open={!!confirmState} onOpenChange={(o) => !o && close(false)}>
        {confirmState && (
          <SheetContent side="center" title={confirmState.title}>
            {confirmState.message && <div className="text-[15px] leading-relaxed text-white/75">{confirmState.message}</div>}
            {confirmState.typeToConfirm && (
              <div className="mt-4">
                <p className="mb-2 text-sm text-muted">Type <b className="text-white">{confirmState.typeToConfirm}</b> to confirm.</p>
                <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" autoCorrect="off" />
              </div>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
              <Button variant={confirmState.destructive ? 'destructive' : 'default'} disabled={blocked} onClick={() => close(true)}>
                {confirmState.confirmText ?? 'Confirm'}
              </Button>
            </div>
          </SheetContent>
        )}
      </Sheet>
    </Ctx.Provider>
  );
}

export function useFeedback() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useFeedback must be used inside FeedbackProvider');
  return c;
}
