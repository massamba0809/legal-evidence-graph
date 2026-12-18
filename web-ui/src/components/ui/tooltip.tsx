import { useId, useState, type ReactElement, type ReactNode } from 'react'
import { cloneElement, isValidElement } from 'react'
import { cn } from '@/lib/utils'

/** Compatibilité : plus de fournisseur nécessaire (infobulle légère, sans bibliothèque de positionnement). */
export function TooltipProvider({ children }: { children: ReactNode; delayDuration?: number }) {
  return <>{children}</>
}

/**
 * Infobulle légère : au survol et au focus clavier, fermée par Échap ; reliée à son déclencheur
 * par aria-describedby. Positionnée au-dessus (ou au-dessous) du déclencheur.
 */
export function Tooltip({ content, children, side = 'bottom' }: { content: ReactNode; children: ReactElement; side?: 'top' | 'bottom' }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const trigger = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, { 'aria-describedby': open ? id : undefined })
    : children
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      {trigger}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute right-0 z-[60] w-max max-w-[18rem] rounded-lg bg-ink px-3 py-2 text-left text-sm leading-snug text-bg shadow-md',
            side === 'bottom' ? 'top-[calc(100%+6px)]' : 'bottom-[calc(100%+6px)]',
          )}
        >
          {content}
        </span>
      )}
    </span>
  )
}
