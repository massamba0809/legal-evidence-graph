import { describe, expect, it } from 'vitest'
import type { StreamEvent } from '@/types/api'
import { findRecording, replayRecorded } from './mock'

describe('mode hors ligne', () => {
  it('reconnaît les questions enregistrées, sans tenir compte des accents ni de la ponctuation', () => {
    expect(findRecording('quelle est la duree legale du travail par semaine')).toBe('couverte')
    expect(findRecording('Une autre question ?')).toBeNull()
  })

  it('rejoue les étapes dans l’ordre puis le résultat réel', async () => {
    const events: StreamEvent[] = []
    const result = await replayRecorded('Quel est le taux de TVA ?', { onEvent: (e) => events.push(e), delayScale: 0 })
    const steps = events.filter((e) => e.event === 'step_start').map((e) => (e.data as { step: string }).step)
    expect(steps).toEqual(['guard_input', 'search', 'graph', 'evidence', 'generation', 'guard_output'])
    expect(result.result.generation_mode).toBe('no_evidence')
  })

  it('refuse une question non enregistrée', async () => {
    await expect(replayRecorded('Question inconnue', { onEvent: () => undefined })).rejects.toMatchObject({ kind: 'not_found' })
  })
})
