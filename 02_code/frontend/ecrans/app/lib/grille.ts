/**
 * Placement des plaques dans la grille du panneau (SPEC_COMPOSANTS.md § Tailles, grille).
 *
 * Le serveur donne la case en haut à gauche de chaque plaque (`col`, `row`, à partir de 1) ;
 * l'emprise vient du catalogue de mise-en-prod-ui : 1 case, 2 cases l'une au-dessus de
 * l'autre ('2v'), ou un bloc 2 × 2. Le panneau en déduit la zone de grille CSS.
 * En jeu (REGLES.md § 3, grille fixe de 5 × 4) : toutes les plaques tiennent sur 1 case
 * (`uneCase`), et les cases libres reçoivent des plaques vides (`casesLibres`).
 */

/** même type que `Footprint` du catalogue de mise-en-prod-ui */
export type Emprise = '1' | '2v' | '2x2'

export const ETENDUE: Record<Emprise, { cols: number; rows: number }> = {
  '1': { cols: 1, rows: 1 },
  '2v': { cols: 1, rows: 2 },
  '2x2': { cols: 2, rows: 2 },
}

export interface Place { id: string; col: number; row: number; cols: number; rows: number; zone: string }

/**
 * Zones de grille de chaque plaque, et les erreurs du message `panel` (composant inconnu,
 * plaque hors de la grille, plaques qui se chevauchent). Une plaque fautive est quand même
 * placée (au mieux) : l'écran reste jouable et l'erreur part dans la console.
 */
export function placer(
  modules: readonly { id: string; component: string; col: number; row: number }[],
  cols: number, rows: number,
  empriseDe: (component: string) => Emprise | undefined,
  /** toutes les plaques sur 1 case, quelle que soit leur emprise (le cas du jeu) */
  uneCase = false,
): { places: Place[]; erreurs: string[] } {
  const erreurs: string[] = []
  const prise = new Map<string, string>()
  const places = modules.map((m) => {
    const connue = empriseDe(m.component)
    const emprise = connue && uneCase ? '1' : connue
    if (!emprise) erreurs.push(`${m.id} : composant inconnu ${m.component}`)
    const e = ETENDUE[emprise ?? '1']
    const col = Math.max(1, Math.min(cols, Math.trunc(m.col) || 1))
    const row = Math.max(1, Math.min(rows, Math.trunc(m.row) || 1))
    if (col !== m.col || row !== m.row || col + e.cols - 1 > cols || row + e.rows - 1 > rows) {
      erreurs.push(`${m.id} : ${m.component} (${emprise ?? '?'}) en col ${m.col}, ligne ${m.row} sort de la grille ${cols} × ${rows}`)
    }
    const c = Math.min(e.cols, cols - col + 1), r = Math.min(e.rows, rows - row + 1)
    for (let y = row; y < row + r; y++) {
      for (let x = col; x < col + c; x++) {
        const k = `${x},${y}`
        const deja = prise.get(k)
        if (deja) erreurs.push(`${m.id} chevauche ${deja} en col ${x}, ligne ${y}`)
        else prise.set(k, m.id)
      }
    }
    return { id: m.id, col, row, cols: c, rows: r, zone: `${row} / ${col} / span ${r} / span ${c}` }
  })
  return { places, erreurs }
}

/**
 * Range des emprises dans une grille vide, dans l'ordre donné (le plus grand d'abord donne le
 * meilleur remplissage) : chaque pièce prend la première place libre, ligne par ligne, ou une
 * place tirée par `hasard` s'il est fourni. Renvoie null pour une pièce qui ne tient plus.
 * Sert au faux serveur et au bac à sable ; le vrai tirage est celui du serveur (lot L2).
 */
export function ranger(emprises: readonly Emprise[], cols: number, rows: number, hasard?: () => number): ({ col: number; row: number } | null)[] {
  const libre = Array.from({ length: rows }, () => Array<boolean>(cols).fill(true))
  const tient = (col: number, row: number, e: { cols: number; rows: number }) => {
    if (col + e.cols - 1 > cols || row + e.rows - 1 > rows) return false
    for (let y = row; y < row + e.rows; y++) for (let x = col; x < col + e.cols; x++) if (!libre[y - 1][x - 1]) return false
    return true
  }
  return emprises.map((em) => {
    const e = ETENDUE[em]
    const possibles: { col: number; row: number }[] = []
    for (let row = 1; row <= rows; row++) for (let col = 1; col <= cols; col++) if (tient(col, row, e)) possibles.push({ col, row })
    if (!possibles.length) return null
    const p = hasard ? possibles[Math.floor(hasard() * possibles.length)] : possibles[0]
    for (let y = p.row; y < p.row + e.rows; y++) for (let x = p.col; x < p.col + e.cols; x++) libre[y - 1][x - 1] = false
    return p
  })
}

/** les cases que n'occupe aucune plaque, ligne par ligne */
export function casesLibres(places: readonly Place[], cols: number, rows: number): { col: number; row: number }[] {
  const prises = new Set<string>()
  for (const p of places) for (let y = p.row; y < p.row + p.rows; y++) for (let x = p.col; x < p.col + p.cols; x++) prises.add(`${x},${y}`)
  const libres: { col: number; row: number }[] = []
  for (let row = 1; row <= rows; row++) for (let col = 1; col <= cols; col++) if (!prises.has(`${col},${row}`)) libres.push({ col, row })
  return libres
}

/** nombre de cases d'une emprise */
export const cases = (e: Emprise) => ETENDUE[e].cols * ETENDUE[e].rows
