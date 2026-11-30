<script lang="ts">
/**
 * 29 · Fils à couper — des fils tendus entre deux borniers ; un clic coupe un fil (bouts de cuivre effilochés).
 * v-model : tableau « coupé » par fil. Émet action { index, name, cut } à chaque coupe.
 * Les fils (couleur au choix, nom) sont une prop. restoreAfter > 0 remet les fils (démo).
 * Dessin à plat (30 nov. 2026) : les fils vont du bornier du fond au bornier de devant, côte à côte.
 */
import { defineComponent, reactive, type PropType, type VNode } from 'vue'
import { K, S, P, EL, G, RR, box, cyl, flatText, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

export interface Wire { color: string; name: string }
/** hauteur et profondeur des borniers, écart entre eux, pas entre deux fils */
const ZT = 18, BD = 40, GAP = 70, PAS = 100
const X0 = 20, BY = 30, FY = BY + BD * K + GAP
const wx = (i: number) => X0 + PAS / 2 + i * PAS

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
      const u = m.u, sw = 3, n = props.wires.length, W = n * PAS
      const tube = (d: string, col: string, w = 10) => [P(d, `fill: none; stroke: ${INK}; stroke-width: ${w + 4}; stroke-linecap: round`), P(d, `fill: none; stroke: ${col}; stroke-width: ${w}; stroke-linecap: round`), P(d, 'fill: none; stroke: #ffffff; stroke-width: 2; opacity: .55; stroke-linecap: round; transform: translate(-2.5px, -1px)')]
      const body: VNode[] = [], intact: VNode[] = [], cuts: VNode[] = []
      for (const y of [BY, FY]) body.push(RR(X0 - 4, y - 4, W + 8, (BD + 8) * K, 10, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`), ...box(X0, y, W, BD, 10, 0, ZT, `url(#${u}-gt)`, `url(#${u}-gs)`, sw))
      props.wires.forEach((wire, i) => {
        const x = wx(i)
        const yT = BY + (BD / 2) * K, yB = FY + (BD / 2) * K
        for (const y of [yT, yB]) body.push(...cyl(x, y, 10, ZT, ZT + 4, `url(#${u}-cs)`, `url(#${u}-ct)`, sw * 0.7), P(`M${x - 5},${f(y - (ZT + 4) * S)}H${x + 5}`, `stroke: ${INK}; stroke-width: 2.5`))
        body.push(flatText(x - 32, yB, i + 1, 20, '#ffffff', { z: ZT }))
        const t = yT - (ZT + 2) * S, b = yB - (ZT + 2) * S, hh = b - t
        const whole = `M${x},${f(t)}C${x + 16},${f(t + hh * 0.3)} ${x + 16},${f(t + hh * 0.7)} ${x},${f(b)}`
        const U: [number, number] = [x + 12, t + hh * 0.34], L: [number, number] = [x + 10, t + hh * 0.7]
        const upper = `M${x},${f(t)}C${x + 10},${f(t + hh * 0.15)} ${x + 14},${f(t + hh * 0.28)} ${U[0]},${f(U[1])}`
        const lower = `M${x},${f(b)}C${x + 8},${f(b - hh * 0.12)} ${x + 12},${f(b - hh * 0.26)} ${L[0]},${f(L[1])}`
        const shadow = (d: string, tr: string) => P(d, `fill: none; stroke: #05070e; stroke-width: 10; opacity: .3; filter: url(#${u}-b2); transform: ${tr}`)
        const c = cut.value[i]
        intact.push(G(`opacity: ${c ? 0 : 1}`, [shadow(whole, 'translate(7px, 6px)'), ...tube(whole, wire.color)]))
        cuts.push(G(`opacity: ${c ? 1 : 0}`, [shadow(upper, 'translate(5px, 4px)'), shadow(lower, 'translate(5px, 4px)'), ...tube(upper, wire.color), ...tube(lower, wire.color),
          ...fray(U[0], U[1], 0.15, 1, i), ...fray(L[0], L[1], -0.1, -1, i + 3),
          EL(U[0], U[1] + 4, 16, 12, `fill: ${props.sparkColor}; opacity: ${st.spark === i ? 0.9 : 0}; filter: url(#${u}-b1); transition: opacity .35s`),
          EL(L[0], L[1] - 4, 16, 12, `fill: ${props.sparkColor}; opacity: ${st.spark === i ? 0.9 : 0}; filter: url(#${u}-b1); transition: opacity .35s`)]))
      })
      const hits = props.wires.map((wire, i) => hitArea(wx(i) - PAS / 2 + 6, BY + BD * K - ZT * S, PAS - 12, GAP + ZT * S, { label: `Couper le fil ${i + 1}, ${wire.name}`, cursor: 'crosshair', disabled: props.disabled || cut.value[i], onActivate: () => snip(i) }, { onClick: () => snip(i) }))
      const vb: ViewBox = [X0 - 14, BY - ZT * S - 12, W + 28, FY - BY + BD * K + ZT * S + 26]
      return mechSvg(u, vb, [], [...body, ...intact, ...cuts, ...hits], props.ariaLabel || 'Fils à couper', props.disabled)
    }
  },
})
</script>
