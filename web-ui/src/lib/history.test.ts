import { describe, expect, it } from 'vitest'
import type { ConversationRow } from './db'
import { filterConversations, groupConversations, groupKey } from './history'

const now = new Date('2026-12-18T15:00:00').getTime()
const day = 24 * 3600 * 1000
const row = (id: string, title: string, updatedAt: number, pinned: 0 | 1 = 0): ConversationRow => ({
  id,
  title,
  createdAt: updatedAt,
  updatedAt,
  pinned,
  profile: 'citizen',
  searchText: title.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase(),
  messageCount: 1,
})

describe('historique', () => {
  it('classe par date : aujourd’hui, hier, 7 derniers jours, plus ancien', () => {
    expect(groupKey(now - 3600_000, now)).toBe('today')
    expect(groupKey(now - day, now)).toBe('yesterday')
    expect(groupKey(now - 4 * day, now)).toBe('week')
    expect(groupKey(now - 40 * day, now)).toBe('older')
  })

  it('met les recherches épinglées en premier', () => {
    const groups = groupConversations([row('a', 'Congés', now - 40 * day, 1), row('b', 'Préavis', now - 3600_000)], now)
    expect(groups.map((g) => g.key)).toEqual(['pinned', 'today'])
  })

  it('recherche plein texte sans accents ni casse', () => {
    const rows = [row('a', 'Durée légale du travail', now), row('b', 'Congé maternité', now)]
    expect(filterConversations(rows, 'DUREE legale').map((r) => r.id)).toEqual(['a'])
    expect(filterConversations(rows, 'maternite').map((r) => r.id)).toEqual(['b'])
    expect(filterConversations(rows, '')).toHaveLength(2)
  })
})
