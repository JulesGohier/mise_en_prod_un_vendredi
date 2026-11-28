// Outils communs aux tests : exemples du contrat, emprises du catalogue de mise-en-prod-ui.
import { readFileSync } from 'node:fs'
import type { Emprise } from '../app/lib/grille.ts'
import type { ConfigJeu } from '../faux-serveur/partie.ts'

const CONTRAT = new URL('../../../contrat/', import.meta.url)
export const exemple = <T>(type: string): T => JSON.parse(readFileSync(new URL(`${type}.json`, CONTRAT), 'utf8')) as T

/** emprises lues dans src/catalogue.ts (le catalogue importe des .vue, illisibles sous Node) */
export function empriseCatalogue(): Map<string, Emprise> {
  const src = readFileSync(new URL('../../mise-en-prod-ui/src/catalogue.ts', import.meta.url), 'utf8')
  const m = new Map<string, Emprise>()
  for (const [, tag, fp] of src.matchAll(/tag: '(Mp\w+)'[^\n]*?footprint: '(1|2v|2x2)'/g)) m.set(tag, fp as Emprise)
  return m
}

/** logique serveur de chaque composant, lue dans src/catalogue.ts */
export function logiqueCatalogue(): Map<string, string> {
  const src = readFileSync(new URL('../../mise-en-prod-ui/src/catalogue.ts', import.meta.url), 'utf8')
  return new Map([...src.matchAll(/tag: '(Mp\w+)'[^\n]*?logic: '([^']+)'/g)].map(([, tag, logic]) => [tag, logic]))
}

export const CONFIG: ConfigJeu = JSON.parse(readFileSync(new URL('../../../config/etapes.json', import.meta.url), 'utf8')) as ConfigJeu

/** la configuration du jeu avec des durées courtes, pour jouer vite dans les tests */
export function configRapide(): ConfigJeu {
  return {
    ...CONFIG,
    timings: {
      ...CONFIG.timings,
      tickMs: 20, demoFreeMs: 150, launchCountdownMs: 200, transitionMs: 200, nextOrderDelayMs: 40,
      ledMs: 150, pingMs: 100, pauseAfterMs: 500, resumeCountdownMs: 150, launchLockMs: 200,
    },
  }
}

export const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** attend qu'une condition soit vraie (ou échoue après `delai` ms) */
export async function jusqua(condition: () => boolean, delai = 5000, quoi = 'la condition'): Promise<void> {
  const fin = Date.now() + delai
  while (!condition()) {
    if (Date.now() > fin) throw new Error(`délai dépassé en attendant ${quoi}`)
    await attendre(10)
  }
}
