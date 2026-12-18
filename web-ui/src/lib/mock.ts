/**
 * Mode hors ligne : rejoue des réponses RÉELLES de l'API, enregistrées le 18/12/2026 (src/mocks/).
 * Utilisé pour le développement et les démonstrations sans service ; toujours signalé à l'écran.
 * Les fichiers sont chargés à la demande : ils ne pèsent pas sur le chargement initial.
 */
import type { DocumentInfo, Health, PipelineResult, StepKey, StreamEvent } from '@/types/api'
import { ApiError } from './errors'
import { normalizeText, sleep } from './utils'

interface Recording {
  question: string
  recorded_at: string
  events: { event: string; at_ms: number; data: unknown }[]
}

type RecordingKey = 'couverte' | 'relations' | 'hors-corpus'

const RECORDINGS: Record<RecordingKey, () => Promise<{ default: Recording }>> = {
  couverte: () => import('@/mocks/stream-couverte.json') as unknown as Promise<{ default: Recording }>,
  relations: () => import('@/mocks/stream-relations.json') as unknown as Promise<{ default: Recording }>,
  'hors-corpus': () => import('@/mocks/stream-hors-corpus.json') as unknown as Promise<{ default: Recording }>,
}

/** Questions enregistrées, proposées en mode hors ligne. */
export const RECORDED_QUESTIONS: Record<RecordingKey, string> = {
  couverte: 'Quelle est la durée légale du travail par semaine ?',
  relations: 'Quelles dispositions encadrent la rupture du contrat de travail et quelles autres dispositions doivent être consultées ?',
  'hors-corpus': 'Quel est le taux de TVA ?',
}

/** Durée d'affichage de chaque étape rejouée (ms), pour que la progression reste lisible. */
const STEP_DELAY: Record<StepKey, number> = {
  guard_input: 300,
  search: 700,
  graph: 650,
  evidence: 500,
  generation: 900,
  guard_output: 300,
}

export function findRecording(question: string): RecordingKey | null {
  const q = normalizeText(question)
  for (const [key, recorded] of Object.entries(RECORDED_QUESTIONS)) {
    if (normalizeText(recorded) === q) return key as RecordingKey
  }
  return null
}

export async function replayRecorded(
  question: string,
  { signal, onEvent, delayScale = 1 }: { signal?: AbortSignal; onEvent: (event: StreamEvent) => void; delayScale?: number },
): Promise<PipelineResult> {
  const key = findRecording(question)
  if (!key) throw new ApiError('not_found', 'offline_unknown')
  const recording = (await RECORDINGS[key]()).default
  let result: PipelineResult | null = null
  try {
    for (const raw of recording.events) {
      const event = { event: raw.event, data: raw.data } as StreamEvent
      onEvent(event)
      if (event.event === 'step_start') await sleep((STEP_DELAY[event.data.step] ?? 300) * delayScale, signal)
      else await sleep(80 * delayScale, signal)
      if (event.event === 'result') result = event.data
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw new ApiError('aborted', 'Annulé')
    throw err
  }
  if (!result) throw new ApiError('empty', 'Enregistrement sans résultat')
  return result
}

export async function offlineHealth(): Promise<Health> {
  return (await import('@/mocks/health.json')).default as Health
}

export async function offlineDocument(id: string): Promise<DocumentInfo> {
  const docs = (await import('@/mocks/documents.json')).default as unknown as Record<string, DocumentInfo>
  const doc = docs[id]
  if (!doc) throw new ApiError('not_found', 'Document non enregistré')
  return { ...doc, pdf_available: false }
}
