/** Configuration publique (variables VITE_*). Aucun secret : tout ceci est visible dans le navigateur. */
const env = import.meta.env

export const API_BASE: string = (env.VITE_API_BASE ?? '').replace(/\/$/, '')
/** Mode hors ligne imposé à la compilation (`vite --mode offline`). Peut aussi être activé dans les réglages. */
export const OFFLINE_BUILD: boolean = env.VITE_OFFLINE === 'true'
/** Emplacement de logo configurable, vide par défaut : seul le ministère peut fournir ses emblèmes. */
export const LOGO_URL: string = env.VITE_LOGO_URL ?? ''
export const LOGO_ALT: string = env.VITE_LOGO_ALT ?? ''
export const REPORT_EMAIL: string = env.VITE_REPORT_EMAIL ?? ''
