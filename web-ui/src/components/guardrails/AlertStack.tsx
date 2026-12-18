import * as Collapsible from '@radix-ui/react-collapsible'
import { ChevronDown, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { fr } from '@/i18n/fr'
import type { UiAlert } from '@/lib/alerts'
import { GuardrailAlert } from './GuardrailAlert'

/**
 * Pile d'alertes d'une réponse : les critiques sont toujours visibles ; les points d'attention
 * sont repliables, avec un badge de rappel ; les informations restent discrètes.
 */
export function AlertStack({ alerts, defaultOpen = true, showInfo = true }: { alerts: UiAlert[]; defaultOpen?: boolean; showInfo?: boolean }) {
  const critical = alerts.filter((a) => a.level === 'critical')
  const warnings = alerts.filter((a) => a.level === 'warning')
  const infos = alerts.filter((a) => a.level === 'info')
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="space-y-2.5">
      {critical.map((a) => (
        <GuardrailAlert key={a.id} level="critical" title={a.title} details={a.details}>
          {a.body}
        </GuardrailAlert>
      ))}
      {warnings.length > 0 && (
        <Collapsible.Root open={open} onOpenChange={setOpen}>
          <Collapsible.Trigger className="group flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-warn-border bg-warn-bg px-4 text-left text-[0.95rem] font-semibold text-warn hover:brightness-[0.98]">
            <TriangleAlert className="size-5" aria-hidden />
            <span className="flex-1">{fr.alerts.collapsedBadge(warnings.length)}</span>
            <span className="rounded-full bg-warn px-2 py-0.5 text-xs font-bold text-white dark:text-[#2b1a02]" aria-hidden>
              {warnings.length}
            </span>
            <span className="sr-only">{open ? fr.alerts.collapse : fr.alerts.expand}</span>
            <ChevronDown className="size-5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
          </Collapsible.Trigger>
          <Collapsible.Content data-collapsible-content className="mt-2 space-y-2">
            {warnings.map((a) => (
              <GuardrailAlert key={a.id} level="warning" title={a.title} details={a.details}>
                {a.body}
              </GuardrailAlert>
            ))}
          </Collapsible.Content>
        </Collapsible.Root>
      )}
      {showInfo &&
        infos.map((a) => (
          <GuardrailAlert key={a.id} level="info" title={a.title}>
            {a.body}
          </GuardrailAlert>
        ))}
    </div>
  )
}
