<script lang="ts">
/**
 * 08 · Levier à crans — une poignée en T qui coulisse sur des crans numérotés ;
 * seule la diode du cran courant est allumée (jauge directe).
 * v-model : cran (0 à notches − 1). Émet action { notch } quand on lâche la poignée.
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { K, S, P, EL, G, RR, cyl, led, slot, flatText, palDefs, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const CX = 122, CY = 172
const VB: ViewBox = [48, 18, 222, 278]

export default defineComponent({
  name: 'MpLevierCrans',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** nombre de crans (et de diodes) */
    notches: { type: Number, default: 10 },
    /** couleur de la poignée */
    handleColor: { type: [String, Object] as PropType<ColorInput>, default: '#ffd23f' },
    /** couleur des diodes de cran */
    ledColor: { type: String, default: 'var(--mp-info, #ffe066)' },
    /** afficher le numéro de chaque cran */
    showNumbers: { type: Boolean, default: true },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const notch = useLocalModel<number>(props, emit, 2)
    const last = () => Math.max(1, props.notches - 1)
    const st = reactive({ p: notch.value / last(), drag: false })
    watch(notch, (v) => { if (!st.drag) m.tween(st, 'p', v / last(), 160, true) })
    const ny = (i: number) => CY + (110 - (i * 220) / last()) * K
    const handlers = m.drag(
      (_p, d) => { d.p0v = st.p; m.stop('tw:p'); st.drag = true },
      (p, d) => { st.p = Math.max(0, Math.min(1, (d.p0v as number) + (d.p0.y - p.y) / (220 * K))); const n = Math.round(st.p * last()); if (n !== notch.value) notch.value = n },
      () => { st.drag = false; const n = Math.round(st.p * last()); notch.value = n; m.tween(st, 'p', n / last(), 160, true); emit('action', { notch: n }) },
    )
    const step = (dir: number) => { const n = Math.max(0, Math.min(last(), notch.value + dir)); notch.value = n; emit('action', { notch: n }) }
    return () => {
      const u = m.u, sw = 3, cur = Math.round(st.p * last())
      const s = slot(u, CX - 22, CY - 135 * K, 44, 270, 12, 24, sw, '#0b0f1c', '#121829', 'nt')
      const marks = Array.from({ length: props.notches }, (_, i) => {
        const y = ny(i)
        return [
          P(`M${CX - 40},${f(y)}H${CX - 28}`, `stroke: #5c667f; stroke-width: ${i % 3 === 0 ? 3 : 2}; stroke-linecap: round`),
          ...led(u, CX + 104, y, 7, props.ledColor, i === cur ? 1 : 0, sw * 0.7),
          props.showNumbers ? flatText(CX + 132, y, i, 15, '#5c667f') : null,
        ]
      }).flat()
      const hy = f(CY + (110 - 220 * st.p) * K), tr = st.drag ? 'none' : 'transform 90ms'
      const gy = -64 * S
      const grip = [
        RR(CX - 62, gy - 18, 124, 36, 18, `fill: url(#${u}-grt); stroke: ${INK}; stroke-width: ${sw}`, { ry: 18 }),
        ...[-40, -28, 28, 40].map((x) => P(`M${CX + x},${f(gy - 12)}V${f(gy + 12)}`, 'stroke: rgba(110,74,0,.45); stroke-width: 4; stroke-linecap: round')),
        RR(CX - 46, gy - 12, 92, 6, 3, 'fill: #ffffff; opacity: .55'),
      ]
      const body = [
        ...s.b, ...marks,
        G(`transform: translateY(${hy}px); transition: ${tr}`, [EL(CX + 12, 8, 64, 14, `fill: #05070e; opacity: .3; filter: url(#${u}-b1)`)]),
        G(`transform: translateY(${hy}px); transition: ${tr}`, [...cyl(CX, 0, 9, -6, 64, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...grip]),
        hitArea(CX - 80, 20, 160, 280, {
          label: props.ariaLabel || 'Faire glisser le levier jusqu’au bon cran', cursor: 'grab', disabled: props.disabled,
          keys: { ArrowUp: () => step(1), ArrowDown: () => step(-1), ArrowRight: () => step(1), ArrowLeft: () => step(-1) },
        }, handlers),
      ]
      return mechSvg(u, VB, [...s.d, ...palDefs(u, 'gr', props.handleColor)], body, props.ariaLabel || 'Levier à crans', props.disabled)
    }
  },
})
</script>
