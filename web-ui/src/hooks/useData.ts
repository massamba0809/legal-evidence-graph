import { useQueries, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { offlineDocument, offlineHealth } from '@/lib/mock'
import { useUi } from '@/store/ui'
import type { DocumentInfo } from '@/types/api'

export function useHealth() {
  const offline = useUi((s) => s.offline)
  return useQuery({
    queryKey: ['health', offline],
    queryFn: () => (offline ? offlineHealth() : api.health()),
    refetchInterval: 60_000,
    retry: 1,
    staleTime: 30_000,
  })
}

/** Métadonnées des documents demandés (statut, abrogation), mises en cache. */
export function useDocuments(ids: string[]): Record<string, DocumentInfo | undefined> {
  const offline = useUi((s) => s.offline)
  const unique = [...new Set(ids)].sort()
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: ['document', id, offline],
      queryFn: () => (offline ? offlineDocument(id) : api.document(id)),
      staleTime: 10 * 60_000,
      retry: 1,
    })),
  })
  return Object.fromEntries(unique.map((id, i) => [id, results[i]?.data]))
}

export function useArticle(id: string | null) {
  const offline = useUi((s) => s.offline)
  return useQuery({
    queryKey: ['article', id],
    queryFn: () => api.article(id!),
    enabled: Boolean(id) && !offline,
    staleTime: 10 * 60_000,
    retry: 1,
  })
}
