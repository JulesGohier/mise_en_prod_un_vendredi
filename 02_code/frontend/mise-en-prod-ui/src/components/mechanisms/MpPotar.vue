<script lang="ts">
/**
 * 12 · Potentiomètre — gros bouton de volume moleté ; une couronne de diodes suit la valeur.
 * v-model : valeur entière de 0 à max. Émet action { value } quand on lâche le bouton.
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { S, P, E, cyl, knurl, well, led, pol, spinning, radial, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CX = 170, CY = 182
const VB: ViewBox = [9, 68, 322, 200]

export default defineComponent({
  name: 'MpPotar',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** valeur maximale (la couronne a max + 1 diodes) */
    max: { type: Number, default: 11 },
    /** couleurs de la couronne, de 0 à max (si plus courte, la dernière couleur se répète) */
    ledColors: { type: Array as PropType<string[]>, default: () => ['#6ee7b0', '#6ee7b0', '#6ee7b0', '#6ee7b0', '#6ee7b0', '#6ee7b0', '#6ee7b0', '#ffe066', '#ffe066', '#ffab5e', '#ffab5e', '#ffab5e'] },
    /** couleur du repère sur le bouton */
    pointerColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const value = useLocalModel<number>(props, emit, 4)
    const toA = (v: number) => -135 + (v / props.max) * 270
    const st = reactive({ a: toA(value.value) })
    watch(value, (v) => { if (Math.round(((st.a + 135) / 270) * props.max) !== v) st.a = toA(v) })
    const sync = () => { const v = Math.round(((st.a + 135) / 270) * props.max); if (v !== value.value) value.value = v }
    const handlers = m.spin(CX, CY - 44 * S, (dl) => { st.a = Math.max(-135, Math.min(135, st.a + dl)); sync() }, () => emit('action', { value: value.value }))
    const step = (dir: number) => { value.value = Math.max(0, Math.min(props.max, value.value + dir)); st.a = toA(value.value); emit('action', { value: value.value }) }
    return () => {
      const u = m.u, sw = 3, v = Math.round(((st.a + 135) / 270) * props.max)
      const cols = props.ledColors
      const ring = Array.from({ length: props.max + 1 }, (_, i) => {
        const [x, y] = pol(CX, CY, 130, -225 + (i * 270) / props.max)
        return led(u, x, y, 7, cols[Math.min(i, cols.length - 1)], i <= v ? 1 : 0, sw * 0.7)
      }).flat()
      const w = well(u, CX, CY, 92, 10, sw, 78)
      const ptr = [P('M-4.5,-44h9v34h-9Z', `fill: ${props.pointerColor}; stroke: ${INK}; stroke-width: 2.5`), P(E(0, -53, 4, 4), `fill: ${props.pointerColor}`)]
      const body = [
        ...ring, ...w.b,
        ...cyl(CX, CY, 78, -10, 2, `url(#${u}-gs)`, `url(#${u}-gt)`, sw),
        ...cyl(CX, CY, 60, 2, 44, `url(#${u}-gs)`, `url(#${u}-gt)`, sw), ...knurl(CX, CY, 60, 2, 44, sw, 26, 0.25, 0.5),
        P(E(CX, CY - 44 * S, 48, 48 * 0.7), `fill: url(#${u}-alu); stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        spinning(CX, CY, 44, st.a, ptr),
        hitArea(CX - 150, 70, 300, 200, {
          label: props.ariaLabel || 'Tourner le potentiomètre', cursor: 'grab', round: true, disabled: props.disabled,
          keys: { ArrowUp: () => step(1), ArrowRight: () => step(1), ArrowDown: () => step(-1), ArrowLeft: () => step(-1) },
        }, handlers),
      ]
      return mechSvg(u, VB, [...w.d, radial(`${u}-alu`, [[0, '#ffffff'], [0.6, '#c9d0de'], [1, '#8d97ad']], 0.4, 0.3, 0.75)], body, props.ariaLabel || 'Potentiomètre', props.disabled)
    }
  },
})
</script>
