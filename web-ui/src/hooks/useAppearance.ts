import { useEffect } from 'react'
import { useMediaQuery, useReducedMotion } from './useMotion'
import { useUi } from '@/store/ui'

/** Applique thème, taille du texte et préférence de mouvement à l'élément <html>. */
export function useAppearance() {
  const theme = useUi((s) => s.theme)
  const textSize = useUi((s) => s.textSize)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const reduced = useReducedMotion()
  useEffect(() => {
    const root = document.documentElement
    const dark = theme === 'dark' || (theme === 'system' && systemDark)
    root.classList.toggle('dark', dark)
    root.style.colorScheme = dark ? 'dark' : 'light'
    root.dataset.textSize = textSize
    root.dataset.motion = reduced ? 'reduced' : 'full'
  }, [theme, textSize, systemDark, reduced])
}
