<script lang="ts">
/**
 * 27 · Matrice lumineuse — une grille de touches rétroéclairées repérées A1, B2…
 * v-model : tableau de booléens, ligne par ligne. Émet action { cells, lit } à chaque bascule (lit = ['A1', …]).
 * Dessin à plat (30 nov. 2026) : les colonnes s'élargissent (jusqu'à 1,6 fois le pas) pour remplir une case plate.
 * cellColors (30 nov. 2026) : une couleur d'éclairage par case (sinon color).
 */
import { defineComponent, type PropType, type VNode } from 'vue'
import { K, S, RR, keycap, slot, flatText } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

/** pas entre deux lignes, profondeur d'une touche ; largeur visée du dessin par rapport à sa hauteur */
const PY = 86, KD = 68, RATIO = 2.75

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
    /** couleur d'éclairage de chaque case, ligne par ligne (null ou absente : color) */
    cellColors: { type: Array as PropType<(string | null)[]>, default: () => [] },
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
      const H = R * PY * K + 52, PX = Math.min(1.6 * PY, Math.max(PY, (RATIO * H - 70) / Cc)), KW = PX - 22
      const s = slot(u, 62, 44, Cc * PX - 2, R * PY - 2, 18, 12, sw, '#121829', '#0b0f1c', 'mx')
      const defs: VNode[] = [...s.d], body: VNode[] = [...s.b], hits: VNode[] = []
      for (let c = 0; c < Cc; c++) body.push(flatText(72 + KW / 2 + c * PX, 28, props.colLabels[c] ?? '', 24, '#36405c'))
      for (let r = 0; r < R; r++) body.push(flatText(40, 44 + (40 + r * PY) * K, props.rowLabels[r] ?? '', 24, '#36405c'))
      for (let r = 0; r < R; r++) for (let c = 0; c < Cc; c++) {
        const i = r * Cc + c, x = 72 + c * PX, y = 44 + (10 + r * PY) * K, on = cells.value[i] ? 1 : 0, col = props.cellColors[i] ?? props.color
        const k = keycap(u, `m${i}`, x, y, KW, KD, '', sw, { z: 12, top: '#aab3c6', lit: [col, on], hole: false, dy: m.keys[`m${i}`] ?? 0 })
        defs.push(...k.d)
        body.push(RR(x - 8, y - 12 * S - 8, KW + 16, KD * K + 16, 16, `fill: ${col}; opacity: ${on ? 0.7 : 0}; filter: url(#${u}-b1); transition: opacity .15s`), ...k.b)
        hits.push(hitArea(x - 6, y - 12 * S - 4, KW + 12, KD * K + 14, { label: `Case ${name(i)}`, disabled: props.disabled, onActivate: () => toggle(i) }, { onClick: () => toggle(i) }))
      }
      const vb: ViewBox = [22, 12, Cc * PX + 50, H]
      return mechSvg(u, vb, defs, [...body, ...hits], props.ariaLabel || 'Matrice lumineuse', props.disabled)
    }
  },
})
</script>
