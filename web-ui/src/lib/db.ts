/**
 * Historique des recherches, conservé uniquement sur cet appareil (IndexedDB via Dexie).
 * Aucun envoi au serveur, aucun compte utilisateur.
 */
import Dexie, { type Table } from 'dexie'
import type { PipelineResult } from '@/types/api'
import { normalizeText, uid } from './utils'

export type Profile = 'agent' | 'citizen'

export interface ConversationRow {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /** 1 = épinglée (les index IndexedDB ne gèrent pas les booléens). */
  pinned: 0 | 1
  profile: Profile
  /** Texte normalisé (titres, questions, articles cités) pour la recherche plein texte. */
  searchText: string
  messageCount: number
}

export interface MessageRow {
  id: string
  conversationId: string
  question: string
  createdAt: number
  completedAt?: number
  status: 'pending' | 'done' | 'error'
  profile: Profile
  offline?: boolean
  result?: PipelineResult
  error?: { kind: string; message: string }
}

class HistoryDatabase extends Dexie {
  conversations!: Table<ConversationRow, string>
  messages!: Table<MessageRow, string>

  constructor() {
    super('legal-evidence-graph-historique')
    this.version(1).stores({
      conversations: 'id, updatedAt, pinned',
      messages: 'id, conversationId, createdAt',
    })
  }
}

export const db = new HistoryDatabase()

export const TITLE_MAX = 90

export function titleFromQuestion(question: string): string {
  const q = question.replace(/\s+/g, ' ').trim()
  return q.length > TITLE_MAX ? `${q.slice(0, TITLE_MAX - 1)}…` : q
}

function searchTextFor(title: string, messages: Pick<MessageRow, 'question' | 'result'>[]): string {
  const parts = [title]
  for (const m of messages) {
    parts.push(m.question)
    for (const e of m.result?.evidence_pack.evidence ?? []) parts.push(`article ${e.article_number} ${e.document_title}`)
    if (m.result?.result.generation_mode === 'llm') parts.push(m.result.result.answer)
  }
  return normalizeText(parts.join(' '))
}

async function refreshConversation(conversationId: string): Promise<void> {
  const conversation = await db.conversations.get(conversationId)
  if (!conversation) return
  const messages = await db.messages.where('conversationId').equals(conversationId).toArray()
  await db.conversations.update(conversationId, {
    updatedAt: Date.now(),
    messageCount: messages.length,
    searchText: searchTextFor(conversation.title, messages),
  })
}

export async function createConversation(question: string, profile: Profile): Promise<ConversationRow> {
  const now = Date.now()
  const row: ConversationRow = {
    id: uid(),
    title: titleFromQuestion(question),
    createdAt: now,
    updatedAt: now,
    pinned: 0,
    profile,
    searchText: normalizeText(question),
    messageCount: 0,
  }
  await db.conversations.add(row)
  return row
}

export async function addMessage(conversationId: string, question: string, profile: Profile, offline = false): Promise<MessageRow> {
  const row: MessageRow = { id: uid(), conversationId, question, createdAt: Date.now(), status: 'pending', profile, offline }
  await db.messages.add(row)
  await refreshConversation(conversationId)
  return row
}

export async function completeMessage(id: string, result: PipelineResult): Promise<void> {
  const msg = await db.messages.get(id)
  await db.messages.update(id, { status: 'done', result, completedAt: Date.now(), error: undefined })
  if (msg) await refreshConversation(msg.conversationId)
}

export async function failMessage(id: string, error: { kind: string; message: string }): Promise<void> {
  const msg = await db.messages.get(id)
  await db.messages.update(id, { status: 'error', error, completedAt: Date.now() })
  if (msg) await refreshConversation(msg.conversationId)
}

export async function renameConversation(id: string, title: string): Promise<void> {
  const clean = title.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX)
  if (!clean) return
  await db.conversations.update(id, { title: clean })
  await refreshConversation(id)
}

export async function setPinned(id: string, pinned: boolean): Promise<void> {
  await db.conversations.update(id, { pinned: pinned ? 1 : 0 })
}

export async function deleteConversation(id: string): Promise<void> {
  await db.transaction('rw', db.conversations, db.messages, async () => {
    await db.messages.where('conversationId').equals(id).delete()
    await db.conversations.delete(id)
  })
}

export async function clearHistory(): Promise<void> {
  await db.transaction('rw', db.conversations, db.messages, async () => {
    await db.messages.clear()
    await db.conversations.clear()
  })
}

export async function listConversations(): Promise<ConversationRow[]> {
  return db.conversations.orderBy('updatedAt').reverse().toArray()
}

export async function messagesOf(conversationId: string): Promise<MessageRow[]> {
  return db.messages.where('conversationId').equals(conversationId).sortBy('createdAt')
}
