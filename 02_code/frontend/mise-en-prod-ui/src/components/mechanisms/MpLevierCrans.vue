<script lang="ts">
/**
 * 08 · Levier à crans — une poignée en T qui coulisse sur des crans numérotés ;
 * seule la diode du cran courant est allumée (jauge directe).
 * v-model : cran (0 à notches − 1). Émet action { notch } quand on lâche la poignée.
 * Couché (30 nov. 2026) : la poignée glisse de gauche (cran 0) à droite, les diodes et les
 * numéros sont en ligne sous la fente. Clavier : flèches.
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { K, S, P, EL, G, RR, cyl, led, slot, flatText, palDefs, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

/** fente : début, course, hauteur ; poignée : demi-longueur, hauteur de la tige */
const X0 = 60, TRAVEL = 400, CY = 150, GL = 44, ZG = 56
const VB: ViewBox = [X0 - 44, CY - 104, TRAVEL + 88, 190]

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
    const nx = (i: number) => X0 + (i * TRAVEL) / last()
    const handlers = m.drag(
      (_p, d) => { d.p0v = st.p; m.stop('tw:p'); st.drag = true },
      (p, d) => { st.p = Math.max(0, Math.min(1, (d.p0v as number) + (p.x - d.p0.x) / TRAVEL)); const n = Math.round(st.p * last()); if (n !== notch.value) notch.value = n },
      () => { st.drag = false; const n = Math.round(st.p * last()); notch.value = n; m.tween(st, 'p', n / last(), 160, true); emit('action', { notch: n }) },
    )
    const step = (dir: number) => { const n = Math.max(0, Math.min(last(), notch.value + dir)); notch.value = n; emit('action', { notch: n }) }
    return () => {
      const u = m.u, sw = 3, cur = Math.round(st.p * last())
      const s = slot(u, X0 - 28, CY - 22 * K, TRAVEL + 56, 44, 12, 24, sw, '#0b0f1c', '#121829', 'nt')
      const marks = Array.from({ length: props.notches }, (_, i) => {
        const x = nx(i)
        return [
          P(`M${f(x)},${CY + 24}V${CY + (i % 3 === 0 ? 38 : 33)}`, `stroke: #5c667f; stroke-width: ${i % 3 === 0 ? 3 : 2}; stroke-linecap: round`),
          ...led(u, x, CY + 52, 9, props.ledColor, i === cur ? 1 : 0, sw * 0.7),
          props.showNumbers ? flatText(x, CY + 76, i, 20, '#5c667f') : null,
        ]
      }).flat()
      const hx = f(nx(0) + TRAVEL * st.p), tr = st.drag ? 'none' : 'transform 90ms'
      const gy = CY - ZG * S
      // poignée en T, perpendiculaire à la fente : une barre qui va du fond vers l'avant
      const grip = [
        RR(-17, gy - GL, 34, 2 * GL, 17, `fill: url(#${u}-grt); stroke: ${INK}; stroke-width: ${sw}`, { ry: 17 }),
        ...[-30, -20, 20, 30].map((y) => P(`M-11,${f(gy + y)}H11`, 'stroke: rgba(110,74,0,.45); stroke-width: 4; stroke-linecap: round')),
        RR(-11, gy - GL + 8, 6, 2 * GL - 16, 3, 'fill: #ffffff; opacity: .55'),
      ]
      const body = [
        ...s.b, ...marks,
        G(`transform: translateX(${hx}px); transition: ${tr}`, [EL(14, CY + 6, 26, 12, `fill: #05070e; opacity: .3; filter: url(#${u}-b1)`)]),
        G(`transform: translateX(${hx}px); transition: ${tr}`, [...cyl(0, CY, 9, -6, ZG, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...grip]),
        hitArea(X0 - 40, CY - 100, TRAVEL + 80, 184, {
          label: props.ariaLabel || 'Faire glisser le levier jusqu’au bon cran', cursor: 'grab', disabled: props.disabled,
          keys: { ArrowUp: () => step(1), ArrowDown: () => step(-1), ArrowRight: () => step(1), ArrowLeft: () => step(-1) },
        }, handlers),
      ]
      return mechSvg(u, VB, [...s.d, ...palDefs(u, 'gr', props.handleColor)], body, props.ariaLabel || 'Levier à crans', props.disabled)
    }
  },
})
</script>
