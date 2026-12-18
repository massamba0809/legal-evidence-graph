import { Link } from 'wouter'
import { TextileMotif } from '@/components/brand/TextileMotif'
import { fr } from '@/i18n/fr'

export default function NotFoundPage() {
  return (
    <main id="contenu" className="relative grid h-dvh place-items-center bg-bg p-6">
      <TextileMotif />
      <div className="relative max-w-md space-y-3 text-center">
        <h1 className="text-2xl font-bold text-ink">{fr.errors.notFoundTitle}</h1>
        <p className="text-ink-2">{fr.errors.notFoundBody}</p>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold">
          {fr.nav.home}
        </Link>
      </div>
    </main>
  )
}
