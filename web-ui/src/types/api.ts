/**
 * Contrat de données de l'API (api/main.py → services.pipeline.run_pipeline).
 * Figé à partir de réponses réelles enregistrées le 18/12/2026 (voir src/mocks/), commit ecb4881.
 */

export type ArticleStatus = 'to_verify' | 'possibly_repealed' | 'repealed' | 'demo' | 'verified' | (string & {})
export type SourceQuality = 'text' | 'ocr'
export type ValidationStatus = 'verified' | 'to_verify'
export type GenerationMode = 'llm' | 'fallback' | 'no_evidence' | 'blocked'
export type CorpusSource = 'processed' | 'demo' | 'empty'
export type GraphSource = 'neo4j' | 'json_fallback' | 'demo' | 'none'
export type RelationType = 'REFERENCES' | 'EXCEPTS' | 'COMPLEMENTS' | 'AMENDS' | 'REPEALS' | (string & {})
export type TraceStatus = 'ok' | 'warning' | 'error'

export interface RelationRef {
  source_article_id: string
  target_article_id: string
  relation_type: RelationType
  /** verified | to_verify | demo */
  status: string
}

export interface Evidence {
  document_id: string
  article_id: string
  article_number: string
  content: string
  excerpt: string
  excerpt_truncated: boolean
  pdf_page: number | null
  source_url: string | null
  document_title: string
  document_type: string
  status: ArticleStatus
  origin: 'retrieved' | 'related'
  bm25_score: number | null
  semantic_score?: number | null
  retrieval_method?: string | null
  matched_terms: string[]
  source_verified: boolean
  is_demo: boolean
  is_repealed?: boolean
  repealed_by?: string | null
  source_quality?: SourceQuality | null
  relations: RelationRef[]
  linked_via?: RelationType
  link_verified?: boolean
}

export interface GraphRelation extends RelationRef {
  verified: boolean
  /** Origine déclarée par l'adaptateur ; la source réelle est `backend`. */
  origin: string
  backend?: 'neo4j' | 'json_fallback' | 'demo' | (string & {})
  source_method?: string | null
  confidence?: number | null
  /** Phrase du texte source qui justifie la relation (sous-chaîne exacte). */
  evidence_text?: string | null
  source_number: string | null
  target_number: string | null
  both_in_evidence: boolean
}

export interface EvidencePack {
  question: string
  evidence: Evidence[]
  graph_relations: GraphRelation[]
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
  pdf_page: number | null
  source_url: string | null
  status: ArticleStatus
  quote: string
  quote_verified: boolean
}

export interface RejectedCitation {
  evidence_id?: string
  article_number?: string
  quote?: string
  reason: string
}

export interface AnswerResult {
  /** Markdown. En mode `fallback`, le moteur y recopie les extraits ; l'interface les affiche de façon structurée. */
  answer: string
  explanation: string
  citations: Citation[]
  limitations: string[]
  generation_mode: GenerationMode
  blocked_stage?: 'input' | 'output'
  model: string | null
  cached?: boolean
  model_says_insufficient?: boolean
  rejected_citations: RejectedCitation[]
}

export interface TraceStep {
  step: string
  detail: string
  ms: number
  status: TraceStatus
}

export interface GuardCategory {
  code: string
  name: string
  tolerated: boolean
}

export interface GuardVerdict {
  detector: 'Prompt Guard 2' | 'Llama Guard 4' | (string & {})
  stage: 'input' | 'output'
  status: 'pass' | 'blocked' | 'tolerated' | 'error' | 'disabled'
  label: string
  score: number | null
  categories: GuardCategory[]
  detail: string
  ms: number
}

export interface SearchInfo {
  method: string
  embedder: string | null
  message: string
}

/** Résultat complet de run_pipeline (POST /api/ask, événement `result` du flux). */
export interface PipelineResult {
  question: string
  corpus_source: CorpusSource
  graph_source: GraphSource
  search_info: SearchInfo
  evidence_pack: EvidencePack
  result: AnswerResult
  trace: TraceStep[]
  guardrails?: { input: GuardVerdict[]; output: GuardVerdict | null }
}

/* ------------------------------------------------------------------ Flux SSE */

export type StepKey = 'guard_input' | 'search' | 'graph' | 'evidence' | 'generation' | 'guard_output'

export interface BriefArticle {
  article_id: string
  article_number: string
  document_id: string
  document_title: string
  status: ArticleStatus
}

export interface StepEndData {
  step: StepKey
  label: string
  status: TraceStatus
  ms: number
  detail: string
  verdicts?: GuardVerdict[]
  blocked?: boolean
  corpus_source?: CorpusSource
  article_count?: number
  retrieved?: BriefArticle[]
  graph_source?: GraphSource
  related?: BriefArticle[]
  evidence_count?: number
  sufficient_evidence?: boolean
  generation_mode?: GenerationMode
  verdict?: GuardVerdict | null
}

export interface EvidenceEventData {
  question: string
  corpus_source: CorpusSource
  graph_source: GraphSource
  search_info: SearchInfo
  evidence_pack: EvidencePack
}

export type StreamEvent =
  | { event: 'step_start'; data: { step: StepKey } }
  | { event: 'step_end'; data: StepEndData }
  | { event: 'evidence'; data: EvidenceEventData }
  | { event: 'result'; data: PipelineResult }
  | { event: 'error'; data: { step: StepKey; message: string } }

/* ------------------------------------------------------------------ Autres routes */

export interface Health {
  status: string
  corpus: { source: CorpusSource; article_count: number; document_count: number }
  neo4j: { available: boolean; fallback_json: boolean }
  llm: { configured: boolean; model: string | null }
  guardrails: { prompt_guard: boolean; llama_guard: boolean; fail_mode: string }
}

export interface DocumentRelation {
  source_document_id: string
  target_document_id: string
  relation_type: RelationType
  source_method?: string
  confidence?: number
  validation_status?: ValidationStatus
  evidence_text?: string
  evidence_article_id?: string
  evidence_page?: number
  raw_citation?: string
  source_quality?: SourceQuality
  direction: 'in' | 'out'
}

export interface DocumentInfo {
  document_id: string
  title: string
  document_type: string
  number: string | null
  publication_date: string | null
  effective_date: string | null
  status: string
  publisher: string | null
  source_url: string | null
  version_note?: string | null
  quality_notes?: string[]
  file_name?: string
  relations: DocumentRelation[]
  backend: string
  pdf_available: boolean
  repealed_by?: string | null
}

export interface ArticleInfo {
  article_id: string
  article_number: string
  article_title?: string | null
  content: string
  pdf_page: number | null
  pdf_page_end?: number | null
  document_id: string
  document_title?: string
  section?: string | null
  status: ArticleStatus
  repealed_by?: string | null
  source_quality?: SourceQuality | null
  backend: string
}

export interface SubgraphNode {
  id: string
  label: string
  seed: boolean
  article_number: string | null
  article_title: string | null
  document_id: string | null
  document_title: string | null
  status: ArticleStatus | null
  pdf_page: number | null
  source_quality: SourceQuality | null
}

export interface SubgraphEdge {
  source: string
  target: string
  type: RelationType
  validation_status: ValidationStatus
  source_method: string | null
  evidence_text: string | null
}

export interface Subgraph {
  nodes: SubgraphNode[]
  edges: SubgraphEdge[]
}
