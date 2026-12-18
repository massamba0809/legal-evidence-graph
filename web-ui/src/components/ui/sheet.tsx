import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'
import { DialogOverlay } from './dialog'

/** Tiroir latéral (historique, preuves) : Radix Dialog positionné sur un bord. */
export const Sheet = DialogPrimitive.Root
export const SheetTitle = DialogPrimitive.Title
export const SheetDescription = DialogPrimitive.Description

export const SheetContent = forwardRef<
  ElementRef<typeof DialogPrimitive.Content>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { side?: 'left' | 'right' | 'bottom' }
>(({ side = 'right', className, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'sheet-content fixed z-50 flex flex-col bg-surface shadow-lg outline-none',
        side === 'left' && 'sheet-left inset-y-0 left-0 w-[min(22rem,88vw)] border-r border-border',
        side === 'right' && 'sheet-right inset-y-0 right-0 w-[min(30rem,94vw)] border-l border-border',
        side === 'bottom' && 'sheet-bottom inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl border-t border-border',
        className,
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-bg-subtle hover:text-ink">
        <X className="size-5" aria-hidden />
        <span className="sr-only">{fr.nav.close}</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
))
SheetContent.displayName = 'SheetContent'
