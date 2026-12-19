import { CalendarDays, FileText, Hash, Landmark, OctagonAlert } from 'lucide-react'
import type { CSSProperties } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DOCUMENTS, documentMeta } from '@/config/documents'
import { useDocuments } from '@/hooks/useData'
import { fr } from '@/i18n/fr'
import { useViewers } from '@/store/viewers'
import type { DocumentInfo } from '@/types/api'

const IDS = Object.keys(DOCUMENTS)

/** Textes officiels du corpus, avec les métadonnées exactes servies par le moteur (aucune donnée ajoutée). */
export default function SourcesPage() {
  const docs = useDocuments(IDS)
  return (
    <AppShell showPanel={false}>
      <div data-scroll className="scrollbar-thin flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
          <header className="space-y-1">
            <p className="eyebrow">{fr.nav.sources}</p>
            <h1 className="font-display text-[1.8rem] font-semibold leading-tight text-ink sm:text-[2.2rem]">{fr.sourcesPage.title}</h1>
            <p className="max-w-3xl text-[0.98rem] text-ink-2">{fr.sourcesPage.lead}</p>
          </header>
          <ul className="grid gap-4 md:grid-cols-2">
            {IDS.map((id, i) => (
              <li key={id} className="animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
                <SourceCard id={id} info={docs[id]} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppShell>
  )
}

function SourceCard({ id, info }: { id: string; info?: DocumentInfo }) {
  const meta = documentMeta(id)
  const openPdf = useViewers((s) => s.openPdf)
  const repealedBy = info?.relations.find((r) => r.relation_type === 'REPEALS' && r.direction === 'in')
  const repeals = info?.relations.find((r) => r.relation_type === 'REPEALS' && r.direction === 'out')
  const unknown = fr.sourcesPage.unknown
  return (
    <article
      className="card flex h-full flex-col overflow-hidden transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md"
      style={{ '--doc': meta.color, '--doc-dark': meta.darkColor } as CSSProperties}
    >
      <div aria-hidden className="h-1 bg-[var(--doc)] dark:bg-[var(--doc-dark)]" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <header>
          <p className="eyebrow">{typeLabel(info?.document_type)}</p>
          <h2 className="font-display mt-1 text-[1.15rem] font-semibold leading-snug text-ink">{info?.title ?? meta.short}</h2>
        </header>
        {repealedBy && (
          <p className="flex items-start gap-2 rounded-lg border border-crit-border bg-crit-bg px-3 py-2 text-sm font-semibold text-crit">
            <OctagonAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {fr.sourcesPage.repealedBy(documentMeta(repealedBy.source_document_id).withArticle)}
          </p>
        )}
        {repeals && <p className="text-sm text-ink-2">{fr.sourcesPage.repeals(documentMeta(repeals.target_document_id).withArticle)}</p>}
        {info ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="flex items-center gap-1.5 text-muted">
              <Hash className="size-3.5" aria-hidden />
              {fr.sourcesPage.number}
            </dt>
            <dd className="text-ink">{info.number ?? unknown}</dd>
            <dt className="flex items-center gap-1.5 text-muted">
              <CalendarDays className="size-3.5" aria-hidden />
              {fr.sourcesPage.published}
            </dt>
            <dd className="text-ink">{info.publication_date ?? unknown}</dd>
            <dt className="flex items-center gap-1.5 text-muted">
              <CalendarDays className="size-3.5" aria-hidden />
              {fr.sourcesPage.effective}
            </dt>
            <dd className="text-ink">{info.effective_date ?? unknown}</dd>
            <dt className="flex items-center gap-1.5 text-muted">
              <Landmark className="size-3.5" aria-hidden />
              {fr.sourcesPage.publisher}
            </dt>
            <dd className="text-ink">{info.publisher ?? unknown}</dd>
          </dl>
        ) : info === undefined ? (
          <p className="text-sm text-muted">{fr.sourcesPage.metaUnavailable}</p>
        ) : (
          <Skeleton className="h-20 w-full" />
        )}
        {info?.version_note && (
          <details className="text-sm text-ink-2">
            <summary className="cursor-pointer font-semibold text-ink">{fr.sourcesPage.qualityNotes}</summary>
            <p className="mt-1.5 leading-relaxed">{info.version_note}</p>
          </details>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {info ? <StatusBadge kind={articleStatusKind(info.status)} /> : <span />}
          <Button
            size="sm"
            variant="outline"
            disabled={!info?.pdf_available}
            onClick={() => openPdf({ documentId: id, documentTitle: meta.short, page: 1 })}
          >
            <FileText aria-hidden />
            {info?.pdf_available ? fr.sourcesPage.openPdf : fr.sourcesPage.noPdf}
          </Button>
        </div>
      </div>
    </article>
  )
}

function typeLabel(type?: string | null): string {
  if (!type) return fr.sourcesPage.document
  return fr.sourcesPage.types[type] ?? type.replace(/_/g, ' ')
}
