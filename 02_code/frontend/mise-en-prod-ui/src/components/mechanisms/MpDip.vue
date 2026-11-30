<script lang="ts">
/**
 * 24 · Micro-interrupteurs — une rangée de petits interrupteurs (bits), une diode par bit et un écran.
 * v-model : tableau de booléens (bit de poids fort en premier). Émet action { bits, value } à chaque bascule.
 * Dessin à plat (30 nov. 2026) : l'écran en bandeau au-dessus, puis les diodes et les interrupteurs
 * sur toute la largeur, plus espacés, et leurs valeurs en dessous.
 */
import { defineComponent, computed, type PropType } from 'vue'
import { K, S, G, RR, box, led, lcd, flatText, palDefs, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const ZT = 18
/** écran en haut (y, profondeur), rangée de diodes, boîtier (y, profondeur) */
const LY = 18, LD = 46, DY = 74, BY = 104, BD = 100

export default defineComponent({
  name: 'MpDip',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<boolean[]>, default: undefined },
    /** nombre d'interrupteurs si aucun v-model n'est donné */
    count: { type: Number, default: 8 },
    /** inscriptions sous chaque interrupteur (par défaut : valeur du bit, 128 64 32…) */
    labels: { type: Array as PropType<string[]>, default: () => [] },
    /** couleur du boîtier */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#5b8cff' },
    ledColor: { type: String, default: 'var(--mp-info, #ffe066)' },
    /** afficher l'écran avec la valeur décimale */
    showValue: { type: Boolean, default: true },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const bits = useLocalModel<boolean[]>(props, emit, Array.from({ length: props.count }, (_, i) => i === 0 || i === 2))
    const value = computed(() => bits.value.reduce((n, b, i) => n + (b ? 2 ** (bits.value.length - 1 - i) : 0), 0))
    const toggle = (i: number) => { const a = bits.value.slice(); a[i] = !a[i]; bits.value = a; emit('action', { bits: a, value: value.value }) }
    return () => {
      const u = m.u, sw = 3, N = bits.value.length
      // pas entre deux interrupteurs : de quoi remplir une case plate (60 à 110)
      const PITCH = Math.min(110, Math.max(60, 433 / Math.max(1, N - 1)))
      const x0 = 20, xs = Array.from({ length: N }, (_, i) => x0 + 34 + i * PITCH)
      const W = (N - 1) * PITCH + 68
      const sy = BY + 8 * K - ZT * S
      const body = [
        ...(props.showValue ? lcd(u, x0, LY, W, LD, value.value, 34, sw) : []),
        ...xs.flatMap((x, i) => led(u, x, DY, 10, props.ledColor, bits.value[i] ? 1 : 0, sw * 0.7)),
        RR(x0 - 4, BY - 4, W + 8, (BD + 8) * K + 8, 16, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(x0, BY, W, BD, 14, 0, ZT, `url(#${u}-dipt)`, `url(#${u}-dips)`, sw),
        ...xs.flatMap((x, i) => [
          RR(x - 17, sy, 34, 84 * K, 6, `fill: #0b0f1c; stroke: #121829; stroke-width: ${sw * 0.7}`),
          G(`transform: translateY(${f(bits.value[i] ? 0 : 48 * K)}px); transition: transform .1s`, box(x - 15, sy + 4 * K + ZT * S, 30, 30, 5, ZT - 4, ZT + 8, `url(#${u}-kt)`, `url(#${u}-ks)`, sw * 0.8)),
          flatText(x, BY + BD * K + 18, props.labels[i] ?? String(2 ** (N - 1 - i)), N > 8 ? 18 : 24, '#36405c'),
        ]),
        ...xs.map((x, i) => hitArea(x - PITCH / 2 + 2, DY - 14, PITCH - 4, BY + BD * K + 30 - (DY - 14), { label: `Micro-interrupteur ${props.labels[i] ?? 2 ** (N - 1 - i)}`, disabled: props.disabled, onActivate: () => toggle(i) }, { onClick: () => toggle(i) })),
      ]
      const top = props.showValue ? LY - 8 : DY - 16
      const vb: ViewBox = [x0 - 14, top, W + 28, BY + BD * K + 32 - top]
      return mechSvg(u, vb, palDefs(u, 'dip', props.color), body, props.ariaLabel || 'Micro-interrupteurs', props.disabled)
    }
  },
})
</script>
