import { PHOTOS } from '@/config/photos'
import { cn } from '@/lib/utils'

/** Photo réelle responsive (WebP en plusieurs tailles, srcset), chargement paresseux par défaut. */
export function Photo({ slug, sizes, className, eager = false, credit = true }: { slug: string; sizes: string; className?: string; eager?: boolean; credit?: boolean }) {
  const p = PHOTOS[slug]
  if (!p) return null
  const srcSet = p.widths.map((w) => `/images/${p.slug}-${w}.webp ${w}w`).join(', ')
  return (
    <figure className={cn('relative overflow-hidden', className)}>
      <img
        src={`/images/${p.slug}-960.webp`}
        srcSet={srcSet}
        sizes={sizes}
        alt={p.alt}
        width={p.width}
        height={p.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
        className="h-full w-full object-cover"
        style={{ objectPosition: p.focal === 'top' ? 'center 25%' : 'center' }}
      />
      {credit && (
        <figcaption className="absolute bottom-1.5 right-2 rounded bg-[#0b1322]/60 px-1.5 py-0.5 text-[0.7rem] text-white">
          Photo : {p.author} / {p.site}
        </figcaption>
      )}
    </figure>
  )
}
