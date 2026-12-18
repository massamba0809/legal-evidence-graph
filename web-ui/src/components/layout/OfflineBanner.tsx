import { WifiOff } from 'lucide-react'
import { fr } from '@/i18n/fr'
import { useUi } from '@/store/ui'

/** Mode hors ligne : toujours signalé clairement. */
export function OfflineBanner() {
  const offline = useUi((s) => s.offline)
  if (!offline) return null
  return (
    <div role="status" className="no-print flex items-center justify-center gap-2 bg-warn-bg px-4 py-2 text-center text-sm font-semibold text-warn">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {fr.health.offlineBanner}
    </div>
  )
}
