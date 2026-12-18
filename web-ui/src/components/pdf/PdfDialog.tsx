import { ExternalLink, ScanText } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { fr } from '@/i18n/fr'
import { api } from '@/lib/api'
import { useUi } from '@/store/ui'
import { useViewers } from '@/store/viewers'

const PdfViewer = lazy(() => import('./PdfViewer'))

/** Fenêtre « Voir dans le texte » : PDF source ouvert à la page de l'article. */
export function PdfDialog() {
  const target = useViewers((s) => s.pdf)
  const close = useViewers((s) => s.closePdf)
  const offline = useUi((s) => s.offline)
  const url = target ? api.pdfUrl(target.documentId) : ''
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent wide className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{target ? fr.pdf.title(target.documentTitle, target.page) : ''}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {target?.ocr && (
              <span className="inline-flex items-center gap-1.5 text-warn">
                <ScanText className="size-4" aria-hidden />
                {fr.pdf.scanned}
              </span>
            )}
            {!offline && target && (
              <a href={`${url}#page=${target.page ?? 1}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold">
                {fr.pdf.openNew}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </DialogDescription>
        </DialogHeader>
        {target &&
          (offline ? (
            <p className="py-10 text-center text-ink-2">{fr.pdf.offline}</p>
          ) : (
            <Suspense fallback={<Skeleton className="h-[60vh] w-full" />}>
              <PdfViewer url={url} initialPage={target.page ?? 1} />
            </Suspense>
          ))}
      </DialogContent>
    </Dialog>
  )
}
