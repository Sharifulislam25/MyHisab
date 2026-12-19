import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

interface SheetContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  title: string;
  description?: string;
  side?: 'bottom' | 'center';
  hideTitle?: boolean;
}

/** iOS-style bottom sheet (or centred dialog) built on Radix Dialog, as in shadcn/ui. */
export const SheetContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, SheetContentProps>(
  ({ className, children, title, description, side = 'bottom', hideTitle, ...props }, ref) => (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-fade-in" />
      <DialogPrimitive.Content
        ref={ref}
        aria-describedby={description ? undefined : undefined}
        className={cn(
          'fixed z-50 flex max-h-[88dvh] flex-col bg-card text-white shadow-2xl outline-none',
          side === 'bottom'
            ? 'inset-x-0 bottom-0 mx-auto w-full max-w-lg rounded-t-3xl pb-[max(env(safe-area-inset-bottom),16px)] data-[state=open]:animate-sheet-up'
            : 'left-1/2 top-1/2 w-[calc(100%-32px)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-3xl pb-4 data-[state=open]:animate-fade-in',
          className,
        )}
        {...props}
      >
        {side === 'bottom' && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-white/20" />}
        <div className={cn('flex shrink-0 items-start justify-between gap-3 px-5 pt-4', hideTitle && 'sr-only')}>
          <div>
            <DialogPrimitive.Title className="text-[17px] font-semibold">{title}</DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-1 text-sm text-muted">{description}</DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close className="-mr-1 rounded-full bg-white/10 p-1.5 text-white/70" aria-label="Close">
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ),
);
SheetContent.displayName = 'SheetContent';
