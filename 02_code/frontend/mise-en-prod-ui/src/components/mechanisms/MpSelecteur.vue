<script lang="ts">
/**
 * 13 · Sélecteur cranté — bouton à barre qui claque sur des positions nommées.
 * v-model : index de la position. Émet action { index, option } à chaque changement.
 * Geste : tourner la barre, ou clic pour passer à la position suivante.
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { S, P, cyl, knurl, well, led, pol, prism, spinning, flatText, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CX = 190, CY = 196
const BAR: Pt[] = [[-15, 40], [15, 40], [17, -78], [0, -104], [-17, -78]]
const VB: ViewBox = [6, 72, 374, 194]

export default defineComponent({
  name: 'MpSelecteur',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** noms des positions, de gauche à droite (2 à 7 conseillé) */
    options: { type: Array as PropType<string[]>, default: () => ['dev', 'test', 'recette', 'préprod', 'prod'] },
    /** couleur de la diode de la position choisie */
    ledColor: { type: String, default: 'var(--mp-info, #ffe066)' },
    /** ouverture totale de l'arc des positions, en degrés */
    sweep: { type: Number, default: 180 },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const index = useLocalModel<number>(props, emit, 1)
    const n = () => Math.max(2, props.options.length)
    const stepDeg = () => props.sweep / (n() - 1)
    const angOf = (i: number) => -props.sweep / 2 + i * stepDeg()
    const st = reactive({ a: angOf(index.value), raw: angOf(index.value) })
    watch(index, (i) => { const a = angOf(i); if (Math.abs(st.a - a) > 1) { st.raw = a; m.tween(st, 'a', a, 140, true) } })
    const select = (i: number) => {
      const k = Math.max(0, Math.min(n() - 1, i))
      m.tween(st, 'a', angOf(k), 120, true)
      if (k !== index.value) { index.value = k; emit('action', { index: k, option: props.options[k] }) }
    }
    const choose = (i: number) => { st.raw = angOf(Math.max(0, Math.min(n() - 1, i))); select(i) }
    const handlers = m.spin(CX, CY - 30 * S,
      (dl) => { st.raw = Math.max(-props.sweep / 2 - 15, Math.min(props.sweep / 2 + 15, st.raw + dl)); const k = Math.max(0, Math.min(n() - 1, Math.round((st.raw + props.sweep / 2) / stepDeg()))); if (k !== index.value) select(k) },
      (_p, d) => { if (d.px < 5) choose(index.value >= n() - 1 ? 0 : index.value + 1); else choose(Math.round((st.raw + props.sweep / 2) / stepDeg())) })
    return () => {
      const u = m.u, sw = 3
      const labels = props.options.flatMap((e, i) => {
        const a = -180 + (180 - props.sweep) / 2 + i * stepDeg()
        return [flatText(...pol(CX, CY, 152, a), e, e.length > 8 ? 15 : 20, '#36405c'), ...led(u, ...pol(CX, CY, 112, a), 6, props.ledColor, i === index.value ? 1 : 0, sw * 0.7)]
      })
      const w = well(u, CX, CY, 80, 10, sw, 68)
      const pr = prism(CX, CY, BAR, st.a, 3, 34)
      const body = [
        ...labels, ...w.b,
        ...cyl(CX, CY, 68, -10, 3, `url(#${u}-gs)`, `url(#${u}-gt)`, sw), ...knurl(CX, CY, 68, -10, 3, sw),
        ...cyl(CX, CY, 32, 3, 26, `url(#${u}-gs)`, `url(#${u}-gt)`, sw),
        P(pr.side, `fill: #232a44; stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(pr.top, `fill: #5a6585; stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        spinning(CX, CY, 34, st.a, [P('M-3.5,-92h7v70h-7Z', 'fill: #ffffff')]),
        hitArea(CX - 175, 72, 350, 194, {
          label: props.ariaLabel || 'Tourner le sélecteur', cursor: 'grab', round: true, disabled: props.disabled,
          onActivate: () => choose(index.value >= n() - 1 ? 0 : index.value + 1),
          keys: { ArrowRight: () => choose(index.value + 1), ArrowLeft: () => choose(index.value - 1), ArrowUp: () => choose(index.value + 1), ArrowDown: () => choose(index.value - 1) },
        }, handlers),
      ]
      return mechSvg(u, VB, w.d, body, props.ariaLabel || 'Sélecteur cranté', props.disabled)
    }
  },
})
</script>
