import { useEffect, useState } from 'react';
import { useProfile } from '@/hooks/useData';
import { profileRepository } from '@/repositories/profileRepository';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { FieldError, Input, Label } from './ui/input';
import { PhotoField } from './PhotoField';
import { useFeedback } from './Feedback';

export function ProfileEditSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profile = useProfile();
  const [f, setF] = useState({ name: '', email: '', avatar: '' });
  const [err, setErr] = useState('');
  const { toast } = useFeedback();
  useEffect(() => {
    if (open) { setF({ name: profile?.name ?? '', email: profile?.email ?? '', avatar: profile?.avatar ?? '' }); setErr(''); }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    try {
      await profileRepository.save(f);
      toast('Profile saved');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      {open && (
        <SheetContent title={profile ? 'Edit profile' : 'Create your profile'} description="Stored only on this device. This is not an online account.">
          <div className="space-y-4 pb-2">
            <PhotoField name={f.name} value={f.avatar} onChange={(avatar) => setF({ ...f, avatar })} />
            <div>
              <Label htmlFor="p-name">Full name</Label>
              <Input id="p-name" value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setErr(''); }} autoCapitalize="words" maxLength={60} />
            </div>
            <div>
              <Label htmlFor="p-email">Email (optional)</Label>
              <Input id="p-email" type="email" inputMode="email" autoCapitalize="none" value={f.email} onChange={(e) => { setF({ ...f, email: e.target.value }); setErr(''); }} />
            </div>
            <FieldError>{err}</FieldError>
            <Button className="w-full" onClick={save}>Save</Button>
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
