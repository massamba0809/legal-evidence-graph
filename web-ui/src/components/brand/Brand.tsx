import { Link } from 'wouter'
import { LOGO_ALT, LOGO_URL } from '@/config/env'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'

/** Marque : emplacement de logo institutionnel (vide par défaut) + nom et sous-titre. Aucun emblème officiel. */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex min-h-11 items-center gap-3 rounded-lg text-ink no-underline">
      {LOGO_URL ? (
        <img src={LOGO_URL} alt={LOGO_ALT} className="h-10 w-auto" />
      ) : (
        <span data-logo-slot aria-hidden className="hidden" />
      )}
      <GraphMark className="hidden size-9 shrink-0 sm:block" />
      <span className="flex flex-col leading-tight">
        <span className="whitespace-nowrap text-[0.98rem] font-bold tracking-[0.01em] text-ink group-hover:text-primary sm:text-[1.05rem]">{fr.app.name}</span>
        {!compact && <span className="hidden text-[0.8rem] text-muted sm:block">{fr.app.subtitle}</span>}
        <span className="sr-only"> — {fr.nav.home}</span>
      </span>
    </Link>
  )
}

/** Pictogramme du produit : trois articles reliés autour d'un document (pas un emblème officiel). */
export function GraphMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('text-primary', className)} aria-hidden>
      <rect x="1" y="1" width="38" height="38" rx="10" className="fill-primary-soft stroke-primary-soft-2" strokeWidth="1.5" />
      <path d="M12 13 L28 13 M12 13 L20 28 M28 13 L20 28" className="stroke-primary" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <circle cx="12" cy="13" r="3.6" className="fill-surface stroke-primary" strokeWidth="1.8" />
      <circle cx="28" cy="13" r="3.6" className="fill-surface stroke-primary" strokeWidth="1.8" />
      <rect x="16" y="24.5" width="8" height="9" rx="1.5" className="fill-primary" />
      <path d="M17.8 27.5h4.4M17.8 30h3" className="stroke-primary-fg" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  )
}
