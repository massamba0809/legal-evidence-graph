import { RotateCcw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fr } from '@/i18n/fr'
import { describeError } from '@/lib/errors'
import { RECORDED_QUESTIONS } from '@/lib/mock'

/** Erreur réseau ou API : toujours un message humain et une action possible. */
export function ErrorPanel({
  kind,
  message,
  offline,
  onRetry,
  onUseOffline,
  onAsk,
}: {
  kind: string
  message: string
  offline: boolean
  onRetry: () => void
  onUseOffline?: () => void
  onAsk?: (q: string) => void
}) {
  if (kind === 'not_found' && message === 'offline_unknown') {
    return (
      <div className="card space-y-3 p-4 sm:p-5" role="status">
        <p className="font-semibold text-ink">{fr.health.offlineOnlyRecorded}</p>
        <div className="flex flex-col gap-2">
          {Object.values(RECORDED_QUESTIONS).map((q) => (
            <Button key={q} variant="outline" className="h-auto justify-start whitespace-normal py-2 text-left" onClick={() => onAsk?.(q)}>
              {q}
            </Button>
          ))}
        </div>
      </div>
    )
  }
  const { title, body } = describeError(kind, kind === 'server' ? message : '')
  return (
    <div className="card space-y-3 border-border-strong p-4 sm:p-5" role="alert">
      <div className="flex items-start gap-3">
        <WifiOff className="mt-0.5 size-6 shrink-0 text-muted" aria-hidden />
        <div>
          <p className="font-semibold text-ink">{title}</p>
          <p className="mt-1 text-[0.95rem] text-ink-2">{body}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>
          <RotateCcw aria-hidden />
          {fr.errors.retry}
        </Button>
        {!offline && onUseOffline && (kind === 'unreachable' || kind === 'timeout') && (
          <Button variant="outline" onClick={onUseOffline}>
            {fr.errors.useOffline}
          </Button>
        )}
      </div>
    </div>
  )
}
