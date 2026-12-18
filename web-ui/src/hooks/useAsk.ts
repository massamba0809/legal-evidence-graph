import { useCallback } from 'react'
import { useLocation } from 'wouter'
import { askStream } from '@/lib/ask'
import { toApiError } from '@/lib/errors'
import { useSession } from '@/store/session'
import { useUi } from '@/store/ui'

let controller: AbortController | null = null

/** Pose une question : enregistre dans l'historique, suit le flux étape par étape, met à jour le guide. */
export function useAsk() {
  const [, navigate] = useLocation()
  const running = useSession((s) => s.run?.phase === 'running')

  const ask = useCallback(
    async (question: string, conversationId?: string) => {
      const q = question.replace(/\s+/g, ' ').trim()
      if (q.length < 3 || useSession.getState().run?.phase === 'running') return
      const { profile, offline } = useUi.getState()
      // IndexedDB (Dexie) chargé au moment de la première question, pas au chargement de la page.
      const { addMessage, completeMessage, createConversation, failMessage } = await import('@/lib/db')
      const prof = profile ?? 'citizen'
      const convId = conversationId ?? (await createConversation(q, prof)).id
      if (!conversationId) navigate(`/c/${convId}`)
      const message = await addMessage(convId, q, prof, offline)
      useUi.getState().focusMessage(message.id)
      const session = useSession.getState()
      session.start({ messageId: message.id, conversationId: convId, question: q })
      controller?.abort()
      controller = new AbortController()
      try {
        const result = await askStream(q, { signal: controller.signal, offline, onEvent: (e) => useSession.getState().apply(e) })
        await completeMessage(message.id, result)
        useSession.getState().finish(result)
      } catch (err) {
        const e = toApiError(err)
        if (e.kind === 'aborted') {
          await failMessage(message.id, { kind: 'aborted', message: 'Recherche arrêtée' })
          useSession.getState().cancel()
        } else {
          await failMessage(message.id, { kind: e.kind, message: e.message })
          useSession.getState().fail({ kind: e.kind, message: e.message })
        }
      } finally {
        controller = null
      }
    },
    [navigate],
  )

  const cancel = useCallback(() => controller?.abort(), [])
  return { ask, cancel, running }
}
