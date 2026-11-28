<script lang="ts">
/**
 * 27 · Matrice lumineuse — une grille de touches rétroéclairées repérées A1, B2…
 * v-model : tableau de booléens, ligne par ligne. Émet action { cells, lit } à chaque bascule (lit = ['A1', …]).
 */
import { defineComponent, type PropType, type VNode } from 'vue'
import { K, S, RR, keycap, slot, flatText } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const PITCH = 86

export default defineComponent({
  name: 'MpMatrice',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<boolean[]>, default: undefined },
    rows: { type: Number, default: 3 },
    cols: { type: Number, default: 3 },
    /** repères des colonnes (A, B, C…) */
    colLabels: { type: Array as PropType<string[]>, default: () => ['A', 'B', 'C', 'D', 'E', 'F'] },
    /** repères des lignes (1, 2, 3…) */
    rowLabels: { type: Array as PropType<string[]>, default: () => ['1', '2', '3', '4', '5', '6'] },
    /** couleur de l'éclairage */
    color: { type: String, default: '#ffc94d' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const cells = useLocalModel<boolean[]>(props, emit, Array.from({ length: props.rows * props.cols }, (_, i) => i === 0 || i === 4))
    const name = (i: number) => (props.colLabels[i % props.cols] ?? '') + (props.rowLabels[Math.floor(i / props.cols)] ?? '')
    const toggle = (i: number) => m.press(`m${i}`, 4.4, () => {
      const a = cells.value.slice(); a[i] = !a[i]; cells.value = a
      emit('action', { cells: a, lit: a.map((v, j) => (v ? name(j) : '')).filter(Boolean) })
    })
    return () => {
      const u = m.u, sw = 3, R = props.rows, Cc = props.cols
      const s = slot(u, 62, 44, Cc * PITCH - 2, R * PITCH - 2, 18, 12, sw, '#121829', '#0b0f1c', 'mx')
      const defs: VNode[] = [...s.d], body: VNode[] = [...s.b], hits: VNode[] = []
      for (let c = 0; c < Cc; c++) body.push(flatText(104 + c * PITCH, 28, props.colLabels[c] ?? '', 22, '#36405c'))
      for (let r = 0; r < R; r++) body.push(flatText(40, 44 + (40 + r * PITCH) * K, props.rowLabels[r] ?? '', 22, '#36405c'))
      for (let r = 0; r < R; r++) for (let c = 0; c < Cc; c++) {
        const i = r * Cc + c, x = 72 + c * PITCH, y = 44 + (12 + r * PITCH) * K, on = cells.value[i] ? 1 : 0
        const k = keycap(u, `m${i}`, x, y, 64, 64, '', sw, { z: 12, top: '#aab3c6', lit: [props.color, on], hole: false, dy: m.keys[`m${i}`] ?? 0 })
        defs.push(...k.d)
        body.push(RR(x - 8, y - 12 * S - 8, 80, 64 * K + 16, 16, `fill: ${props.color}; opacity: ${on ? 0.7 : 0}; filter: url(#${u}-b1); transition: opacity .15s`), ...k.b)
        hits.push(hitArea(x - 4, y - 12 * S - 4, 72, 64 * K + 14, { label: `Case ${name(i)}`, disabled: props.disabled, onActivate: () => toggle(i) }, { onClick: () => toggle(i) }))
      }
      const vb: ViewBox = [22, 12, Cc * PITCH + 50, (R * PITCH) * K + 52]
      return mechSvg(u, vb, defs, [...body, ...hits], props.ariaLabel || 'Matrice lumineuse', props.disabled)
    }
  },
})
</script>
