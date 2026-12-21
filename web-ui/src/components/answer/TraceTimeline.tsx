import * as Collapsible from '@radix-ui/react-collapsible'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { fr } from '@/i18n/fr'
import { redactTechnicalNames } from '@/lib/presentation'
import { cn, stripEmoji } from '@/lib/utils'
import type { TraceStep } from '@/types/api'

const DOT = { ok: 'bg-primary', warning: 'bg-warn', error: 'bg-crit' } as const
const STATE = { ok: fr.progress.done, warning: fr.progress.warning, error: fr.progress.error } as const

/** « Comment cette réponse a été construite » : frise des étapes de la trace (ouverte en mode expert). */
export function TraceTimeline({ trace, expert, redact = [] }: { trace: TraceStep[]; expert: boolean; redact?: (string | null | undefined)[] }) {
  const [open, setOpen] = useState(expert)
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen}>
      <Collapsible.Trigger className="group inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-[0.95rem] font-semibold text-primary hover:underline">
        <ChevronDown className="size-5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        {open ? fr.answer.hideTrace : fr.answer.showTrace}
      </Collapsible.Trigger>
      <Collapsible.Content data-collapsible-content>
        <p className="mb-3 text-sm text-muted">{fr.answer.traceIntro}</p>
        <ol className="relative space-y-4 border-l-2 border-border pl-5">
          {trace.map((step, i) => (
            <li key={`${step.step}-${i}`} className="relative">
              <span aria-hidden className={cn('absolute -left-[1.68rem] top-1.5 size-3 rounded-full ring-4 ring-surface', DOT[step.status])} />
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold text-ink">{redactTechnicalNames(step.step, redact)}</span>
                <span className="text-sm tabular-nums text-muted">
                  {STATE[step.status]} · {fr.progress.ms(step.ms)}
                </span>
              </p>
              {expert && <p className="mt-0.5 text-sm text-ink-2">{redactTechnicalNames(stripEmoji(step.detail), redact)}</p>}
            </li>
          ))}
        </ol>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
