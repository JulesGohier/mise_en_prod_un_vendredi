<script lang="ts">
/**
 * 29 · Fils à couper — des fils tendus entre deux borniers ; un clic coupe un fil (bouts de cuivre effilochés).
 * v-model : tableau « coupé » par fil. Émet action { index, name, cut } à chaque coupe.
 * Les fils (couleur au choix, nom) sont une prop. restoreAfter > 0 remet les fils (démo).
 */
import { defineComponent, reactive, type PropType, type VNode } from 'vue'
import { K, S, P, EL, G, RR, box, cyl, flatText, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

export interface Wire { color: string; name: string }
const ZT = 22
const wy = (i: number) => 30 + (34 + i * 54) * K

function fray(x: number, y: number, dx: number, dy: number, seed: number): VNode[] {
  const ln = Math.hypot(dx, dy), ux = dx / ln, uy = dy / ln, px = -uy, py = ux
  let strands = ''
  ;[-0.9, -0.55, -0.2, 0.15, 0.5, 0.85, 0].forEach((sp, j) => {
    const L = 12 + ((seed * 7 + j * 5) % 6)
    strands += `M${f(x)},${f(y)}Q${f(x + ux * L * 0.5 + px * sp * 3)},${f(y + uy * L * 0.5 + py * sp * 3)} ${f(x + ux * L + px * sp * 9)},${f(y + uy * L + py * sp * 9)}`
  })
  return [EL(x, y, 5.5, 4.5, `fill: ${INK}`), P(strands, 'fill: none; stroke: #7a3d10; stroke-width: 3; stroke-linecap: round'),
    P(strands, 'fill: none; stroke: #e8913f; stroke-width: 1.8; stroke-linecap: round'), P(strands, 'fill: none; stroke: #ffd29a; stroke-width: .7; stroke-linecap: round; opacity: .9')]
}

export default defineComponent({
  name: 'MpFils',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<boolean[]>, default: undefined },
    /** fils : couleur (toute couleur CSS) et nom */
    wires: { type: Array as PropType<Wire[]>, default: () => [{ color: '#ffd23f', name: 'jaune' }, { color: '#5b8cff', name: 'bleu' }, { color: '#3fd892', name: 'vert' }, { color: '#eef1f6', name: 'blanc' }] },
    /** remettre un fil coupé après ce délai, en ms (0 = jamais) */
    restoreAfter: { type: Number, default: 0 },
    /** couleur des étincelles à la coupe */
    sparkColor: { type: String, default: '#ffab5e' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const cut = useLocalModel<boolean[]>(props, emit, props.wires.map(() => false))
    const st = reactive({ spark: -1 })
    const snip = (i: number) => {
      if (cut.value[i]) return
      const a = cut.value.slice(); a[i] = true; cut.value = a; st.spark = i
      emit('action', { index: i, name: props.wires[i].name, cut: a })
      m.later(() => { if (st.spark === i) st.spark = -1 }, 300)
      if (props.restoreAfter > 0) m.later(() => { const b = cut.value.slice(); b[i] = false; cut.value = b }, props.restoreAfter)
    }
    return () => {
      const u = m.u, sw = 3, n = props.wires.length, dep = n * 54 + 14
      const tube = (d: string, col: string, w = 9) => [P(d, `fill: none; stroke: ${INK}; stroke-width: ${w + 4}; stroke-linecap: round`), P(d, `fill: none; stroke: ${col}; stroke-width: ${w}; stroke-linecap: round`), P(d, 'fill: none; stroke: #ffffff; stroke-width: 2; opacity: .55; stroke-linecap: round; transform: translate(-1px, -2.5px)')]
      const body: VNode[] = [], intact: VNode[] = [], cuts: VNode[] = []
      for (const x of [20, 344]) body.push(RR(x - 4, 26, 64, (dep + 8) * K, 10, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`), ...box(x, 30, 56, dep, 10, 0, ZT, `url(#${u}-gt)`, `url(#${u}-gs)`, sw))
      props.wires.forEach((wire, i) => {
        const y = wy(i), yt = y - (ZT + 2) * S
        for (const x of [52, 368]) body.push(...cyl(x, y, 9, ZT, ZT + 4, `url(#${u}-cs)`, `url(#${u}-ct)`, sw * 0.7), P(`M${x - 5},${f(y - (ZT + 4) * S)}H${x + 5}`, `stroke: ${INK}; stroke-width: 2.5`))
        body.push(flatText(32, y, i + 1, 18, '#ffffff', { z: ZT }))
        const whole = `M52,${f(yt)}C140,${f(y - 6 * S)} 280,${f(y - 6 * S)} 368,${f(yt)}`
        const L: [number, number] = [176, y + 24], R: [number, number] = [246, y + 20]
        const left = `M52,${f(yt)}C108,${f(yt + 2)} 150,${f(y + 12)} ${L[0]},${f(L[1])}`
        const right = `M368,${f(yt)}C312,${f(yt + 2)} 270,${f(y + 10)} ${R[0]},${f(R[1])}`
        const shadow = (d: string, t: string) => P(d, `fill: none; stroke: #05070e; stroke-width: 10; opacity: .3; filter: url(#${u}-b2); transform: ${t}`)
        const c = cut.value[i]
        intact.push(G(`opacity: ${c ? 0 : 1}`, [shadow(whole, 'translate(4px, 12px)'), ...tube(whole, wire.color)]))
        cuts.push(G(`opacity: ${c ? 1 : 0}`, [shadow(left, 'translate(3px, 8px)'), shadow(right, 'translate(3px, 8px)'), ...tube(left, wire.color), ...tube(right, wire.color),
          ...fray(L[0], L[1], 1, 0.35, i), ...fray(R[0], R[1], -1, 0.3, i + 3),
          EL(L[0] + 6, L[1], 20, 12, `fill: ${props.sparkColor}; opacity: ${st.spark === i ? 0.9 : 0}; filter: url(#${u}-b1); transition: opacity .35s`),
          EL(R[0] - 6, R[1], 20, 12, `fill: ${props.sparkColor}; opacity: ${st.spark === i ? 0.9 : 0}; filter: url(#${u}-b1); transition: opacity .35s`)]))
      })
      const hits = props.wires.map((wire, i) => hitArea(80, wy(i) - 24 * S - 16, 260, 32, { label: `Couper le fil ${i + 1}, ${wire.name}`, cursor: 'crosshair', disabled: props.disabled || cut.value[i], onActivate: () => snip(i) }, { onClick: () => snip(i) }))
      const vb: ViewBox = [0, 4, 420, (dep + 12) * K + 22]
      return mechSvg(u, vb, [], [...body, ...intact, ...cuts, ...hits], props.ariaLabel || 'Fils à couper', props.disabled)
    }
  },
})
</script>
