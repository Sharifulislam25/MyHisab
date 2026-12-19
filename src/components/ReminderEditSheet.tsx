import { useEffect, useState } from 'react';
import type { Reminder, ReminderRepeat } from '@/types';
import { reminderRepository } from '@/repositories/reminderRepository';
import { parseTakaToPaisa, paisaToInput } from '@/utils/money';
import { todayISO } from '@/utils/date';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { FieldError, Input, Label, NativeSelect, Textarea } from './ui/input';
import { useFeedback } from './Feedback';

export function ReminderEditSheet({ open, reminder, onClose }: { open: boolean; reminder: Reminder | null; onClose: () => void }) {
  const [f, setF] = useState({ title: '', date: todayISO(), amount: '', notes: '', repeat: 'none' as ReminderRepeat });
  const [err, setErr] = useState('');
  const { toast, confirm } = useFeedback();
  useEffect(() => {
    if (open) {
      setF(reminder ? { title: reminder.title, date: reminder.date, amount: reminder.amount ? paisaToInput(reminder.amount) : '', notes: reminder.notes, repeat: reminder.repeat } : { title: '', date: todayISO(), amount: '', notes: '', repeat: 'none' });
      setErr('');
    }
  }, [open, reminder]);

  const save = async () => {
    const amount = f.amount.trim() ? parseTakaToPaisa(f.amount) : null;
    if (f.amount.trim() && !amount) return setErr('Enter a valid amount or leave it empty');
    try {
      const input = { title: f.title, date: f.date, amount, notes: f.notes, repeat: f.repeat, contactId: reminder?.contactId ?? null };
      if (reminder) await reminderRepository.update(reminder.id, input);
      else await reminderRepository.create(input);
      toast('Reminder saved');
      onClose();
    } catch (e) { setErr((e as Error).message); }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      {open && (
        <SheetContent title={reminder ? 'Edit reminder' : 'New reminder'}>
          <div className="space-y-4 pb-2">
            <div><Label htmlFor="r-title">What is it?</Label><Input id="r-title" value={f.title} onChange={(e) => { setF({ ...f, title: e.target.value }); setErr(''); }} placeholder="e.g. Electricity bill, Rent, Internet" maxLength={100} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="r-date">Date</Label><Input id="r-date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value || todayISO() })} /></div>
              <div><Label htmlFor="r-amt">Amount (optional)</Label><Input id="r-amt" value={f.amount} inputMode="decimal" placeholder="৳" onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.,]/g, '') })} /></div>
            </div>
            <div>
              <Label>Repeat</Label>
              <NativeSelect value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value as ReminderRepeat })}>
                <option value="none">Does not repeat</option>
                <option value="monthly">Every month</option>
                <option value="yearly">Every year</option>
              </NativeSelect>
            </div>
            <div><Label htmlFor="r-notes">Notes (optional)</Label><Textarea id="r-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
            <FieldError>{err}</FieldError>
            <Button className="w-full" onClick={save}>{reminder ? 'Save' : 'Add reminder'}</Button>
            {reminder && (
              <Button variant="ghost" className="w-full text-expense" onClick={async () => {
                if (await confirm({ title: 'Delete reminder?', confirmText: 'Delete', destructive: true })) { await reminderRepository.remove(reminder.id); toast('Deleted'); onClose(); }
              }}>Delete reminder</Button>
            )}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
