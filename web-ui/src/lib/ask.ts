import { API_BASE } from '@/config/env'
import type { PipelineResult, StreamEvent } from '@/types/api'
import { ApiError, toApiError } from './errors'
import { replayRecorded } from './mock'
import { createSseParser } from './sse'

/** Sans aucun octet reçu pendant ce délai, la recherche est abandonnée (le serveur envoie un signe de vie toutes les 10 s). */
export const INACTIVITY_TIMEOUT_MS = 60_000

export interface AskOptions {
  signal?: AbortSignal
  offline?: boolean
  onEvent: (event: StreamEvent) => void
}

/** Pose une question et suit le traitement étape par étape. Résout avec le résultat complet de run_pipeline. */
export function askStream(question: string, options: AskOptions): Promise<PipelineResult> {
  return options.offline ? replayRecorded(question, options) : streamFromApi(question, options)
}

async function streamFromApi(question: string, { signal, onEvent }: AskOptions): Promise<PipelineResult> {
  const controller = new AbortController()
  let timedOut = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const armTimer = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, INACTIVITY_TIMEOUT_MS)
  }
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort, { once: true })

  let result: PipelineResult | null = null
  let serverError: ApiError | null = null
  try {
    armTimer()
    const response = await fetch(`${API_BASE}/api/ask/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ question }),
      signal: controller.signal,
    })
    if (response.status === 422) throw new ApiError('invalid', 'Question invalide', 422)
    if (!response.ok) throw new ApiError('server', `HTTP ${response.status}`, response.status)
    if (!response.body) throw new ApiError('empty', 'Flux vide')

    const parser = createSseParser(({ event, data }) => {
      let parsed: unknown
      try {
        parsed = JSON.parse(data)
      } catch {
        return
      }
      const message = { event, data: parsed } as StreamEvent
      if (message.event === 'result') result = message.data
      if (message.event === 'error') serverError = new ApiError('server', message.data.message)
      onEvent(message)
    })
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      armTimer()
      parser.push(decoder.decode(value, { stream: true }))
    }
    parser.end()
  } catch (err) {
    if (timedOut) throw new ApiError('timeout', 'Délai dépassé')
    throw toApiError(err)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
  if (serverError) throw serverError
  if (!result) throw new ApiError('empty', 'Flux terminé sans résultat')
  return result
}
