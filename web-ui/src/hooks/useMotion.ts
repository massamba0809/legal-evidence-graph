import { useEffect, useState } from 'react'
import { useUi } from '@/store/ui'

export function useMediaQuery(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false)
  const [matches, setMatches] = useState(get)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

/** Mouvement réduit : préférence du système OU réglage de l'application. */
export function useReducedMotion(): boolean {
  const system = useMediaQuery('(prefers-reduced-motion: reduce)')
  const setting = useUi((s) => s.motion)
  return system || setting === 'reduced'
}

export const useIsDesktop = () => useMediaQuery('(min-width: 1280px)')
export const useIsTablet = () => useMediaQuery('(min-width: 768px)')
