<script lang="ts">
/**
 * 34 · Câbles à relier — des fils de couleur à gauche, des bornes de couleur mélangées à droite ;
 * on tire chaque fil jusqu'à la borne de sa couleur.
 * v-model : pour chaque fil de gauche, l'index de la borne reliée (−1 = libre).
 * Émet action { left, right, correct } à chaque essai, complete quand tout est relié.
 */
import { defineComponent, reactive, type PropType, type VNode } from 'vue'
import { K, S, P, EL, G, RR, C, box, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const ZT = 18
const ry = (i: number) => 30 + (32 + i * 60) * K - ZT * S

export default defineComponent({
  name: 'MpRelier',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<number[]>, default: undefined },
    /** couleurs des fils, de haut en bas (toute couleur CSS) */
    colors: { type: Array as PropType<string[]>, default: () => ['#ffd23f', '#5b8cff', '#ff7ac6', '#3fd892'] },
    /** bornes de droite, de haut en bas : index de la couleur de chacune */
    rightOrder: { type: Array as PropType<number[]>, default: () => [2, 0, 3, 1] },
    /** accepter un mauvais branchement (le serveur jugera) au lieu de le refuser */
    allowWrong: { type: Boolean, default: false },
    /** couleur du halo quand tout est relié */
    doneColor: { type: String, default: 'var(--mp-info, #ffe066)' },
  },
  emits: ['update:modelValue', 'action', 'complete'],
  setup(props, { emit }) {
    const m = useMechanism()
    const conn = useLocalModel<number[]>(props, emit, props.colors.map(() => -1))
    const st = reactive<{ drag: number; tip: Pt | null }>({ drag: -1, tip: null })
    const L = (i: number): Pt => [86, ry(i)], R = (j: number): Pt => [350, ry(j)]
    const handlers = m.drag(
      (p, d) => { d.i = -1; props.colors.forEach((_, i) => { const a = L(i); if (conn.value[i] < 0 && Math.hypot(p.x - a[0], p.y - a[1]) < 30) d.i = i }); if ((d.i as number) >= 0) { st.drag = d.i as number; st.tip = [p.x, p.y] } },
      (p, d) => { if ((d.i as number) >= 0) st.tip = [p.x, p.y] },
      (p, d) => {
        const i = d.i as number
        if (i < 0) return
        st.drag = -1; st.tip = null
        const hit = props.rightOrder.findIndex((_, j) => { const r = R(j); return Math.hypot(p.x - r[0], p.y - r[1]) < 36 && !conn.value.includes(j) })
        if (hit < 0) return
        const correct = props.rightOrder[hit] === i
        emit('action', { left: i, right: hit, correct })
        if (correct || props.allowWrong) {
          const a = conn.value.slice(); a[i] = hit; conn.value = a
          if (a.every((c) => c >= 0)) emit('complete')
        }
      },
    )
    return () => {
      const u = m.u, sw = 3, n = props.colors.length, dep = n * 60 + 10
      const cv = (a: Pt, b: Pt) => `M${f(a[0])},${f(a[1])}C${f(a[0] + 90)},${f(a[1] + 28)} ${f(b[0] - 90)},${f(b[1] + 28)} ${f(b[0])},${f(b[1])}`
      const all = conn.value.length === n && conn.value.every((c) => c >= 0)
      const body: VNode[] = []
      for (const x of [20, 336]) body.push(RR(x - 4, 26, 72, (dep + 8) * K, 10, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`), ...box(x, 30, 64, dep, 10, 0, ZT, `url(#${u}-gt)`, `url(#${u}-gs)`, sw),
        RR(x - 6, 24, 76, (dep + 12) * K, 14, `fill: none; stroke: ${props.doneColor}; stroke-width: 8; filter: url(#${u}-b1); opacity: ${all ? 0.85 : 0}; transition: opacity .3s`))
      props.rightOrder.forEach((ci, j) => {
        const y = ry(j), c = props.colors[ci], used = conn.value.includes(j)
        body.push(RR(338, y - 22, 64, 44, 10, `fill: ${c}; opacity: ${used ? 0.9 : 0}; filter: url(#${u}-b1); transition: opacity .25s`), RR(344, y - 12, 34, 24, 6, `fill: ${c}; stroke: ${INK}; stroke-width: ${sw * 0.8}`), EL(352, y, 6, 5, 'fill: #05070e'))
      })
      props.colors.forEach((c, i) => {
        const y = ry(i), stub = `M50,${f(y)}H82`
        body.push(P(stub, `fill: none; stroke: ${INK}; stroke-width: 14; stroke-linecap: round`), P(stub, `fill: none; stroke: ${c}; stroke-width: 10; stroke-linecap: round`), C(86, y, 7, `fill: url(#${u}-ct); stroke: ${INK}; stroke-width: ${sw * 0.7}`))
      })
      props.colors.forEach((c, i) => {
        const j = conn.value[i]
        const d = j >= 0 ? cv(L(i), R(j)) : st.drag === i && st.tip ? cv(L(i), st.tip) : ''
        if (!d) return
        body.push(G(undefined, [P(d, `fill: none; stroke: #05070e; stroke-width: 10; opacity: .3; filter: url(#${u}-b2); transform: translate(3px, 9px)`),
          P(d, `fill: none; stroke: ${INK}; stroke-width: 14; stroke-linecap: round`), P(d, `fill: none; stroke: ${c}; stroke-width: 10; stroke-linecap: round`),
          P(d, 'fill: none; stroke: #ffffff; stroke-width: 2.2; opacity: .5; stroke-linecap: round; transform: translate(-1px, -2.5px)')]))
      })
      body.push(hitArea(10, 10, 400, (dep + 10) * K, { label: props.ariaLabel || 'Relier chaque fil à la borne de sa couleur', cursor: 'grab', disabled: props.disabled }, handlers))
      const vb: ViewBox = [0, 8, 420, (dep + 12) * K + 20]
      return mechSvg(u, vb, [], body, props.ariaLabel || 'Câbles à relier', props.disabled)
    }
  },
})
</script>
