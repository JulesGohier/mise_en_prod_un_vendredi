<script lang="ts">
/**
 * 26 · Pads à symboles — des pads lumineux à symbole ; on tape une suite, ⌫ l'efface, ✓ la valide.
 * Une colonne de diodes montre la suite tapée (maxLength au plus ; au-delà, les appuis sont refusés et les diodes clignotent).
 * v-model : la suite (indices des pads). Émet action { sequence, symbols } sur ✓ (la suite est vidée), full quand elle est pleine.
 * Dessin à plat (30 nov. 2026) : ⌫ et ✓ en grandes touches, l'une sous l'autre, à droite des diodes.
 */
import { defineComponent, reactive, type PropType, type VNode } from 'vue'
import { K, S, P, G, RR, C, box, slot, led, keycap, plane, flatText, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { lighten } from '../../core/color'

/** forme dessinée sur un pad : une forme connue, ou un texte court (lettre, chiffre, emoji) */
export interface PadSymbol { shape: 'triangle' | 'circle' | 'square' | 'star' | string; color: string; name?: string }
const glyph = (shape: string): VNode => {
  if (shape === 'triangle') return P('M0,-26 L26,20 L-26,20Z', 'fill: #121829')
  if (shape === 'circle') return C(0, 0, 24, 'fill: #121829')
  if (shape === 'square') return P('M-22,-22h44v44h-44Z', 'fill: #121829')
  if (shape === 'star') return P('M' + Array.from({ length: 10 }, (_, j) => { const a = ((-90 + j * 36) * Math.PI) / 180, r = j % 2 ? 12 : 28; return `${f(Math.cos(a) * r)},${f(Math.sin(a) * r)}` }).join('L') + 'Z', 'fill: #121829')
  return flatText(0, 0, shape, 40, '#121829')
}

export default defineComponent({
  name: 'MpPads',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<number[]>, default: undefined },
    /** pads : forme (triangle, circle, square, star, ou un texte court) et couleur */
    pads: { type: Array as PropType<PadSymbol[]>, default: () => [
      { shape: 'triangle', color: '#ffd23f', name: 'triangle' }, { shape: 'circle', color: '#5b8cff', name: 'rond' },
      { shape: 'square', color: '#3fd892', name: 'carré' }, { shape: 'star', color: '#a77bff', name: 'étoile' }] },
    /** longueur maximale de la suite */
    maxLength: { type: Number, default: 6 },
    okColor: { type: String, default: '#6ee7b0' },
    clearColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action', 'full'],
  setup(props, { emit }) {
    const m = useMechanism()
    const seq = useLocalModel<number[]>(props, emit, [])
    const st = reactive({ flash: -1, full: false })
    const tap = (i: number) => {
      if (seq.value.length >= props.maxLength) { st.full = true; emit('full'); m.later(() => { st.full = false }, 260); return }
      seq.value = seq.value.concat(i); st.flash = i
      m.later(() => { if (st.flash === i) st.flash = -1 }, 180)
    }
    const clear = () => m.press('clr', 6.6, () => { seq.value = [] })
    const validate = () => m.press('ok', 6.6, () => { emit('action', { sequence: seq.value.slice(), symbols: seq.value.map((i) => props.pads[i]?.name ?? props.pads[i]?.shape) }); seq.value = [] })
    return () => {
      const u = m.u, sw = 3, n = props.pads.length, rows = Math.ceil(n / 2)
      const s = slot(u, 18, 22, 236, rows * 110 + 16, 16, 12, sw, '#121829', '#0b0f1c', 'pads')
      const pads = props.pads.flatMap((pd, i) => {
        const r = Math.floor(i / 2), c = i % 2, x = 30 + c * 110, y = 22 + (14 + r * 110) * K, lit = lighten(pd.color, 45)
        return [
          ...box(x, y, 100, 100, 12, -12, 6, pd.color, '#2a3150', sw),
          G(`opacity: ${st.flash === i ? 1 : 0}; transition: opacity .16s`, [RR(x - 6, y - 6 * S - 6, 112, 100 * K + 12, 16, `fill: ${lit}; opacity: .8; filter: url(#${u}-b1)`), RR(x, y - 6 * S, 100, 100 * K, 12, `fill: ${lit}`)]),
          plane(x + 50, y + 50 * K, [glyph(pd.shape)], 6),
        ]
      })
      const L = props.maxLength, gap = Math.min(27, (rows * 110 * K + 40) / L)
      const dots = Array.from({ length: L }, (_, j) => led(u, 302, 34 + j * gap, 9, j < seq.value.length ? props.pads[seq.value[j]]?.color ?? '#ffffff' : '#121829', j < seq.value.length ? (st.full ? 0.15 : 1) : 0, sw * 0.7)).flat()
      const bas = 22 + (rows * 110 + 16) * K, mi = (22 + bas) / 2, KX = 330, KW = 96, KD = 60
      const kc = keycap(u, 'clr', KX, mi - 8 - KD * K, KW, KD, '⌫', sw, { size: 28, z: 12, top: props.clearColor, dy: m.keys.clr ?? 0 })
      const ko = keycap(u, 'ok', KX, mi + 14, KW, KD, '✓', sw, { size: 28, z: 12, top: props.okColor, dy: m.keys.ok ?? 0 })
      const hits = [
        ...props.pads.map((pd, i) => { const r = Math.floor(i / 2), c = i % 2; return hitArea(26 + c * 110, 22 + (14 + r * 110) * K - 8, 108, 100 * K + 16, { label: `Pad ${pd.name ?? pd.shape}`, disabled: props.disabled, onActivate: () => tap(i) }, { onClick: () => tap(i) }) }),
        hitArea(KX - 8, 14, KW + 16, mi - 14, { label: 'Effacer la suite', disabled: props.disabled, onActivate: clear }, { onClick: clear }),
        hitArea(KX - 8, mi, KW + 16, bas - mi + 8, { label: 'Valider la suite', disabled: props.disabled, onActivate: validate }, { onClick: validate }),
      ]
      const vb: ViewBox = [6, 7, KX + KW + 6, Math.max(bas + 8, 34 + L * gap) - 7]
      return mechSvg(u, vb, [...s.d, ...kc.d, ...ko.d], [...s.b, ...pads, ...dots, ...kc.b, ...ko.b, ...hits], props.ariaLabel || 'Pads à symboles', props.disabled)
    }
  },
})
</script>
