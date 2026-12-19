import { useEffect, useState } from 'react';
import { Copy, MessageCircle, MessageSquareText, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProfile, useSettings } from '@/hooks/useData';
import { renderTemplate, smsLink, whatsappLink } from '@/lib/reminders';
import { Sheet, SheetContent } from './ui/sheet';
import { Button } from './ui/button';
import { Label, Textarea } from './ui/input';
import { useFeedback } from './Feedback';

export interface AskTarget {
  name: string;
  phone: string;
  amount: number;
  due: string | null;
  /** 'receive' = they owe you (ask for money); 'pay' = you owe them. */
  kind: 'receive' | 'pay';
}

/** Customizable message to a person, sent through SMS, WhatsApp, the share sheet or the clipboard. */
export function AskMessageSheet({ target, onClose }: { target: AskTarget | null; onClose: () => void }) {
  const settings = useSettings();
  const profile = useProfile();
  const { toast } = useFeedback();
  const [text, setText] = useState('');

  useEffect(() => {
    if (target) setText(renderTemplate(target.kind === 'receive' ? settings.askTemplate : settings.oweTemplate, { name: target.name, amount: target.amount, due: target.due, me: profile?.name.split(' ')[0] ?? '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast('Copied'); }
    } catch { /* cancelled */ }
  };

  return (
    <Sheet open={!!target} onOpenChange={(o) => !o && onClose()}>
      {target && (
        <SheetContent title={target.kind === 'receive' ? `Ask ${target.name} for money` : `Message ${target.name}`}>
          <div className="space-y-3 pb-2">
            <div>
              <Label htmlFor="ask-text">Message (you can edit it)</Label>
              <Textarea id="ask-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-[130px]" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a href={smsLink(target.phone, text)} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground"><MessageSquareText className="size-[18px]" /> SMS</a>
              <a href={whatsappLink(target.phone, text)} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-[15px] font-semibold text-[#06260F]"><MessageCircle className="size-[18px]" /> WhatsApp</a>
              <Button variant="secondary" onClick={share}><Share2 /> Share</Button>
              <Button variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Could not copy', 'error'); } }}><Copy /> Copy</Button>
            </div>
            {!target.phone && <p className="text-[12px] text-muted">No phone number saved for {target.name}. Add one on their page so SMS and WhatsApp open the right chat.</p>}
            <Link to="/settings#reminders" onClick={onClose} className="block text-center text-[13px] font-medium text-primary">Change the default message</Link>
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
