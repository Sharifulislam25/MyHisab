import { useEffect, useState } from 'react';
import type { Wallet } from '@/types';
import { walletRepository } from '@/repositories/walletRepository';
import { parseTakaToPaisa, paisaToInput } from '@/utils/money';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { FieldError, Input, Label } from './ui/input';
import { useFeedback } from './Feedback';

export function WalletEditSheet({ wallet, onClose }: { wallet: Wallet | null; onClose: () => void }) {
  const [name, setName] = useState('');
  const [opening, setOpening] = useState('');
  const [neg, setNeg] = useState(false);
  const [err, setErr] = useState('');
  const { toast } = useFeedback();

  useEffect(() => {
    if (wallet) {
      setName(wallet.name);
      setOpening(paisaToInput(Math.abs(wallet.openingBalance)));
      setNeg(wallet.openingBalance < 0);
      setErr('');
    }
  }, [wallet]);

  const save = async () => {
    if (!wallet) return;
    const p = opening.trim() === '' ? 0 : parseTakaToPaisa(opening);
    if (p == null) return setErr('Enter a valid amount');
    try {
      await walletRepository.update(wallet.id, { name: name.trim(), openingBalance: neg ? -p : p });
      toast('Wallet updated');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Sheet open={!!wallet} onOpenChange={(o) => !o && onClose()}>
      {wallet && (
        <SheetContent title={`Edit ${wallet.name}`}>
          <div className="space-y-4 pb-2">
            <div><Label htmlFor="w-name">Name</Label><Input id="w-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} /></div>
            <div>
              <Label htmlFor="w-open">Opening balance (৳)</Label>
              <div className="flex gap-2">
                <Input id="w-open" value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d.,]/g, ''))} inputMode="decimal" placeholder="0" />
                <Button variant={neg ? 'destructive' : 'secondary'} onClick={() => setNeg((v) => !v)} className="w-24">{neg ? 'Overdrawn' : 'Positive'}</Button>
              </div>
              <FieldError>{err}</FieldError>
            </div>
            <Button className="w-full" onClick={save}>Save</Button>
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
