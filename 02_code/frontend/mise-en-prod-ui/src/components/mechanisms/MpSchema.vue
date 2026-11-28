<script lang="ts">
/**
 * 32 · Schéma à tracer — une grille de points sur un écran ; on trace un dessin d'un seul geste en passant sur les points.
 * v-model : le chemin (indices des points dans l'ordre, ligne par ligne). Émet action { path } au lâcher.
 */
import { defineComponent, reactive } from 'vue'
import { K, S, P, EL, slot, line, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const PITCH = 80

export default defineComponent({
  name: 'MpSchema',
  props: {
    ...commonProps,
    modelValue: { type: Array as unknown as () => number[], default: undefined },
    rows: { type: Number, default: 3 },
    cols: { type: Number, default: 3 },
    /** couleur du tracé */
    color: { type: String, default: 'var(--mp-screen-text, #7ef0bd)' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const path = useLocalModel<number[]>(props, emit, [])
    const st = reactive<{ tip: Pt | null }>({ tip: null })
    const dots = (): Pt[] => Array.from({ length: props.rows * props.cols }, (_, i) => [70 + (i % props.cols) * PITCH, 30 + 8 * S + (45 + Math.floor(i / props.cols) * PITCH) * K])
    const hit = (p: { x: number; y: number }) => dots().findIndex(([x, y]) => Math.hypot(p.x - x, (p.y - y) / K) < 28)
    let cur: number[] = []
    const trace = (p: { x: number; y: number }) => { const k = hit(p); if (k >= 0 && !cur.includes(k)) { cur = cur.concat(k); path.value = cur } st.tip = [p.x, p.y] }
    const handlers = m.drag((p) => { cur = []; path.value = []; trace(p) }, (p) => trace(p), () => { st.tip = null; if (cur.length) emit('action', { path: cur.slice() }) })
    return () => {
      const u = m.u, sw = 3, D = dots()
      const w = props.cols * PITCH + 10, dp = props.rows * PITCH + 10
      const s = slot(u, 25, 30, w, dp, 20, 8, sw, `url(#${u}-gl)`, '#0b0f1c', 'pt')
      const pts: Pt[] = path.value.map((i) => D[i]).filter(Boolean)
      if (st.tip && pts.length) pts.push(st.tip)
      const ln = pts.length > 1 ? line(pts) : 'M0,0'
      const body = [
        ...s.b,
        P(ln, `fill: none; stroke: ${props.color}; stroke-width: 16; stroke-linecap: round; stroke-linejoin: round; opacity: .5; filter: url(#${u}-b2)`),
        P(ln, `fill: none; stroke: ${props.color}; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round`),
        ...D.flatMap(([x, y], i) => {
          const on = path.value.includes(i)
          return [EL(x, y, 30, 30 * K, `fill: ${props.color}; opacity: ${on ? 0.6 : 0}; filter: url(#${u}-b2); transition: opacity .15s`), EL(x, y, 18, 18 * K, 'fill: none; stroke: #5c6890; stroke-width: 3'), EL(x, y, 8, 8 * K, `fill: ${on ? props.color : '#8d97ad'}`)]
        }),
        hitArea(25, 30, w, dp * K + 10, { label: props.ariaLabel || 'Tracer le schéma en reliant les points', cursor: 'crosshair', disabled: props.disabled }, handlers),
      ]
      const vb: ViewBox = [14, 18, w + 22, dp * K + 30]
      return mechSvg(u, vb, s.d, body, props.ariaLabel || 'Schéma à tracer', props.disabled)
    }
  },
})
</script>
