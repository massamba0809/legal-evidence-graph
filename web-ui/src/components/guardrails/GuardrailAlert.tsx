import { m } from 'framer-motion'
import { Info, OctagonAlert, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useReducedMotion } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import type { AlertLevel } from '@/lib/alerts'
import { cn } from '@/lib/utils'

const STYLES: Record<AlertLevel, { box: string; icon: typeof Info; iconClass: string }> = {
  critical: {
    box: 'border-l-[6px] border-y border-r border-crit border-y-crit-border border-r-crit-border bg-crit-bg text-ink',
    icon: OctagonAlert,
    iconClass: 'text-crit',
  },
  warning: {
    box: 'border-l-4 border-y border-r border-warn border-y-warn-border border-r-warn-border bg-warn-bg text-ink',
    icon: TriangleAlert,
    iconClass: 'text-warn',
  },
  info: {
    box: 'border border-info-border/60 bg-info-bg/70 text-ink-2',
    icon: Info,
    iconClass: 'text-info',
  },
}

export interface GuardrailAlertProps {
  level: AlertLevel
  title: string
  children?: ReactNode
  details?: string[]
  /** Secousse à l'apparition (alerte critique), désactivée en mouvement réduit. */
  shake?: boolean
  className?: string
  id?: string
}

/**
 * Message de garde-fou impossible à rater. Trois niveaux :
 * critique (rouge, non masquable, annoncé immédiatement), attention (ambre), information (bleu, discret).
 */
export function GuardrailAlert({ level, title, children, details, shake = level === 'critical', className, id }: GuardrailAlertProps) {
  const reduced = useReducedMotion()
  const style = STYLES[level]
  const Icon = style.icon
  const critical = level === 'critical'
  return (
    <m.div
      id={id}
      data-alert={level}
      role={critical ? 'alert' : 'note'}
      aria-live={critical ? 'assertive' : undefined}
      aria-label={`${fr.alerts.levels[level]} : ${title}`}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={cn('rounded-xl', level === 'info' ? 'px-3.5 py-2.5' : 'px-4 py-3.5 sm:px-5', style.box, critical && shake && !reduced && 'animate-shake', className)}
    >
      <div className="flex gap-3">
        <Icon className={cn('mt-0.5 shrink-0', level === 'info' ? 'size-4' : 'size-6', style.iconClass)} aria-hidden strokeWidth={critical ? 2.4 : 2} />
        <div className="min-w-0 flex-1">
          {level === 'info' ? (
            <p className="text-sm leading-relaxed">{children ?? title}</p>
          ) : (
            <>
              <p className={cn('font-bold leading-snug', critical ? 'text-[0.95rem] uppercase tracking-[0.04em] text-crit' : 'text-[0.98rem] text-warn')}>
                {title}
              </p>
              {children && <div className="mt-1 text-[0.95rem] leading-relaxed text-ink">{children}</div>}
              {details && details.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-sm text-ink-2">
                  {details.map((d) => (
                    <li key={d} className="flex gap-1.5">
                      <span aria-hidden className="select-none">–</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </m.div>
  )
}
