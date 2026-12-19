import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, Lock } from 'lucide-react';
import { db } from '@/database/db';
import type { Transaction, TxType } from '@/types';
import { TX_TYPES } from '@/types';
import { useCategories, useContacts, useDebts, useSettings, useWalletBalances } from '@/hooks/useData';
import { TX_TYPE_META, TX_TYPE_ORDER, isDebtOpenType, isRepaymentType } from '@/lib/txTypes';
import { createTransaction, updateTransaction } from '@/services/transactionService';
import { ValidationError } from '@/services/validation';
import { parseTakaToPaisa, paisaToInput, formatTaka } from '@/utils/money';
import { todayISO } from '@/utils/date';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label, NativeSelect, Textarea } from '@/components/ui/input';
import { CategoryPicker, WalletPicker } from '@/components/Pickers';
import { useFeedback } from '@/components/Feedback';
import { cn } from '@/lib/utils';

interface FormState {
  type: TxType;
  amount: string;
  categoryId: string | null;
  walletId: string;
  toWalletId: string | null;
  date: string;
  personName: string;
  description: string;
  notes: string;
  dueDate: string;
  debtId: string | null;
}

export default function AddTransactionPage() {
  const { id } = useParams();
  const editing = !!id;
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { toast } = useFeedback();
  const settings = useSettings();
  const wb = useWalletBalances();
  const categories = useCategories();
  const contacts = useContacts();
  const debts = useDebts();

  const initialType = (TX_TYPES as readonly string[]).includes(params.get('type') ?? '') ? (params.get('type') as TxType) : 'expense';
  const [f, setF] = useState<FormState>({
    type: initialType,
    amount: '',
    categoryId: null,
    walletId: params.get('wallet') ?? '',
    toWalletId: null,
    date: todayISO(),
    personName: params.get('person') ?? '',
    description: '',
    notes: '',
    dueDate: '',
    debtId: params.get('debtId'),
  });
  const [original, setOriginal] = useState<Transaction | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  // Load record when editing
  useEffect(() => {
    if (!id) return;
    (async () => {
      const tx = await db.transactions.get(id);
      if (!tx) return;
      const debt = tx.debtId && isDebtOpenType(tx.type) ? await db.debts.get(tx.debtId) : undefined;
      setOriginal(tx);
      setF({
        type: tx.type, amount: paisaToInput(tx.amount), categoryId: tx.categoryId, walletId: tx.walletId, toWalletId: tx.toWalletId, date: tx.date,
        personName: tx.personName, description: tx.description, notes: tx.notes, dueDate: debt?.dueDate ?? '', debtId: tx.debtId,
      });
      if (tx.notes || tx.description) setShowMore(true);
    })();
  }, [id]);

  // Default wallet
  useEffect(() => {
    if (!f.walletId && wb?.wallets.length) {
      const def = wb.wallets.find((w) => w.id === settings.defaultWalletId) ?? wb.wallets[0];
      setF((s) => ({ ...s, walletId: def.id }));
    }
  }, [wb?.wallets, settings.defaultWalletId, f.walletId]);

  // Auto-pick a sensible category when the type changes
  const meta = TX_TYPE_META[f.type];
  useEffect(() => {
    if (!categories || editing && original?.type === f.type) return;
    const kind = meta.categoryKind;
    if (!kind) return setF((s) => ({ ...s, categoryId: null }));
    setF((s) => {
      const cur = categories.find((c) => c.id === s.categoryId);
      if (cur && cur.kind === kind && cur.isActive && (f.type !== 'transportation' || cur.name === 'Transportation')) return s;
      const def = categories.find((c) => c.kind === kind && c.isActive && c.name === meta.defaultCategory) ?? categories.find((c) => c.kind === kind && c.isActive);
      return { ...s, categoryId: def?.id ?? null };
    });
  }, [f.type, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  // Transfers need a different destination
  useEffect(() => {
    if (f.type === 'transfer' && wb && (!f.toWalletId || f.toWalletId === f.walletId)) {
      setF((s) => ({ ...s, toWalletId: wb.wallets.find((w) => w.id !== s.walletId)?.id ?? null }));
    }
  }, [f.type, f.walletId, f.toWalletId, wb]);

  const openDebts = useMemo(() => {
    if (!debts || !isRepaymentType(f.type)) return [];
    const dir = f.type === 'repayment_received' ? 'lent' : 'borrowed';
    return debts.filter((d) => d.direction === dir && (d.outstanding > 0 || d.id === original?.debtId));
  }, [debts, f.type, original?.debtId]);
  const selectedDebt = openDebts.find((d) => d.id === f.debtId);
  const maxRepay = selectedDebt ? selectedDebt.outstanding + (original && original.debtId === selectedDebt.id ? original.amount : 0) : 0;

  const lockedType = editing && original && (isDebtOpenType(original.type) || isRepaymentType(original.type));

  const submit = async () => {
    const amount = parseTakaToPaisa(f.amount);
    if (amount == null || amount <= 0) {
      setErrors({ amount: 'Enter a valid amount' });
      amountRef.current?.focus();
      return;
    }
    setSaving(true);
    const input = {
      type: f.type, amount, categoryId: f.categoryId, walletId: f.walletId, toWalletId: f.type === 'transfer' ? f.toWalletId : null, date: f.date,
      personName: selectedDebt ? selectedDebt.personName : f.personName, description: f.description, notes: f.notes,
      dueDate: isDebtOpenType(f.type) && f.dueDate ? f.dueDate : null, debtId: isRepaymentType(f.type) ? f.debtId : null,
    };
    try {
      if (editing) await updateTransaction(id!, input);
      else await createTransaction(input);
      toast(editing ? 'Saved' : `${meta.short} added`);
      if (window.history.length > 1) nav(-1);
      else nav('/');
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.fields);
      else toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const amountTone = meta.walletSign > 0 ? 'text-income' : meta.walletSign < 0 ? 'text-expense' : 'text-fg';
  const wallets = wb?.wallets ?? [];

  return (
    <div className="flex min-h-[calc(100dvh-env(safe-area-inset-bottom)-16px)] flex-col pt-[calc(env(safe-area-inset-top)+8px)]">
      <div className="flex h-11 items-center">
        <button onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))} className="-ml-2 rounded-full p-1.5 text-primary" aria-label="Back">
          <ChevronLeft className="size-7" />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-semibold">{editing ? 'Edit transaction' : 'Add transaction'}</h1>
        <span className="w-9" />
      </div>

      {/* Type selector: Expense / Income segmented + other types as chips */}
      <div className="mt-2">
        {lockedType ? (
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-card py-2.5 text-[14px] font-semibold">
            <Lock className="size-3.5 text-muted" /> {meta.label}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-card p-1">
              {(['expense', 'income'] as TxType[]).map((t) => (
                <button key={t} onClick={() => set('type', t)} className={cn('h-10 rounded-xl text-[15px] font-semibold transition', f.type === t ? 'bg-primary text-primary-foreground' : 'text-muted')}>
                  {TX_TYPE_META[t].label}
                </button>
              ))}
            </div>
            <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
              {TX_TYPE_ORDER.filter((t) => t !== 'expense' && t !== 'income').map((t) => (
                <button key={t} onClick={() => set('type', t)} className={cn('h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium', f.type === t ? 'bg-primary/15 text-primary ring-1 ring-primary/50' : 'bg-card text-muted')}>
                  {TX_TYPE_META[t].label}
                </button>
              ))}
            </div>
          </>
        )}
        <FieldError>{errors.type}</FieldError>
      </div>

      {/* Amount */}
      <div className="mt-5 rounded-3xl bg-card px-5 py-5 text-center">
        <p className="text-[13px] text-muted">Amount</p>
        <div className="mt-1 flex items-center justify-center">
          <span className={cn('mr-1 text-[34px] font-bold', amountTone)}>৳</span>
          <input
            ref={amountRef}
            value={f.amount}
            onChange={(e) => set('amount', e.target.value.replace(/[^\d.,]/g, ''))}
            inputMode="decimal"
            enterKeyHint="done"
            autoFocus={!editing}
            placeholder="0"
            aria-label="Amount"
            className={cn('min-w-[1ch] max-w-[260px] bg-transparent text-left text-[44px] font-bold leading-none tabular-nums outline-none placeholder:text-muted/50', amountTone)}
            style={{ fontSize: 44, width: `${Math.max(1, f.amount.length) + 0.4}ch` }}
          />
        </div>
        <FieldError>{errors.amount}</FieldError>
        {selectedDebt && maxRepay > 0 && (
          <button onClick={() => set('amount', paisaToInput(maxRepay))} className="mt-2 rounded-full bg-primary/15 px-3 py-1 text-[12px] font-semibold text-primary">
            Full: {formatTaka(maxRepay)}
          </button>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {/* Repayment: choose debt */}
        {isRepaymentType(f.type) && (
          <div>
            <Label>{f.type === 'repayment_received' ? 'Who is paying you back?' : 'Who are you paying back?'}</Label>
            <NativeSelect value={f.debtId ?? ''} onChange={(e) => set('debtId', e.target.value || null)} disabled={!!lockedType}>
              <option value="">Choose a debt…</option>
              {openDebts.map((d) => (
                <option key={d.id} value={d.id}>{d.personName} — {formatTaka(d.outstanding)} left of {formatTaka(d.amount)}</option>
              ))}
            </NativeSelect>
            {openDebts.length === 0 && <p className="mt-1.5 text-[13px] text-muted">No open {f.type === 'repayment_received' ? 'money lent' : 'borrowings'} yet.</p>}
            <FieldError>{errors.debtId}</FieldError>
          </div>
        )}

        {/* Person for lent / borrowed */}
        {isDebtOpenType(f.type) && (
          <div>
            <Label htmlFor="person">{f.type === 'lent' ? 'Lent to' : 'Borrowed from'}</Label>
            <Input id="person" list="contacts" value={f.personName} onChange={(e) => set('personName', e.target.value)} placeholder="Person’s name" autoComplete="off" autoCapitalize="words" />
            <FieldError>{errors.personName}</FieldError>
          </div>
        )}

        {meta.categoryKind && (
          <div>
            <Label>Category</Label>
            <CategoryPicker
              kind={meta.categoryKind}
              value={f.categoryId}
              onChange={(c) => set('categoryId', c.id)}
              fallback={original ? { name: original.categoryName, icon: original.categoryIcon, color: original.categoryColor } : undefined}
            />
            <FieldError>{errors.categoryId}</FieldError>
          </div>
        )}

        <div>
          <Label>{f.type === 'transfer' ? 'From wallet' : 'Wallet'}</Label>
          <WalletPicker wallets={wallets} value={f.walletId} onChange={(v) => set('walletId', v)} balances={wb?.balances} />
          <FieldError>{errors.walletId}</FieldError>
        </div>

        {f.type === 'transfer' && (
          <div>
            <Label>To wallet</Label>
            <WalletPicker wallets={wallets} value={f.toWalletId ?? ''} onChange={(v) => set('toWalletId', v)} balances={wb?.balances} exclude={f.walletId} />
            <FieldError>{errors.toWalletId}</FieldError>
          </div>
        )}

        <div className={cn('grid gap-3', isDebtOpenType(f.type) ? 'grid-cols-2' : 'grid-cols-1')}>
          <div>
            <Label htmlFor="date">Date</Label>
            <div className="relative">
              <Input id="date" type="date" value={f.date} max="2100-12-31" onChange={(e) => set('date', e.target.value || todayISO())} className="pr-10" />
              <CalendarDays className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            </div>
            <FieldError>{errors.date}</FieldError>
          </div>
          {isDebtOpenType(f.type) && (
            <div>
              <Label htmlFor="due">Due date (optional)</Label>
              <Input id="due" type="date" value={f.dueDate} min={f.date} onChange={(e) => set('dueDate', e.target.value)} />
              <FieldError>{errors.dueDate}</FieldError>
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="desc">Description</Label>
          <Input id="desc" value={f.description} onChange={(e) => set('description', e.target.value)} placeholder={f.type === 'expense' ? 'e.g. Lunch with friends' : 'Optional'} maxLength={200} />
        </div>

        {showMore || f.notes ? (
          <>
            {!isDebtOpenType(f.type) && !isRepaymentType(f.type) && f.type !== 'transfer' && (
              <div>
                <Label htmlFor="person2">Person (optional)</Label>
                <Input id="person2" list="contacts" value={f.personName} onChange={(e) => set('personName', e.target.value)} placeholder="Who was it with / from?" autoComplete="off" autoCapitalize="words" />
              </div>
            )}
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. Electricity bill for December" maxLength={2000} />
            </div>
          </>
        ) : (
          <button onClick={() => setShowMore(true)} className="text-[14px] font-medium text-primary">+ Add notes{f.type === 'expense' || f.type === 'income' ? ' or person' : ''}</button>
        )}
      </div>

      <datalist id="contacts">
        {contacts?.map((c) => <option key={c.id} value={c.name} />)}
      </datalist>

      <div className="mt-auto pt-6">
        <div className="grid grid-cols-[1fr_2fr] gap-3">
          <Button variant="secondary" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : `Add ${meta.short.toLowerCase()}`}</Button>
        </div>
      </div>
    </div>
  );
}
