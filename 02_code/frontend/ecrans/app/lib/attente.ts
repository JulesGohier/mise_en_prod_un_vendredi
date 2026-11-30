/**
 * Attente de l'état final (REGLES.md § 4, décision du 30 nov. 2026) : sur les composants à plusieurs clics
 * (compteur, potar, levier, vanne, curseur, manivelle, sélecteur, diodes, micro-interrupteurs, matrice,
 * mixage : clé `settle` de config/catalogue.json), un clic ne part pas au serveur. L'écran garde le dernier
 * état, et ne l'envoie qu'une fois la plaque laissée `attenteMs` sans contact : les étapes intermédiaires
 * (une diode passée par la mauvaise couleur, un compteur qui monte un cran de trop) ne coûtent jamais
 * d'erreur. Les diodes partent une par une, la dernière couleur de chacune : le serveur juge une diode à la fois.
 *
 * Fonctions pures sur un objet simple, comme lib/retenue.ts : useJeu les branche sur les minuteries.
 */
export type Payload = Record<string, unknown>

/** les états en attente d'une plaque, dans l'ordre de leur premier geste */
export type Attente = Map<string, Map<string, Payload>>

export const creerAttente = (): Attente => new Map()

/** ce qu'un nouvel état remplace : la même diode (25), sinon tout l'état précédent */
const cle = (composant: string, p: Payload): string => (composant === 'MpDiodes' ? `diode ${String(p.index)}` : 'etat')

/** un geste fini sur une plaque à attendre : son état remplace le précédent */
export function garder(a: Attente, module: string, composant: string, p: Payload): void {
  let etats = a.get(module)
  if (!etats) a.set(module, (etats = new Map()))
  etats.set(cle(composant, p), p)
}

/** l'attente est finie : les états à envoyer, dans l'ordre (la plaque n'attend plus rien) */
export function prendre(a: Attente, module: string): Payload[] {
  const etats = a.get(module)
  a.delete(module)
  return etats ? [...etats.values()] : []
}
