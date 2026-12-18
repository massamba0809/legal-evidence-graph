import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { Link } from 'wouter'
import { AnswerDossier } from '@/components/answer/AnswerDossier'
import { ActionBar } from '@/components/layout/ActionBar'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui/skeleton'
import { useAsk } from '@/hooks/useAsk'
import { useReducedMotion } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import { deriveAlerts, hasCritical } from '@/lib/alerts'
import { db } from '@/lib/db'
import { useSession } from '@/store/session'
import { useUi } from '@/store/ui'

export default function ConversationPage({ id }: { id: string }) {
  const conversation = useLiveQuery(() => db.conversations.get(id), [id], null)
  const messages = useLiveQuery(() => db.messages.where('conversationId').equals(id).sortBy('createdAt'), [id], [])
  const run = useSession((s) => (s.run?.conversationId === id ? s.run : null))
  const { ask, cancel, running } = useAsk()
  const update = useUi((s) => s.update)
  const focusMessage = useUi((s) => s.focusMessage)
  const reduced = useReducedMotion()
  const bottom = useRef<HTMLDivElement>(null)
  const lastId = messages.at(-1)?.id

  // Le panneau droit suit la dernière réponse de la conversation affichée.
  useEffect(() => {
    if (lastId) focusMessage(lastId)
  }, [lastId, focusMessage])

  // Nouvelle question : faire défiler jusqu'au dossier en cours.
  useEffect(() => {
    if (run?.phase === 'running') bottom.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' })
  }, [run?.messageId, run?.phase, reduced])

  // Résultat arrivé : afficher le début du dossier (question et alertes critiques en premier).
  useEffect(() => {
    if (run?.phase !== 'done' || !run.messageId) return
    const t = setTimeout(() => {
      document.getElementById(`q-${run.messageId}`)?.closest('[data-dossier]')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    }, 120)
    return () => clearTimeout(t)
  }, [run?.phase, run?.messageId, reduced])

  // Après le résultat : le guide présente la réponse, puis désigne l'alerte rouge s'il y en a une.
  const finishedResult = run?.phase === 'done' ? run.result : undefined
  useEffect(() => {
    if (!finishedResult) return
    const mode = finishedResult.result.generation_mode
    const timers: ReturnType<typeof setTimeout>[] = []
    const setAvatar = useSession.getState().setAvatar
    if (mode === 'no_evidence' || mode === 'blocked') {
      timers.push(setTimeout(() => setAvatar('idle'), 9000))
    } else if (hasCritical(deriveAlerts(finishedResult))) {
      timers.push(setTimeout(() => setAvatar('warning'), 2200))
      timers.push(setTimeout(() => setAvatar('idle'), 8000))
    } else {
      timers.push(setTimeout(() => setAvatar('idle'), 5000))
    }
    return () => timers.forEach(clearTimeout)
  }, [finishedResult])

  if (conversation === undefined) {
    return (
      <AppShell>
        <div className="mx-auto w-full max-w-3xl space-y-3 p-6">
          <p className="text-lg font-semibold text-ink">{fr.errors.conversationMissing}</p>
          <Link href="/">{fr.nav.home}</Link>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div data-scroll className="scrollbar-thin flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-12 px-4 py-6 sm:px-6 sm:py-8">
          {conversation === null && (
            <div className="space-y-3" aria-hidden>
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-28 w-full" />
            </div>
          )}
          {messages.map((message) => (
            <AnswerDossier
              key={message.id}
              message={message}
              live={run?.messageId === message.id ? run : null}
              onRetry={(q) => void ask(q, id)}
              onAsk={(q) => void ask(q, id)}
              onUseOffline={() => update({ offline: true })}
            />
          ))}
          <div ref={bottom} />
        </div>
      </div>
      <ActionBar onSubmit={(q) => void ask(q, id)} onCancel={cancel} running={running} />
    </AppShell>
  )
}
