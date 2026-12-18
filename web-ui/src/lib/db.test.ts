import { beforeEach, describe, expect, it } from 'vitest'
import { covered } from '@/test/fixtures'
import { addMessage, clearHistory, completeMessage, createConversation, db, deleteConversation, listConversations, messagesOf, renameConversation, setPinned } from './db'

describe('historique IndexedDB', () => {
  beforeEach(async () => {
    await clearHistory()
  })

  it('conserve conversation, question et réponse complète', async () => {
    const conv = await createConversation('Quelle est la durée légale du travail par semaine ?', 'agent')
    const msg = await addMessage(conv.id, conv.title, 'agent')
    await completeMessage(msg.id, covered())
    const [stored] = await messagesOf(conv.id)
    expect(stored?.status).toBe('done')
    expect(stored?.result?.result.citations[0]?.article_number).toBe('241')
    const row = await db.conversations.get(conv.id)
    expect(row?.messageCount).toBe(1)
    expect(row?.searchText).toContain('article 241')
  })

  it('renomme, épingle, supprime et efface tout', async () => {
    const a = await createConversation('Préavis', 'citizen')
    const b = await createConversation('Congés', 'citizen')
    await addMessage(a.id, 'Préavis', 'citizen')
    await renameConversation(a.id, '  Mon dossier   préavis ')
    await setPinned(a.id, true)
    expect(await db.conversations.get(a.id)).toMatchObject({ title: 'Mon dossier préavis', pinned: 1 })
    await deleteConversation(a.id)
    expect(await messagesOf(a.id)).toHaveLength(0)
    expect((await listConversations()).map((c) => c.id)).toEqual([b.id])
    await clearHistory()
    expect(await listConversations()).toHaveLength(0)
  })
})
