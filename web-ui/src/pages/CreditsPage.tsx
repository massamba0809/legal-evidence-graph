import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Link } from 'wouter'
import { PHOTOS } from '@/config/photos'
import { fr } from '@/i18n/fr'

export default function CreditsPage() {
  return (
    <div className="h-dvh overflow-y-auto bg-bg">
      <div className="lisere" aria-hidden />
      <main id="contenu" className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-semibold">
          <ArrowLeft className="size-4" aria-hidden />
          {fr.nav.home}
        </Link>
        <h1 className="text-3xl font-bold text-ink">{fr.nav.credits}</h1>
        <p className="text-ink-2">
          Photographies réelles issues d’Unsplash et de Pexels, sous leur licence respective. Les personnes visibles ne sont associées à aucune situation juridique.
        </p>
        <ul className="space-y-4">
          {Object.values(PHOTOS).map((p) => (
            <li key={p.slug} className="card flex flex-col gap-3 overflow-hidden sm:flex-row">
              <img src={`/images/${p.slug}-480.webp`} alt="" loading="lazy" width={480} height={320} className="aspect-[3/2] w-full object-cover sm:w-56" />
              <div className="space-y-1 p-4 pt-0 text-sm sm:pt-4">
                <p className="text-ink">{p.alt}</p>
                <p className="text-ink-2">
                  Photo : <a href={p.author_url} target="_blank" rel="noopener noreferrer">{p.author}</a> · {p.site} · {p.location}
                </p>
                <p className="flex flex-wrap gap-x-4">
                  <a href={p.photo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
                    Page de la photo <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                  <a href={p.license_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
                    {p.license} <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
