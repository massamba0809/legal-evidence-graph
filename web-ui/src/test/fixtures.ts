/** Résultats RÉELS de l'API (src/mocks/), pour les tests. */
import couverte from '@/mocks/stream-couverte.json'
import documents from '@/mocks/documents.json'
import horsCorpus from '@/mocks/stream-hors-corpus.json'
import relations from '@/mocks/stream-relations.json'
import type { DocumentInfo, PipelineResult } from '@/types/api'

type Rec = { events: { event: string; data: unknown }[] }
const resultOf = (r: Rec) => structuredClone(r.events.find((e) => e.event === 'result')!.data) as PipelineResult

export const covered = () => resultOf(couverte as Rec)
export const withRelations = () => resultOf(relations as Rec)
export const outOfCorpus = () => resultOf(horsCorpus as Rec)
export const documentsInfo = () => structuredClone(documents) as unknown as Record<string, DocumentInfo>
