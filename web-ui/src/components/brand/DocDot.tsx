import type { CSSProperties } from 'react'
import { documentMeta } from '@/config/documents'
import { cn } from '@/lib/utils'

/** Pastille de couleur du document (repère visuel, toujours accompagné du nom du document). */
export function DocDot({ documentId, className }: { documentId: string; className?: string }) {
  const meta = documentMeta(documentId)
  return (
    <span
      aria-hidden
      style={{ '--doc': meta.color, '--doc-dark': meta.darkColor } as CSSProperties}
      className={cn('inline-block size-2.5 shrink-0 rounded-full bg-[var(--doc)] dark:bg-[var(--doc-dark)]', className)}
    />
  )
}
