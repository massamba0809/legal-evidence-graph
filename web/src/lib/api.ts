// Contrat de l'API FastAPI (api/server.py). Les champs reflètent services/pipeline.py.

export type GenerationMode = 'llm' | 'fallback' | 'no_evidence' | 'blocked'

export interface RelationRef {
  source_article_id: string
  target_article_id: string
  relation_type: string
  status: string
}

export interface Evidence {
  document_id: string
  article_id: string
  article_number: string
  content: string
  pdf_page: number | string | null
  source_url: string | null
  document_title: string
  document_type: string
  status: string
  excerpt: string
  excerpt_truncated: boolean
  origin: 'retrieved' | 'related'
  bm25_score: number | null
  semantic_score?: number | null
  retrieval_method?: string | null
  matched_terms: string[]
  source_verified: boolean
  is_demo: boolean
  is_repealed?: boolean
  repealed_by?: string | null
  source_quality?: string | null
  relations: RelationRef[]
  linked_via?: string
  link_verified?: boolean
}

export interface Relation extends RelationRef {
  verified: boolean
  backend?: string
  source_method?: string | null
  confidence?: number | null
  source_number?: string | null
  target_number?: string | null
}

export interface EvidencePack {
  question: string
  evidence: Evidence[]
  graph_relations: Relation[]
  evidence_count: number
  retrieved_count: number
  related_count: number
  sufficient_evidence: boolean
  warnings: string[]
  unknown_terms?: string[]
}

export interface Citation {
  article_id: string
  article_number: string
  document_title: string
  pdf_page: number | string | null
  source_url: string | null
  status: string
  quote: string
  quote_verified: boolean
}

export interface AnswerResult {
  answer: string
  explanation: string
  citations: Citation[]
  limitations: string[]
  generation_mode: GenerationMode
  model: string | null
  cached?: boolean
  model_says_insufficient?: boolean
  blocked_stage?: 'input' | 'output'
  rejected_citations: { evidence_id?: string; article_number?: string; quote?: string; reason: string }[]
}

export interface TraceStep {
  step: string
  detail: string
  ms: number
  status: 'ok' | 'warning' | 'error'
}

export interface GuardVerdict {
  detector: string
  stage: 'input' | 'output'
  status: 'pass' | 'blocked' | 'tolerated' | 'error' | 'disabled'
  label: string
  score: number | null
  categories: { code: string; name: string; tolerated: boolean }[]
  detail: string
  ms: number
}

export interface Run {
  question: string
  corpus_source: 'processed' | 'demo' | 'empty'
  graph_source: 'neo4j' | 'json_fallback' | 'demo' | 'none'
  search_info: { method: string; message: string; embedder: string | null }
  evidence_pack: EvidencePack
  result: AnswerResult | null
  trace: TraceStep[]
  guardrails?: { input: GuardVerdict[]; output: GuardVerdict | null }
}

export interface Status {
  corpus_source: 'processed' | 'demo' | 'empty'
  article_count: number
  llm_configured: boolean
  llm_model: string | null
  search_mode: string
  examples: string[]
  relation_types: string[]
  guards?: { llama_guard: string | null; prompt_guard: string | null; fail_mode: string; tolerated: string[] }
}

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) throw new Error(`${path} : HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export const api = {
  status: async (): Promise<Status> => {
    const res = await fetch('/api/status')
    if (!res.ok) throw new Error(`/api/status : HTTP ${res.status}`)
    return res.json()
  },
  retrieve: (question: string, signal?: AbortSignal) => post<Run>('/api/retrieve', { question }, signal),
  answer: (question: string, signal?: AbortSignal) => post<Run>('/api/answer', { question }, signal),
  exportMarkdown: async (run: Run): Promise<void> => {
    const res = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(run),
    })
    if (!res.ok) throw new Error(`/api/export : HTTP ${res.status}`)
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'dossier-preuves.md'
    const url = URL.createObjectURL(await res.blob())
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    a.click()
    URL.revokeObjectURL(url)
  },
}

// Même normalisation que retrieval/search.py (minuscules, sans accents) pour surligner les termes trouvés.
export function normalize(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export const articleLabel = (num?: string | null, id?: string) =>
  num ? `Art. ${num}` : (id ?? '').split('_').pop() ?? ''
