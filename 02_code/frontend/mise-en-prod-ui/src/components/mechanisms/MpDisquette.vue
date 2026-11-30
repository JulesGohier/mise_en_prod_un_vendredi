<script lang="ts">
/**
 * 30 · Disquette — un lecteur et des disquettes étiquetées ; on en glisse une (ou clic) dans le lecteur, ⏏ l'éjecte.
 * v-model : index de la disquette insérée (−1 = vide). Émet action { index, label } à l'insertion, { index: -1 } à l'éjection.
 * Les disquettes (étiquette, couleur) sont une prop.
 * Dessin à plat (30 nov. 2026) : le lecteur à gauche, les disquettes en ligne à sa droite.
 */
import { defineComponent, reactive, type PropType, type VNode } from 'vue'
import { K, S, G, RR, box, keycap, lcd, flatText, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

export interface Disk { label: string; color: string }
const ZT = 40
/** lecteur : bord gauche, haut du plan, largeur, profondeur ; pas entre deux disquettes */
const DX = 12, DY = 40, DW = 160, DD = 110, PAS = 96

export default defineComponent({
  name: 'MpDisquette',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    disks: { type: Array as PropType<Disk[]>, default: () => [{ label: 'v1', color: '#5b8cff' }, { label: 'v2', color: '#ffd23f' }, { label: 'final_v3', color: '#a77bff' }] },
    /** texte de l'écran quand le lecteur est vide */
    emptyLabel: { type: String, default: '— vide —' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const disk = useLocalModel<number>(props, emit, -1)
    const st = reactive({ held: -1, dx: 0, dy: 0 })
    const home = (i: number): [number, number] => [DX + DW + 18 + i * PAS, 34]
    const insert = (i: number) => { if (disk.value !== i) { disk.value = i; emit('action', { index: i, label: props.disks[i].label }) } }
    const eject = () => m.press('ej', 4.4, () => { if (disk.value >= 0) { disk.value = -1; emit('action', { index: -1 }) } })
    const handlers = m.drag(
      (p, d) => { d.k = -1; props.disks.forEach((_, i) => { const [hx, hy] = home(i); if (disk.value !== i && p.x >= hx && p.x <= hx + 86 && p.y >= hy - 8 && p.y <= hy + 70) d.k = i }); if ((d.k as number) >= 0) Object.assign(st, { held: d.k, dx: 0, dy: 0 }) },
      (p, d) => { if ((d.k as number) >= 0) { st.dx = p.x - d.p0.x; st.dy = p.y - d.p0.y } },
      (p, d) => { const k = d.k as number; if (k < 0) return; const inDrive = p.x > DX - 6 && p.x < DX + DW + 6; Object.assign(st, { held: -1, dx: 0, dy: 0 }); if (inDrive || d.px < 5) insert(k) },
    )
    return () => {
      const u = m.u, sw = 3, ty = DY - ZT * S
      const ej = keycap(u, 'ej', DX + DW - 58, DY + 58 * K, 44, 30, '⏏', sw, { size: 16, z: 8, dy: m.keys.ej ?? 0 })
      const W = DX + DW + 18 + props.disks.length * PAS
      const label = disk.value >= 0 ? props.disks[disk.value].label : props.emptyLabel
      const disks: VNode[] = props.disks.map((dk, i) => {
        const [hx, hy] = home(i), held = st.held === i, inside = disk.value === i
        const x = hx + (held ? st.dx : 0) + (inside ? DX + (DW - 86) / 2 - hx : 0), y = hy + (held ? st.dy : 0) + (inside ? DY - 16 - hy : 0)
        const body = [
          ...box(0, 0, 86, 90, 4, 0, 4, dk.color, '#2a3150', sw),
          RR(22, -4 * S + 2, 42, 34 * K, 2, `fill: #c9d0de; stroke: ${INK}; stroke-width: ${sw * 0.6}`), RR(44, -4 * S + 6, 10, 24 * K, 1, 'fill: #2a3150'),
          RR(10, -4 * S + 42 * K, 66, 42 * K, 3, 'fill: #ffffff'),
          flatText(43, -4 * S + 63 * K, dk.label, dk.label.length > 3 ? 15 : 20, INK),
        ]
        return G(`transform: translate(${f(x)}px, ${f(y)}px); opacity: ${inside ? 0 : 1}; transition: ${held ? 'opacity .2s' : 'transform .3s, opacity .25s'}`, [
          G(`opacity: ${held ? 1 : 0}`, [RR(8, 14, 86, 90 * K, 6, `fill: #05070e; opacity: .4; filter: url(#${u}-b2)`)]),
          G(`transform: translateY(${held ? f(-30 * S) : 0}px); transition: transform .12s`, body),
        ])
      })
      const body = [
        RR(DX - 6, DY - 6, DW + 12, (DD + 8) * K + 26, 14, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(DX, DY, DW, DD, 12, 0, ZT, `url(#${u}-gt)`, `url(#${u}-gs)`, sw),
        RR(DX + 14, ty + 12 * K, DW - 28, 14 * K + 6, 4, `fill: #05070e; stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        G(`transform: translateY(${f(-ZT * S)}px)`, [...lcd(u, DX + 10, DY + 40 * K, 88, 44, label, label.length > 8 ? 13 : 16, sw, { frame: false }), ...ej.b]),
        ...disks,
        hitArea(0, 0, W, 132, { label: props.ariaLabel || 'Glisser une disquette dans le lecteur', cursor: 'grab', disabled: props.disabled }, handlers),
        hitArea(DX + DW - 70, DY - ZT * S + 30 * K, 70, (DD - 30) * K + ZT * S, { label: 'Éjecter la disquette', disabled: props.disabled, onActivate: eject }, { onClick: eject }),
      ]
      const vb: ViewBox = [4, 4, W - 4, 124]
      return mechSvg(u, vb, ej.d, body, props.ariaLabel || 'Disquette', props.disabled)
    }
  },
})
</script>
