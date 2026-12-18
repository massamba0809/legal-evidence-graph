import { fr } from '@/i18n/fr'
import type { ConversationRow } from './db'
import { normalizeText } from './utils'

export type HistoryGroupKey = 'pinned' | 'today' | 'yesterday' | 'week' | 'older'

export interface HistoryGroup {
  key: HistoryGroupKey
  label: string
  items: ConversationRow[]
}

const DAY = 24 * 3600 * 1000

function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function groupKey(ts: number, now = Date.now()): Exclude<HistoryGroupKey, 'pinned'> {
  const today = startOfDay(now)
  if (ts >= today) return 'today'
  if (ts >= today - DAY) return 'yesterday'
  if (ts >= today - 7 * DAY) return 'week'
  return 'older'
}

/** Recherche plein texte (titre, questions, articles cités), sans accents ni casse ; tous les mots doivent figurer. */
export function filterConversations(rows: ConversationRow[], query: string): ConversationRow[] {
  const words = normalizeText(query).split(' ').filter(Boolean)
  if (!words.length) return rows
  return rows.filter((r) => words.every((w) => r.searchText.includes(w) || normalizeText(r.title).includes(w)))
}

export function groupConversations(rows: ConversationRow[], now = Date.now()): HistoryGroup[] {
  const order: HistoryGroupKey[] = ['pinned', 'today', 'yesterday', 'week', 'older']
  const buckets = new Map<HistoryGroupKey, ConversationRow[]>(order.map((k) => [k, []]))
  for (const row of [...rows].sort((a, b) => b.updatedAt - a.updatedAt)) {
    buckets.get(row.pinned ? 'pinned' : groupKey(row.updatedAt, now))!.push(row)
  }
  return order
    .map((key) => ({ key, label: fr.history.groups[key], items: buckets.get(key) ?? [] }))
    .filter((g) => g.items.length > 0)
}
