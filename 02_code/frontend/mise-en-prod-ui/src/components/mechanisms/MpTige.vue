<script lang="ts">
/**
 * 06 · Interrupteur à tige — une tige courte sur rotule, qui bascule à gauche ou à droite.
 * v-model : true = basculé à droite (activé). Émet action { on } à chaque bascule.
 * Geste : clic = bascule, ou glisser vers un côté. Clavier : Entrée/Espace, flèches gauche/droite.
 */
import { defineComponent, reactive, watch } from 'vue'
import { K, S, P, EL, G, C, arc, cyl, knurl, hexnut, well, line, poly, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CX = 150, CY = 200, L = 88
const VB: ViewBox = [70, 92, 170, 170]

export default defineComponent({
  name: 'MpTige',
  props: {
    ...commonProps,
    modelValue: { type: Boolean, default: undefined },
    /** angle de bascule de chaque côté, en degrés */
    tilt: { type: Number, default: 30 },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const on = useLocalModel<boolean>(props, emit, false)
    const st = reactive({ a: on.value ? props.tilt : -props.tilt })
    // le parent peut changer la valeur : la tige suit
    watch(on, (v) => m.tween(st, 'a', v ? props.tilt : -props.tilt, 150, true))
    const set = (v: boolean) => { if (v !== on.value) { on.value = v; emit('action', { on: v }) } else m.tween(st, 'a', v ? props.tilt : -props.tilt, 150, true) }
    const handlers = m.drag(undefined, undefined, (p, d) => set(d.px < 5 ? !on.value : p.x - d.p0.x > 0))
    return () => {
      const u = m.u, sw = 3
      const r = (st.a * Math.PI) / 180
      const B0: Pt = [CX, CY - 36 * S], T: Pt = [CX + L * Math.sin(r), CY - (36 + L * Math.cos(r)) * S]
      const vx = T[0] - B0[0], vy = T[1] - B0[1], ln = Math.hypot(vx, vy) || 1, nx = -vy / ln, ny = vx / ln, ux = vx / ln, uy = vy / ln
      const q = (p: Pt, w: number, along = 0): Pt => [p[0] + nx * w + ux * along, p[1] + ny * w + uy * along]
      const w = well(u, CX, CY, 70, 10, sw, 52)
      const py = CY - 36 * S
      const body = [
        ...w.b,
        ...cyl(CX, CY, 52, -10, 4, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...knurl(CX, CY, 52, -10, 4, sw),
        ...hexnut(u, CX, CY, 36, 4, 16, sw),
        ...cyl(CX, CY, 17, 16, 34, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        ...[20, 24, 28].map((z) => P(arc(CX, CY - z * S, 17, 17 * K, 10, 170), 'fill: none; stroke: #5c667f; stroke-width: 1.6')),
        G(`transform: translateX(${f(L * Math.sin(r))}px)`, [EL(CX + 8, CY + 6, 22, 9, `fill: #05070e; opacity: .35; filter: url(#${u}-b2)`)]),
        P(poly([q(B0, 6.5), q(T, 9.5), q(T, -9.5), q(B0, -6.5)]), `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(line([q(B0, -3, 14), q(T, -4.5, -8)]), 'fill: none; stroke: #ffffff; stroke-width: 2.5; opacity: .85; stroke-linecap: round'),
        G(`transform: translate(${f(T[0])}px, ${f(T[1])}px)`, [C(0, 0, 10, `fill: url(#${u}-sp); stroke: ${INK}; stroke-width: ${sw}`), EL(-3, -4, 3.5, 2.5, 'fill: #ffffff; opacity: .9')]),
        C(CX, py, 13, `fill: url(#${u}-sp); stroke: ${INK}; stroke-width: ${sw}`), EL(CX - 4, py - 5, 4.5, 3, 'fill: #ffffff; opacity: .9'),
        hitArea(CX - 90, 92, 180, 170, {
          label: props.ariaLabel || 'Basculer l’interrupteur', cursor: 'grab', disabled: props.disabled,
          onActivate: () => set(!on.value), keys: { ArrowLeft: () => set(false), ArrowRight: () => set(true) },
        }, handlers),
      ]
      return mechSvg(u, VB, w.d, body, props.ariaLabel || 'Interrupteur à tige', props.disabled)
    }
  },
})
</script>
