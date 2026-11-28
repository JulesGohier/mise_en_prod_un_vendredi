/**
 * CL-27 : sur le panneau, ni menu du clic droit, ni sélection de texte, ni glisser d'image.
 * Les raccourcis du système restent sous la surveillance de l'arbitre (pas de code ici).
 * Les champs de saisie (prénom de l'accueil) gardent leur sélection.
 *
 * Complété en CSS par `user-select: none` sur l'écran joueur (classe `.ecran-joueur`).
 */

/** événements bloqués sur l'écran joueur */
export const EVENEMENTS_BLOQUES = ['contextmenu', 'selectstart', 'dragstart'] as const

const CHAMPS = new Set(['INPUT', 'TEXTAREA'])

function bloquer(ev: Event) {
  const cible = ev.target as { tagName?: string } | null
  if (ev.type === 'selectstart' && cible?.tagName && CHAMPS.has(cible.tagName.toUpperCase())) return
  ev.preventDefault()
}

/** pose la protection sur un élément (ou le document) ; renvoie de quoi l'enlever */
export function proteger(cible: EventTarget): () => void {
  for (const t of EVENEMENTS_BLOQUES) cible.addEventListener(t, bloquer)
  return () => { for (const t of EVENEMENTS_BLOQUES) cible.removeEventListener(t, bloquer) }
}
