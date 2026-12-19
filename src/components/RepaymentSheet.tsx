import { useEffect, useState } from 'react';
import type { DebtWithStats } from '@/types';
import { useSettings, useWalletBalances } from '@/hooks/useData';
import { addRepayment } from '@/services/transactionService';
import { ValidationError } from '@/services/validation';
import { parseTakaToPaisa, paisaToInput, formatTaka } from '@/utils/money';
import { todayISO } from '@/utils/date';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { FieldError, Input, Label, Textarea } from './ui/input';
import { WalletPicker } from './Pickers';
import { useFeedback } from './Feedback';

export function RepaymentSheet({ debt, open, onOpenChange }: { debt: DebtWithStats; open: boolean; onOpenChange: (o: boolean) => void }) {
  const wb = useWalletBalances();
  const settings = useSettings();
  const { toast } = useFeedback();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [walletId, setWalletId] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setAmount(''); setDate(todayISO()); setNotes(''); setErrors({});
      setWalletId(debt.walletId || settings.defaultWalletId);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const received = debt.direction === 'lent';
  const save = async () => {
    const p = parseTakaToPaisa(amount);
    if (!p) return setErrors({ amount: 'Enter a valid amount' });
    try {
      await addRepayment(debt.id, { amount: p, date, walletId, notes });
      toast(p >= debt.outstanding ? 'Fully repaid 🎉' : 'Repayment recorded');
      onOpenChange(false);
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.fields);
      else setErrors({ amount: (e as Error).message });
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={received ? `Repayment from ${debt.personName}` : `Repay ${debt.personName}`} description={`Outstanding ${formatTaka(debt.outstanding)}`}>
        <div className="space-y-4 pb-2">
          <div>
            <Label htmlFor="rp-amount">Amount</Label>
            <div className="flex gap-2">
              <Input id="rp-amount" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d.,]/g, '')); setErrors({}); }} inputMode="decimal" placeholder="0" className="text-lg font-semibold" />
              <Button variant="secondary" onClick={() => setAmount(paisaToInput(debt.outstanding))}>Full</Button>
            </div>
            <FieldError>{errors.amount}</FieldError>
          </div>
          <div>
            <Label>{received ? 'Received into' : 'Paid from'}</Label>
            <WalletPicker wallets={wb?.wallets ?? []} value={walletId} onChange={setWalletId} balances={wb?.balances} />
          </div>
          <div>
            <Label htmlFor="rp-date">Date</Label>
            <Input id="rp-date" type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
          </div>
          <div>
            <Label htmlFor="rp-notes">Notes</Label>
            <Textarea id="rp-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={received ? 'e.g. Partial repayment received' : 'e.g. Paid via bKash'} />
          </div>
          <Button className="w-full" onClick={save}>Save repayment</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
