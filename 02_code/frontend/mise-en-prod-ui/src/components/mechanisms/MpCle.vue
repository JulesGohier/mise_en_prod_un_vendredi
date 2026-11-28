<script lang="ts">
/**
 * 10 · Clé à tourner — une clé en volume dans sa serrure ; un quart de tour déverrouille.
 * v-model : true = déverrouillé (clé tournée). Émet action { unlocked }.
 * Geste : glisser vers la droite pour tourner, ou clic pour basculer.
 */
import { defineComponent, reactive, watch } from 'vue'
import { K, S, P, EL, G, cyl, knurl, well, spinning, lin, poly, hull, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { palette } from '../../core/color'

const CX = 150, CY = 222, Z0 = 18, T = 5
const VB: ViewBox = [45, 100, 213, 202]
// contour de la clé (anneau + panneton) et trou de l'anneau, dans le plan de la clé
const KEY_OUT: Pt[] = hull([[-13, 0], [13, 0], [-13, 40], [13, 40], ...Array.from({ length: 30 }, (_, i) => [44 * Math.cos((i * 12 * Math.PI) / 180), 76 + 44 * Math.sin((i * 12 * Math.PI) / 180)] as Pt)])
const KEY_HOLE: Pt[] = Array.from({ length: 18 }, (_, i) => [14 * Math.cos((i * 20 * Math.PI) / 180), 84 + 14 * Math.sin((i * 20 * Math.PI) / 180)] as Pt)

export default defineComponent({
  name: 'MpCle',
  props: {
    ...commonProps,
    modelValue: { type: Boolean, default: undefined },
    /** couleur du métal de la clé (laiton par défaut) */
    color: { type: String, default: '#e0c46e' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const unlocked = useLocalModel<boolean>(props, emit, false)
    const st = reactive({ a: unlocked.value ? 90 : 0, drag: false })
    watch(unlocked, (v) => { if (!st.drag) m.tween(st, 'a', v ? 90 : 0, 160, true) })
    const commit = (to: number) => { st.drag = false; m.tween(st, 'a', to, 160, true); const v = to >= 80; if (v !== unlocked.value) { unlocked.value = v; emit('action', { unlocked: v }) } }
    const handlers = m.drag(
      (_p, d) => { d.a0 = st.a; m.stop('tw:a'); st.drag = true },
      (p, d) => { st.a = Math.max(0, Math.min(90, (d.a0 as number) + (p.x - d.p0.x) * 0.9)) },
      (_p, d) => commit(d.px < 5 ? (st.a > 45 ? 0 : 90) : st.a > 45 ? 90 : 0),
    )
    return () => {
      const u = m.u, sw = 3, p = palette(props.color)
      const r = (st.a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r)
      const pj3 = (uu: number, v: number, w: number): Pt => [CX + uu * c - w * s, CY + (uu * s + w * c) * K - (Z0 + v) * S]
      const front = KEY_OUT.map(([x, y]) => pj3(x, y, T)), back = KEY_OUT.map(([x, y]) => pj3(x, y, -T))
      const hole = KEY_HOLE.map(([x, y]) => pj3(x, y, T))
      const wl = well(u, CX, CY, 94, 12, sw, 76)
      const defs = [...wl.d, lin(`${u}-kf`, [[0, p.light], [0.35, p.base], [0.7, p.dark], [1, p.deep]], 0.1, 0, 0.9, 1)]
      const body = [
        ...wl.b,
        ...cyl(CX, CY, 76, -12, 6, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...knurl(CX, CY, 76, -12, 6, sw),
        ...cyl(CX, CY, 56, 6, 9, `url(#${u}-br)`, `url(#${u}-brt)`, sw),
        spinning(CX, CY, 9, st.a, [P('M-6,-36h12v72h-12Z', `fill: #3a2a00; stroke: ${INK}; stroke-width: 3`, { rx: 5 })], st.drag ? 'none' : 'transform .16s'),
        ...cyl(CX, CY, 16, 9, 18, `url(#${u}-br)`, `url(#${u}-brt)`, sw),
        G(`transform: translateX(${f(st.a * 0.25)}px)`, [EL(CX + 30, CY + 2, 44, 14, `fill: #05070e; opacity: .3; filter: url(#${u}-b2)`)]),
        P(poly(hull(front.concat(back))), `fill: ${p.deep}; stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(poly(front) + poly(hole), `fill: url(#${u}-kf); fill-rule: evenodd; stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(poly(front) + poly(hole), `fill: #05070e; fill-rule: evenodd; opacity: ${f((0.3 * st.a) / 90)}`),
        P('M' + [pj3(-30, 100, T), pj3(-10, 116, T)].map((q) => `${f(q[0])},${f(q[1])}`).join('L'), 'fill: none; stroke: #fffbe8; stroke-width: 4; opacity: .85; stroke-linecap: round'),
        hitArea(CX - 105, 100, 210, 200, {
          label: props.ariaLabel || 'Tourner la clé d’un quart de tour', cursor: 'grab', disabled: props.disabled,
          onActivate: () => commit(unlocked.value ? 0 : 90), keys: { ArrowRight: () => commit(90), ArrowLeft: () => commit(0) },
        }, handlers),
      ]
      return mechSvg(u, VB, defs, body, props.ariaLabel || 'Clé à tourner', props.disabled)
    }
  },
})
</script>
