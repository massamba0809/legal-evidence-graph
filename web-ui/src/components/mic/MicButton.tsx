import { Mic, Square } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import { useReducedMotion } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'

/**
 * Micro : bouton rond encerclé (≥ 64 px), l'élément le plus visible de la barre d'action.
 * Pendant l'écoute, des anneaux concentriques pulsent au rythme du volume (AnalyserNode).
 */
export function MicButton({
  listening,
  supported,
  level,
  onToggle,
  disabled,
}: {
  listening: boolean
  supported: boolean
  level: number
  onToggle: () => void
  disabled?: boolean
}) {
  const reduced = useReducedMotion()
  const label = listening ? fr.mic.stop : fr.mic.start
  const button = (
    <button
      type="button"
      onClick={supported ? onToggle : undefined}
      aria-pressed={listening}
      aria-label={`${label} (${fr.mic.shortcut})`}
      aria-disabled={!supported || disabled}
      className={cn(
        'relative z-10 inline-flex size-16 items-center justify-center rounded-full border-4 shadow-[0_6px_20px_rgb(11_93_59_/_0.28)] transition-[transform,background-color] duration-150 sm:size-[4.25rem]',
        listening ? 'border-primary-soft-2 bg-crit text-white' : 'border-primary-soft-2 bg-primary text-primary-fg hover:bg-primary-hover active:scale-95',
        (!supported || disabled) && 'cursor-not-allowed border-border bg-surface-2 text-muted shadow-none hover:bg-surface-2',
      )}
    >
      {listening ? <Square className="size-6 fill-current" aria-hidden /> : <Mic className="size-7" aria-hidden strokeWidth={2.2} />}
    </button>
  )
  return (
    <div className="relative inline-flex size-16 items-center justify-center sm:size-[4.25rem]">
      {listening && !reduced && (
        <>
          <span aria-hidden className="absolute inset-0 rounded-full bg-primary/25" style={{ transform: `scale(${1.15 + level * 0.9})`, transition: 'transform 90ms linear' }} />
          <span aria-hidden className="absolute inset-0 rounded-full bg-primary/15" style={{ transform: `scale(${1.35 + level * 1.4})`, transition: 'transform 120ms linear' }} />
          <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-primary/40" />
        </>
      )}
      {listening && reduced && <span aria-hidden className="absolute -inset-2 rounded-full border-2 border-primary" />}
      {supported ? button : <Tooltip content={fr.mic.unsupported}>{button}</Tooltip>}
    </div>
  )
}
