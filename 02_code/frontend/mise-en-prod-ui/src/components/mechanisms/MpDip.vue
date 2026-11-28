<script lang="ts">
/**
 * 24 · Micro-interrupteurs — une rangée de petits interrupteurs (bits), une diode par bit et un écran.
 * v-model : tableau de booléens (bit de poids fort en premier). Émet action { bits, value } à chaque bascule.
 */
import { defineComponent, computed, type PropType } from 'vue'
import { K, S, G, RR, box, led, lcd, flatText, palDefs, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const PITCH = 45, ZT = 18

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
      const xs = Array.from({ length: N }, (_, i) => 210 + (i - (N - 1) / 2) * PITCH)
      const x0 = xs[0] - 32, W = (N - 1) * PITCH + 64
      const sy = 64 + 18 * K - ZT * S
      const body = [
        ...xs.flatMap((x, i) => led(u, x, 30, 8, props.ledColor, bits.value[i] ? 1 : 0, sw * 0.7)),
        RR(x0 - 4, 60, W + 8, 128 * K + 8, 16, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(x0, 64, W, 120, 14, 0, ZT, `url(#${u}-dipt)`, `url(#${u}-dips)`, sw),
        ...xs.flatMap((x, i) => [
          RR(x - 13, sy, 26, 84 * K, 5, `fill: #0b0f1c; stroke: #121829; stroke-width: ${sw * 0.7}`),
          G(`transform: translateY(${f(bits.value[i] ? 0 : 48 * K)}px); transition: transform .1s`, box(x - 11, sy + 4 * K + ZT * S, 22, 30, 4, ZT - 4, ZT + 8, `url(#${u}-kt)`, `url(#${u}-ks)`, sw * 0.8)),
          flatText(x, 64 + 120 * K + 16, props.labels[i] ?? String(2 ** (N - 1 - i)), N > 8 ? 12 : 15, '#36405c'),
        ]),
        ...(props.showValue ? lcd(u, 210 - 65, 196, 130, 66, value.value, 30, sw) : []),
        ...xs.map((x, i) => hitArea(x - 21, 52, 42, 98, { label: `Micro-interrupteur ${props.labels[i] ?? 2 ** (N - 1 - i)}`, disabled: props.disabled, onActivate: () => toggle(i) }, { onClick: () => toggle(i) })),
      ]
      const vb: ViewBox = [x0 - 18, 5, W + 36, props.showValue ? 252 : 175]
      return mechSvg(u, vb, palDefs(u, 'dip', props.color), body, props.ariaLabel || 'Micro-interrupteurs', props.disabled)
    }
  },
})
</script>
