/**
 * Retenue du verdict (REGLES.md § 4, décision du 30 nov. 2026) : pour qu'une réussite soit voulue
 * et pas trouvée au hasard, l'écran de celui qui agit ne montre pas tout de suite le résultat
 * d'un geste. Pendant le geste, puis `verdictMs` après le dernier, la plaque touchée a son voyant
 * orange, et les messages qui trahiraient le résultat (voyant, coches de l'ordre, déploiement,
 * pénalités, bulles) sont mis de côté, puis appliqués d'un coup, dans l'ordre, avec leur heure
 * de réception. Les coéquipiers, eux, voient tout tout de suite.
 *
 * Fonctions pures sur un objet simple, comme lib/etat.ts : useJeu les branche sur la connexion.
 */
import type { ServerMessage } from '../types/contrat.ts'

/** les messages qui trahiraient le résultat d'un geste */
const TRAHISSENT: ReadonlySet<ServerMessage['type']> = new Set(['status', 'order', 'progress', 'feedback'])

export interface MessageRetenu { m: ServerMessage; recu: number }

export interface Retenue {
  /** plaques sous le doigt (ou sous une touche) : geste commencé, pas fini */
  gestes: Set<string>
  /** plaques au voyant orange : touchées depuis la dernière libération */
  enCours: Set<string>
  /** fin de l'attente qui suit le dernier geste (heure locale, en ms) */
  jusqua: number
  /** messages mis de côté, dans leur ordre d'arrivée */
  file: MessageRetenu[]
}

export const creerRetenue = (): Retenue => ({ gestes: new Set(), enCours: new Set(), jusqua: 0, file: [] })

/** l'écran retient-il le verdict ? Tant qu'un geste dure, puis jusqu'à `jusqua` */
export const retient = (r: Retenue, maintenant: number): boolean => r.gestes.size > 0 || maintenant < r.jusqua

/** début d'un geste sur une plaque : voyant orange */
export function debutGeste(r: Retenue, module: string): void {
  r.gestes.add(module)
  r.enCours.add(module)
}

/** fin d'un geste (doigt levé, touche relâchée, action envoyée) : l'attente repart de maintenant */
export function finGeste(r: Retenue, module: string, maintenant: number, verdictMs: number): void {
  r.gestes.delete(module)
  r.enCours.add(module)
  r.jusqua = Math.max(r.jusqua, maintenant + verdictMs)
}

/**
 * Un message arrive : true s'il est mis de côté. Le gel de l'anti-matraquage passe toujours (le
 * panneau doit se figer tout de suite), comme tout ce qui ne dit rien du résultat d'un geste.
 */
export function mettreDeCote(r: Retenue, m: ServerMessage, maintenant: number): boolean {
  if (!retient(r, maintenant) || !TRAHISSENT.has(m.type)) return false
  if (m.type === 'feedback' && m.kind === 'freeze') return false
  r.file.push({ m, recu: maintenant })
  return true
}

/** l'attente est finie : la file à appliquer (vidée), et plus aucun voyant orange ; null sinon */
export function liberer(r: Retenue, maintenant: number): MessageRetenu[] | null {
  if (retient(r, maintenant)) return null
  const f = r.file
  r.file = []
  r.enCours.clear()
  return f
}

/**
 * Tout rendre tout de suite : un message qui ne peut pas attendre arrive (nouveau panneau, nouvelle
 * étape, gel, pause…). La file est appliquée avant lui, et la retenue repart de zéro.
 */
export function vider(r: Retenue): MessageRetenu[] {
  const f = r.file
  r.file = []
  r.enCours.clear()
  r.gestes.clear()
  r.jusqua = 0
  return f
}
