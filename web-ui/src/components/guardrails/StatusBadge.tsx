import { BadgeCheck, CircleHelp, FlaskConical, Link2, Link2Off, OctagonAlert, ScanText, Search } from 'lucide-react'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'

export type BadgeKind =
  | 'possibly_repealed'
  | 'repealed'
  | 'to_verify'
  | 'verified'
  | 'demo'
  | 'ocr'
  | 'retrieved'
  | 'related'
  | 'linkVerified'
  | 'linkToVerify'

const TONES = {
  crit: 'border-crit-border bg-crit-bg text-crit',
  warn: 'border-warn-border bg-warn-bg text-warn',
  ok: 'border-ok-border bg-ok-bg text-ok',
  neutral: 'border-border bg-surface-2 text-ink-2',
  primary: 'border-primary-soft-2 bg-primary-soft text-primary',
} as const

const KINDS: Record<BadgeKind, { tone: keyof typeof TONES; icon: typeof Search }> = {
  possibly_repealed: { tone: 'crit', icon: OctagonAlert },
  repealed: { tone: 'crit', icon: OctagonAlert },
  to_verify: { tone: 'warn', icon: CircleHelp },
  verified: { tone: 'ok', icon: BadgeCheck },
  demo: { tone: 'warn', icon: FlaskConical },
  ocr: { tone: 'warn', icon: ScanText },
  retrieved: { tone: 'primary', icon: Search },
  related: { tone: 'neutral', icon: Link2 },
  linkVerified: { tone: 'ok', icon: BadgeCheck },
  linkToVerify: { tone: 'warn', icon: Link2Off },
}

/** Badge de statut : toujours un texte et une icône, jamais la couleur seule. */
export function StatusBadge({ kind, label, className }: { kind: BadgeKind; label?: string; className?: string }) {
  const { tone, icon: Icon } = KINDS[kind]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.8rem] font-semibold leading-5 whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden strokeWidth={2.4} />
      {label ?? fr.status[kind] ?? kind}
    </span>
  )
}

/** Badge du statut d'un article. */
export function articleStatusKind(status: string | null | undefined): BadgeKind {
  if (status === 'possibly_repealed' || status === 'repealed' || status === 'verified' || status === 'demo') return status
  return 'to_verify'
}
