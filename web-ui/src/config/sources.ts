import { fr } from '@/i18n/fr'

/**
 * Sources officielles proposées quand aucune preuve n'est trouvée.
 * Seules les adresses vérifiées ont un lien ; compléter `url` après vérification (ex. site du Journal officiel).
 * NATLEX : https://www.ilo.org/natlex redirige vers https://natlex.ilo.org/ (vérifié le 18/12/2026).
 */
export interface OfficialSource {
  label: string
  url?: string
}

export const OFFICIAL_SOURCES: OfficialSource[] = [
  { label: fr.sources.jo },
  { label: fr.sources.natlex, url: 'https://natlex.ilo.org/' },
  { label: fr.sources.inspection },
]
