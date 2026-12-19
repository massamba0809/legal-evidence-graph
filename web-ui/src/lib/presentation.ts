/**
 * Présentation selon le profil : le moteur reste la source de vérité, seul l'affichage change.
 *
 *  - noms de modèles et de détecteurs de sécurité : jamais affichés, quel que soit le profil ;
 *  - profil Particulier : identifiants internes rendus lisibles (« Code du travail 2026, art. 241 »),
 *    statuts bruts traduits, limites techniques retirées (elles sont déjà couvertes par les alertes).
 */
import { DOCUMENTS } from '@/config/documents'
import { fr } from '@/i18n/fr'
import { articleNumberFromId, docShort } from './format'

/** Détecteurs de sécurité et modèles connus ; les noms passés en paramètre (modèle de la réponse) s'y ajoutent. */
const TECHNICAL_NAMES = [
  /\b(?:meta-llama\/)?Llama[- ]?Guard(?:[- ]?\d+)?(?:-\d+B)?\b/gi,
  /\b(?:meta-llama\/)?(?:Llama[- ]?)?Prompt[- ]?Guard(?:[- ]?\d+)?(?:-\d+M)?\b/gi,
  /\bMuse[- ]Glimmer(?:[- ]?\d+B)?\b/gi,
]

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Remplace les noms de modèles et de détecteurs par une désignation générique. */
export function redactTechnicalNames(text: string, extraNames: (string | null | undefined)[] = []): string {
  let out = text
  for (const re of TECHNICAL_NAMES) out = out.replace(re, fr.presentation.detector)
  for (const name of extraNames) {
    if (name && name.trim().length > 2) out = out.replace(new RegExp(`\\b${escapeRe(name.trim())}\\b`, 'gi'), fr.presentation.model)
  }
  return out
}

const RAW_STATUS: Record<string, string> = {
  to_verify: fr.status.to_verify ?? 'Statut à vérifier',
  possibly_repealed: fr.status.possibly_repealed ?? 'Possiblement abrogé',
  repealed: fr.status.repealed ?? 'Abrogé',
  json_fallback: '',
  verified: fr.status.verified ?? '',
}

/** « CODE_TRAVAIL_2026_ARTICLE_241 » -> « Code du travail 2026, art. 241 » ; « CODE_TRAVAIL_1997 » -> « Code du travail 1997 ». */
export function humanizeIds(text: string): string {
  return text
    .replace(/\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*?)(?:_T\d+)?_ARTICLE_[A-Z]*\d+(?:_BIS)?\b/g, (id: string, doc: string) => {
      const n = articleNumberFromId(id)
      return n ? `${docShort(doc)}, art. ${n}` : docShort(doc)
    })
    .replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (id) => (DOCUMENTS[id] ? docShort(id) : id))
    .replace(/\b(to_verify|possibly_repealed|repealed|json_fallback|verified)\b/g, (s) => RAW_STATUS[s] ?? s)
}

/**
 * Limites du moteur montrées au Particulier : sans les éléments techniques ni ceux déjà couverts
 * par les alertes (abrogation, statut, numérisation, liens, IA indisponible, avertissement juridique).
 */
const COVERED_OR_TECHNICAL =
  /g[ée]n[ée]ration|\bIA\b|abrog|statut|OCR|reconnaissance optique|num[ée]ris|scann|relations?\b|liens?\b|BM25|score|embedding|lexical|s[ée]curit[ée]|regex|Neo4j|graphe|mod[eè]le|LLM|avocat|professionnel du droit|conseil juridique|ne remplace pas|termes absents|mots absents|aucun article pertinent/i

export function citizenLimitations(items: string[]): string[] {
  return [...new Set(items.map((l) => humanizeIds(l).trim()))].filter((l) => l && !COVERED_OR_TECHNICAL.test(l))
}

/** Notice de sécurité « mode restreint » : le contrôle approfondi est indisponible (génération désactivée). */
export function isRestrictedNotice(text: string): boolean {
  return /approfondi\w*[^.]*indisponible|indisponible[^.]*approfondi|contr[ôo]le de s[ée]curit[ée][^.]*indisponible/i.test(text)
}
