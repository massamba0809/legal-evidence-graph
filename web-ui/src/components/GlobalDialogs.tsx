import { lazy, Suspense } from 'react'
import { useUi } from '@/store/ui'
import { useViewers } from '@/store/viewers'

const PdfDialog = lazy(() => import('@/components/pdf/PdfDialog').then((m) => ({ default: m.PdfDialog })))
const ArticleDialog = lazy(() => import('@/components/answer/ArticleDialog').then((m) => ({ default: m.ArticleDialog })))
const SettingsDialog = lazy(() => import('@/components/settings/SettingsDialog').then((m) => ({ default: m.SettingsDialog })))
const ReportDialog = lazy(() => import('@/components/report/ReportDialog').then((m) => ({ default: m.ReportDialog })))

/** Fenêtres partagées, chargées seulement à leur première ouverture. */
export function GlobalDialogs() {
  const pdf = useViewers((s) => s.pdf !== null)
  const article = useViewers((s) => s.article !== null)
  const report = useViewers((s) => s.report !== null)
  const settings = useUi((s) => s.settingsOpen)
  return (
    <Suspense fallback={null}>
      {pdf && <PdfDialog />}
      {article && <ArticleDialog />}
      {settings && <SettingsDialog />}
      {report && <ReportDialog />}
    </Suspense>
  )
}
