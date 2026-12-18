import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Section titrée d'un dossier de réponse (pas une bulle de discussion). */
export function Section({ title, icon, children, className, aside }: { title: string; icon?: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[0.8rem] font-bold uppercase tracking-[0.08em] text-ink-2 [&_svg]:size-4 [&_svg]:text-primary">
          {icon}
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  )
}
