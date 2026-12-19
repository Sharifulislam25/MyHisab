import { useEffect, useState } from 'react';
import type { Contact } from '@/types';
import { contactAdmin } from '@/repositories/contactRepository';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { FieldError, Input, Label, Textarea } from './ui/input';
import { PhotoField } from './PhotoField';
import { useFeedback } from './Feedback';

/** Create (contact = null, open = true) or edit a person. */
export function ContactEditSheet({ open, contact, onClose, onSaved }: { open: boolean; contact: Contact | null; onClose: () => void; onSaved?: (c: { id?: string; name: string }) => void }) {
  const [f, setF] = useState({ name: '', phone: '', description: '', notes: '', avatar: '' });
  const [err, setErr] = useState('');
  const { toast } = useFeedback();
  useEffect(() => {
    if (open) {
      setF({ name: contact?.name ?? '', phone: contact?.phone ?? '', description: contact?.description ?? '', notes: contact?.notes ?? '', avatar: contact?.avatar ?? '' });
      setErr('');
    }
  }, [open, contact]);

  const save = async () => {
    try {
      if (contact) {
        await contactAdmin.update(contact.id, f);
        toast('Saved');
        onSaved?.({ id: contact.id, name: f.name });
      } else {
        const c = await contactAdmin.create(f);
        toast('Person added');
        onSaved?.({ id: c.id, name: c.name });
      }
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      {open && (
        <SheetContent title={contact ? 'Edit person' : 'New person'}>
          <div className="space-y-4 pb-2">
            <PhotoField name={f.name} value={f.avatar} onChange={(avatar) => setF({ ...f, avatar })} />
            <div>
              <Label htmlFor="c-name">Full name</Label>
              <Input id="c-name" value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setErr(''); }} autoCapitalize="words" autoComplete="off" maxLength={80} />
              <FieldError>{err}</FieldError>
            </div>
            <div>
              <Label htmlFor="c-phone">Phone (optional)</Label>
              <Input id="c-phone" type="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="01XXXXXXXXX" maxLength={30} />
            </div>
            <div>
              <Label htmlFor="c-desc">Description (optional)</Label>
              <Input id="c-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Cousin, office colleague" maxLength={120} />
            </div>
            <div>
              <Label htmlFor="c-notes">Notes (optional)</Label>
              <Textarea id="c-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} />
            </div>
            <Button className="w-full" onClick={save}>{contact ? 'Save' : 'Add person'}</Button>
            {contact && contact.name !== f.name.trim() && f.name.trim() && <p className="text-[12px] text-muted">Renaming also updates this person’s name on past records.</p>}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
