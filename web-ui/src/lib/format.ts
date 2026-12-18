import { documentMeta } from '@/config/documents'
import { fr } from '@/i18n/fr'

const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
const dateShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const timeShort = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

export const formatDateTime = (ts: number) => dateTime.format(new Date(ts))
export const formatShortDate = (ts: number) => dateShort.format(new Date(ts))
export const formatTime = (ts: number) => timeShort.format(new Date(ts))

export const OUTDATED_AFTER_MS = 30 * 24 * 3600 * 1000
export const isOutdated = (ts: number, now = Date.now()) => now - ts > OUTDATED_AFTER_MS

export function docShort(id: string, title?: string | null): string {
  return documentMeta(id, title).short
}

export function docWithArticle(id: string, title?: string | null): string {
  return documentMeta(id, title).withArticle
}

/** « CODE_TRAVAIL_2026_ARTICLE_462 » -> « 462 » ; « …_ARTICLE_L043 » -> « L.43 ». */
export function articleNumberFromId(id?: string | null): string | null {
  const m = /_ARTICLE_([A-Z]*)0*(\d+)(_BIS)?$/.exec(id ?? '')
  if (!m) return null
  const prefix = m[1] ? `${m[1]}.` : ''
  return `${prefix}${m[2]}${m[3] ? ' bis' : ''}`
}

export function relationVerb(type: string): string {
  return fr.relation.verbs[type] ?? fr.relation.other
}

export function methodLabel(method?: string | null): string | null {
  if (!method) return null
  return fr.relation.methods[method] ?? method
}

export function statusLabel(status?: string | null): string {
  return (status && fr.status[status]) || fr.status.to_verify || 'Statut à vérifier'
}

/** « Art. 241 » ou « Art. L.135 » */
export const artLabel = (n?: string | null) => (n ? `Art. ${n}` : 'Art. ?')
