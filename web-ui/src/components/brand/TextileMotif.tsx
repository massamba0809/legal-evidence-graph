import { cn } from '@/lib/utils'

/**
 * Motif géométrique en filigrane, inspiré des textiles ouest-africains (losanges, chevrons, points),
 * dessin original. Opacité ≤ 6 % (variable --motif-opacity).
 */
export function TextileMotif({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={cn('pointer-events-none absolute inset-0 h-full w-full text-primary', className)} style={{ opacity: 'var(--motif-opacity)' }}>
      <defs>
        <pattern id="tissage" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M28 4 L52 28 L28 52 L4 28 Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M28 14 L42 28 L28 42 L14 28 Z" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M0 0 L8 8 M56 0 L48 8 M0 56 L8 48 M56 56 L48 48" stroke="currentColor" strokeWidth="1.4" />
          <path d="M22 28 L28 22 L34 28 L28 34 Z" fill="currentColor" />
          <circle cx="28" cy="0" r="1.6" fill="currentColor" />
          <circle cx="0" cy="28" r="1.6" fill="currentColor" />
          <circle cx="56" cy="28" r="1.6" fill="currentColor" />
          <circle cx="28" cy="56" r="1.6" fill="currentColor" />
          <path d="M10 28 l4 -3 v6 z M46 28 l-4 -3 v6 z" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#tissage)" />
    </svg>
  )
}
