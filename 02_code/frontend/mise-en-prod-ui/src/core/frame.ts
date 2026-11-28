/**
 * Cadre SVG d'un mécanisme : son repère (viewBox) s'ajuste à la zone libre de la plaque
 * (« contain », centré). C'est ce qui rend chaque mécanisme responsive sans calcul :
 * il se dessine toujours dans les mêmes coordonnées, le navigateur met à l'échelle.
 */
import { h, type VNode, type VNodeArrayChildren } from 'vue'
import { sharedDefs } from './svg'

export type ViewBox = [number, number, number, number]

export function mechSvg(u: string, viewBox: ViewBox, defs: VNodeArrayChildren, body: VNodeArrayChildren, label: string, disabled = false): VNode {
  return h('svg', {
    class: ['mp-mech', { 'mp-mech--disabled': disabled }],
    viewBox: viewBox.join(' '),
    preserveAspectRatio: 'xMidYMid meet',
    role: 'group',
    'aria-label': label,
    xmlns: 'http://www.w3.org/2000/svg',
  }, [h('defs', [...sharedDefs(u), ...defs]), ...body])
}

/** props communes à tous les mécanismes */
export const commonProps = {
  /** bloque toute interaction (le dessin reste visible, grisé) */
  disabled: { type: Boolean, default: false },
  /** nom lu par les lecteurs d'écran (le nom gravé est sur la plaque) */
  ariaLabel: { type: String, default: '' },
} as const
