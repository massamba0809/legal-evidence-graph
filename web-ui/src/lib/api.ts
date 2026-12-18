import { API_BASE } from '@/config/env'
import type { ArticleInfo, DocumentInfo, Health, Subgraph } from '@/types/api'
import { ApiError } from './errors'

const DEFAULT_TIMEOUT = 20_000

export async function getJson<T>(path: string, timeoutMs = DEFAULT_TIMEOUT, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new DOMException('Délai dépassé', 'TimeoutError')), timeoutMs)
  signal?.addEventListener('abort', () => controller.abort(signal.reason), { once: true })
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
  } catch (err) {
    if (controller.signal.aborted && !signal?.aborted) throw new ApiError('timeout', 'Délai dépassé')
    if (signal?.aborted) throw new ApiError('aborted', 'Annulé')
    throw new ApiError('unreachable', err instanceof Error ? err.message : String(err))
  } finally {
    clearTimeout(timer)
  }
  if (response.status === 404) throw new ApiError('not_found', await detail(response), 404)
  if (!response.ok) throw new ApiError('server', await detail(response), response.status)
  const text = await response.text()
  if (!text.trim()) throw new ApiError('empty', 'Réponse vide')
  return JSON.parse(text) as T
}

async function detail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown }
    return typeof body.detail === 'string' ? body.detail : `HTTP ${response.status}`
  } catch {
    return `HTTP ${response.status}`
  }
}

export const api = {
  health: () => getJson<Health>('/api/health', 15_000),
  document: (id: string) => getJson<DocumentInfo>(`/api/documents/${encodeURIComponent(id)}`),
  article: (id: string) => getJson<ArticleInfo>(`/api/articles/${encodeURIComponent(id)}`),
  subgraph: (ids: string[]) => getJson<Subgraph>(`/api/subgraph?ids=${ids.map(encodeURIComponent).join(',')}`),
  pdfUrl: (documentId: string) => `${API_BASE}/api/documents/${encodeURIComponent(documentId)}/pdf`,
}
