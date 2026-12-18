/**
 * État de la recherche en cours (non persisté) : progression des étapes, preuves reçues, résultat, guide animé.
 * Les recherches terminées sont lues depuis l'historique (IndexedDB).
 */
import { create } from 'zustand'
import type { EvidenceEventData, PipelineResult, StepKey, StreamEvent, TraceStatus } from '@/types/api'

export type AvatarState =
  | 'intro'
  | 'idle'
  | 'listening'
  | 'searching'
  | 'exploring'
  | 'assembling'
  | 'answering'
  | 'refusing'
  | 'warning'
  | 'error'

export const STEP_ORDER: StepKey[] = ['guard_input', 'search', 'graph', 'evidence', 'generation', 'guard_output']
/** Les 4 étapes principales affichées dans la barre de progression. */
export const MAIN_STEPS: StepKey[] = ['search', 'graph', 'evidence', 'generation']

export type StepStatus = 'pending' | 'active' | TraceStatus

export interface StepState {
  status: StepStatus
  ms?: number
  detail?: string
}

export interface RunState {
  messageId: string
  conversationId: string
  question: string
  startedAt: number
  phase: 'running' | 'done' | 'error' | 'cancelled'
  steps: Record<StepKey, StepState>
  current: StepKey | null
  evidence?: EvidenceEventData
  result?: PipelineResult
  error?: { kind: string; message: string }
}

const AVATAR_FOR_STEP: Record<StepKey, AvatarState> = {
  guard_input: 'searching',
  search: 'searching',
  graph: 'exploring',
  evidence: 'assembling',
  generation: 'assembling',
  guard_output: 'assembling',
}

/** Légende spécifique à une étape, quand elle diffère de la légende de l'état du guide. */
export const STEP_CAPTION: Partial<Record<StepKey, string>> = {
  guard_input: 'Je vérifie votre question…',
  generation: 'Je rédige la réponse à partir des seules preuves…',
  guard_output: 'Je relis la réponse…',
}

interface SessionState {
  run: RunState | null
  avatar: AvatarState
  caption: string | null
  start: (run: Pick<RunState, 'messageId' | 'conversationId' | 'question'>) => void
  apply: (event: StreamEvent) => void
  finish: (result: PipelineResult) => void
  fail: (error: { kind: string; message: string }) => void
  cancel: () => void
  clear: () => void
  setAvatar: (avatar: AvatarState, caption?: string | null) => void
}

const emptySteps = (): Record<StepKey, StepState> =>
  Object.fromEntries(STEP_ORDER.map((k) => [k, { status: 'pending' }])) as Record<StepKey, StepState>

export const useSession = create<SessionState>()((set, get) => ({
  run: null,
  avatar: 'idle',
  caption: null,
  start: ({ messageId, conversationId, question }) =>
    set({
      run: { messageId, conversationId, question, startedAt: Date.now(), phase: 'running', steps: emptySteps(), current: null },
      avatar: 'searching',
      caption: STEP_CAPTION.guard_input ?? null,
    }),
  apply: (event) => {
    const run = get().run
    if (!run || run.phase !== 'running') return
    switch (event.event) {
      case 'step_start': {
        const step = event.data.step
        set({
          run: { ...run, current: step, steps: { ...run.steps, [step]: { status: 'active' } } },
          avatar: AVATAR_FOR_STEP[step] ?? 'searching',
          caption: STEP_CAPTION[step] ?? null,
        })
        break
      }
      case 'step_end': {
        const { step, status, ms, detail } = event.data
        set({ run: { ...run, steps: { ...run.steps, [step]: { status, ms, detail } } } })
        break
      }
      case 'evidence':
        set({ run: { ...run, evidence: event.data } })
        break
      case 'result':
        set({ run: { ...run, result: event.data } })
        break
      case 'error':
        break
    }
  },
  finish: (result) => {
    const run = get().run
    if (!run) return
    const mode = result.result.generation_mode
    set({
      run: { ...run, phase: 'done', result, current: null },
      avatar: mode === 'no_evidence' || mode === 'blocked' ? 'refusing' : 'answering',
      caption: mode === 'blocked' ? 'Je ne peux pas traiter cette demande.' : null,
    })
  },
  fail: (error) => {
    const run = get().run
    set({
      run: run ? { ...run, phase: 'error', error, current: null } : null,
      avatar: 'error',
      caption: null,
    })
  },
  cancel: () => {
    const run = get().run
    set({ run: run ? { ...run, phase: 'cancelled', current: null } : null, avatar: 'idle', caption: null })
  },
  clear: () => set({ run: null }),
  setAvatar: (avatar, caption = null) => set({ avatar, caption }),
}))
