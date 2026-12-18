import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fr } from '@/i18n/fr'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

/**
 * Affiche le PDF source à la bonne page. Chargement par plages (requêtes Range) : seules les pages
 * consultées sont téléchargées, ce qui compte pour les scans volumineux et les réseaux mobiles.
 */
export default function PdfViewer({ url, initialPage }: { url: string; initialPage: number }) {
  const [pages, setPages] = useState<number | null>(null)
  const [page, setPage] = useState(Math.max(1, initialPage))
  const [scale, setScale] = useState(1)
  const [width, setWidth] = useState(640)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const options = useMemo(() => ({ disableAutoFetch: true, disableStream: true, rangeChunkSize: 262_144 }), [])

  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => entry && setWidth(Math.max(260, Math.floor(entry.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  if (failed) return <p className="py-10 text-center text-ink-2">{fr.pdf.error}</p>

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label={fr.pdf.prev}>
            <ChevronLeft aria-hidden />
          </Button>
          <p className="min-w-32 text-center text-sm font-semibold tabular-nums text-ink" aria-live="polite">
            {pages ? fr.pdf.pageOf(page, pages) : fr.pdf.loading}
          </p>
          <Button variant="outline" size="icon" onClick={() => setPage((p) => (pages ? Math.min(pages, p + 1) : p + 1))} disabled={pages !== null && page >= pages} aria-label={fr.pdf.next}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setScale((s) => Math.max(0.6, +(s - 0.2).toFixed(1)))} aria-label={fr.pdf.zoomOut}>
            <ZoomOut aria-hidden />
          </Button>
          <span className="w-12 text-center text-sm tabular-nums text-muted">{Math.round(scale * 100)} %</span>
          <Button variant="ghost" size="icon" onClick={() => setScale((s) => Math.min(2.6, +(s + 0.2).toFixed(1)))} aria-label={fr.pdf.zoomIn}>
            <ZoomIn aria-hidden />
          </Button>
        </div>
      </div>
      <div ref={box} className="scrollbar-thin min-h-[50vh] overflow-auto rounded-xl border border-border bg-bg-subtle p-2">
        <Document
          file={url}
          options={options}
          onLoadSuccess={(doc) => {
            setPages(doc.numPages)
            setPage((p) => Math.min(p, doc.numPages))
          }}
          onLoadError={() => setFailed(true)}
          loading={<Skeleton className="mx-auto h-[60vh] w-full max-w-2xl" />}
          error={<p className="py-10 text-center text-ink-2">{fr.pdf.error}</p>}
        >
          <Page
            pageNumber={page}
            width={Math.floor((width - 16) * scale)}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            loading={<Skeleton className="mx-auto h-[60vh] w-full max-w-2xl" />}
            className="mx-auto w-fit shadow-md"
          />
        </Document>
      </div>
    </div>
  )
}
