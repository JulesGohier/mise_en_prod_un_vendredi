/**
 * Pont vers le catalogue de mise-en-prod-ui : à partir du nom de composant envoyé par le
 * serveur (`component: 'MpVanne'`), le composant Vue, son emprise et son voyant.
 * (Importe des fichiers .vue : réservé à l'application, pas aux tests sous Node.)
 */
import { catalogue, type CatalogueItem } from 'mise-en-prod-ui'
import type { Emprise } from './grille.ts'

const parNom = new Map<string, CatalogueItem>(catalogue.map((it) => [it.tag, it]))

export const composantDe = (nom: string): CatalogueItem | undefined => parNom.get(nom)
export const empriseDe = (nom: string): Emprise | undefined => parNom.get(nom)?.footprint

/** le composant a-t-il un v-model (`modelValue`) ? Les boutons n'en ont pas. */
export function aUnModele(it: CatalogueItem): boolean {
  const props = (it.component as { props?: unknown }).props
  return !!props && typeof props === 'object' && 'modelValue' in props
}
