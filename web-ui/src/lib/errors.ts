import { fr } from '@/i18n/fr'

export type ApiErrorKind = 'unreachable' | 'timeout' | 'server' | 'empty' | 'invalid' | 'aborted' | 'not_found'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number
  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  if (err instanceof DOMException && err.name === 'AbortError') return new ApiError('aborted', 'Recherche annulée')
  if (err instanceof TypeError) return new ApiError('unreachable', err.message)
  return new ApiError('server', err instanceof Error ? err.message : String(err))
}

/** Message humain + titre pour chaque type d'erreur. */
export function describeError(kind: ApiErrorKind | string, message = ''): { title: string; body: string } {
  switch (kind) {
    case 'unreachable':
      return { title: fr.errors.unreachableTitle, body: fr.errors.unreachableBody }
    case 'timeout':
      return { title: fr.errors.timeoutTitle, body: fr.errors.timeoutBody }
    case 'empty':
      return { title: fr.errors.emptyTitle, body: fr.errors.emptyBody }
    case 'not_found':
      return { title: fr.errors.notFoundTitle, body: message || fr.errors.notFoundBody }
    default:
      return { title: fr.errors.serverTitle, body: message ? fr.errors.serverBody(message) : fr.errors.emptyBody }
  }
}
