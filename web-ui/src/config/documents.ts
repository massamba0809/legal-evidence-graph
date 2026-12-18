/**
 * Libellés courts et couleurs des documents du corpus, pour l'affichage.
 * Un document absent de cette table garde son titre complet et reçoit une couleur de la palette de repli.
 */
export interface DocumentMeta {
  short: string
  /** Avec l'article défini, pour les phrases (« abrogé par le Code du travail 2026 »). */
  withArticle: string
  color: string
  darkColor: string
}

export const DOCUMENTS: Record<string, DocumentMeta> = {
  CODE_TRAVAIL_2026: { short: 'Code du travail 2026', withArticle: 'le Code du travail 2026', color: '#0B5D3B', darkColor: '#4CC38A' },
  CODE_TRAVAIL_1997: { short: 'Code du travail 1997', withArticle: 'le Code du travail 1997', color: '#7A6A55', darkColor: '#C2B29A' },
  CODE_SECURITE_SOCIALE_2026: {
    short: 'Code de la sécurité sociale 2026',
    withArticle: 'le Code de la sécurité sociale 2026',
    color: '#1F4E8C',
    darkColor: '#7FB0EE',
  },
  CCN_SECURITE_PRIVEE_2019: {
    short: 'Convention collective Sécurité privée',
    withArticle: 'la Convention collective de la sécurité privée',
    color: '#6B4C9A',
    darkColor: '#B9A2DD',
  },
  JO_6347_2007_DECRETS_SST: {
    short: 'Décrets santé-sécurité au travail 2006',
    withArticle: 'les décrets santé-sécurité au travail de 2006',
    color: '#0F766E',
    darkColor: '#5FD4C6',
  },
  DECRET_2026_2668_DGCAF: { short: 'Décret 2026-2668 (DGCAF)', withArticle: 'le décret 2026-2668', color: '#4B5563', darkColor: '#AEB6C2' },
}

const FALLBACK = ['#8A5A00', '#2E6E8E', '#7B3F61', '#3F6E3A']
const FALLBACK_DARK = ['#E3B35C', '#8CC3DE', '#D79AC0', '#A5D69E']

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function documentMeta(id: string, title?: string | null): DocumentMeta {
  const known = DOCUMENTS[id]
  if (known) return known
  const i = hash(id) % FALLBACK.length
  const label = title?.trim() || id
  return { short: label, withArticle: label, color: FALLBACK[i] ?? '#4B5563', darkColor: FALLBACK_DARK[i] ?? '#AEB6C2' }
}
