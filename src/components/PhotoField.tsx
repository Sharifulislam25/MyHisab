import { useRef } from 'react';
import { Camera } from 'lucide-react';
import { fileToAvatar } from '@/utils/image';
import { Avatar } from './DebtBits';
import { useFeedback } from './Feedback';

export function PhotoField({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const { toast } = useFeedback();
  return (
    <div className="flex flex-col items-center">
      <button type="button" onClick={() => ref.current?.click()} className="relative" aria-label="Choose photo">
        <Avatar name={name || '?'} src={value} size={84} />
        <span className="absolute bottom-0 right-0 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card"><Camera className="size-3.5" /></span>
      </button>
      {value && <button type="button" onClick={() => onChange('')} className="mt-2 text-[13px] text-muted">Remove photo</button>}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try { onChange(await fileToAvatar(f)); } catch (err) { toast((err as Error).message, 'error'); }
      }} />
    </div>
  );
}
