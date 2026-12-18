import * as AD from '@radix-ui/react-alert-dialog'
import type { ReactNode } from 'react'
import { fr } from '@/i18n/fr'
import { buttonVariants } from './button'

/** Confirmation d'une action destructrice (suppression, effacement de l'historique). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  onConfirm: () => void
}) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="dlg-overlay fixed inset-0 z-50 bg-[#0b1322]/45" />
        <AD.Content className="dlg-content fixed left-1/2 top-1/2 z-50 grid w-[calc(100vw-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-surface p-6 shadow-lg">
          <AD.Title className="text-lg font-semibold text-ink">{title}</AD.Title>
          <AD.Description className="text-[0.95rem] text-ink-2">{description}</AD.Description>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AD.Cancel className={buttonVariants({ variant: 'outline' })}>{fr.history.cancel}</AD.Cancel>
            <AD.Action className={buttonVariants({ variant: 'danger' })} onClick={onConfirm}>
              {confirmLabel}
            </AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}
