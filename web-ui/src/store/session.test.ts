import { beforeEach, describe, expect, it } from 'vitest'
import { covered, outOfCorpus } from '@/test/fixtures'
import { useSession } from './session'

describe('guide animé : un geste par étape', () => {
  beforeEach(() => useSession.setState({ run: null, avatar: 'idle', caption: null }))

  it('suit les événements du flux', () => {
    const s = useSession.getState()
    s.start({ messageId: 'm', conversationId: 'c', question: 'q' })
    const seen: string[] = []
    for (const step of ['search', 'graph', 'evidence'] as const) {
      useSession.getState().apply({ event: 'step_start', data: { step } })
      seen.push(useSession.getState().avatar)
    }
    expect(seen).toEqual(['searching', 'exploring', 'assembling'])
    expect(useSession.getState().run?.steps.graph.status).toBe('active')
  })

  it('présente la réponse, refuse sans preuve, signale une erreur', () => {
    useSession.getState().start({ messageId: 'm', conversationId: 'c', question: 'q' })
    useSession.getState().finish(covered())
    expect(useSession.getState().avatar).toBe('answering')
    useSession.getState().start({ messageId: 'm2', conversationId: 'c', question: 'q' })
    useSession.getState().finish(outOfCorpus())
    expect(useSession.getState().avatar).toBe('refusing')
    useSession.getState().start({ messageId: 'm3', conversationId: 'c', question: 'q' })
    useSession.getState().fail({ kind: 'unreachable', message: 'x' })
    expect(useSession.getState().avatar).toBe('error')
  })
})
