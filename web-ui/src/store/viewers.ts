import { create } from 'zustand'
import type { Evidence } from '@/types/api'

export interface PdfTarget {
  documentId: string
  documentTitle: string
  page: number | null
  ocr?: boolean
}

interface ViewerState {
  pdf: PdfTarget | null
  article: { articleId: string; evidence?: Evidence } | null
  report: { question: string; messageId: string } | null
  openPdf: (target: PdfTarget) => void
  closePdf: () => void
  openArticle: (articleId: string, evidence?: Evidence) => void
  closeArticle: () => void
  openReport: (question: string, messageId: string) => void
  closeReport: () => void
}

/** Fenêtres partagées (visionneuse PDF, fiche d'article, signalement), ouvertes depuis n'importe quelle carte. */
export const useViewers = create<ViewerState>()((set) => ({
  pdf: null,
  article: null,
  report: null,
  openPdf: (pdf) => set({ pdf }),
  closePdf: () => set({ pdf: null }),
  openArticle: (articleId, evidence) => set({ article: { articleId, evidence } }),
  closeArticle: () => set({ article: null }),
  openReport: (question, messageId) => set({ report: { question, messageId } }),
  closeReport: () => set({ report: null }),
}))
