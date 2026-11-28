/**
 * Planches du bac à sable : tous les composants du catalogue rangés dans des grilles pleines,
 * à leur emprise réelle, le plus grand d'abord. Les cases qui restent vides sont comblées par
 * des composants d'une case déjà montrés (`doublon`), pour que chaque planche soit un vrai
 * panneau plein.
 */
import { cases, ranger, type Emprise } from './grille.ts'

export interface Piece { tag: string; emprise: Emprise }
export interface PiecePlacee extends Piece { col: number; row: number; doublon: boolean }

export function planches(pieces: readonly Piece[], cols: number, rows: number): PiecePlacee[][] {
  let restant = [...pieces].sort((a, b) => cases(b.emprise) - cases(a.emprise))
  const simples = pieces.filter((p) => p.emprise === '1')
  const resultat: PiecePlacee[][] = []
  while (restant.length) {
    const essai: Emprise[] = [...restant.map((p) => p.emprise), ...Array<Emprise>(cols * rows).fill('1')]
    const pos = ranger(essai, cols, rows)
    const planche: PiecePlacee[] = []
    const reste: Piece[] = []
    restant.forEach((p, i) => {
      const q = pos[i]
      if (q) planche.push({ ...p, ...q, doublon: false })
      else reste.push(p)
    })
    if (!planche.length) break // aucune pièce restante ne tient dans cette grille
    let k = 0
    for (let j = restant.length; j < essai.length && simples.length; j++) {
      const q = pos[j]
      if (q) planche.push({ ...simples[k++ % simples.length], ...q, doublon: true })
    }
    resultat.push(planche)
    restant = reste
  }
  return resultat
}
