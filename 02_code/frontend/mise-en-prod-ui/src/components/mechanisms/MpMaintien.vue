<script lang="ts">
/**
 * 04 · Bouton à maintenir — on garde le doigt dessus jusqu'à ce que la couronne de diodes soit pleine.
 * Émet action { completed: true } quand la charge est complète,
 * action { completed: false, progress } si on lâche avant (progress de 0 à 1).
 * v-model (optionnel) : progression de 0 à 1.
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { K, E, P, btnLook, btnTravel, pushbutton, led } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const CX = 170, CY = 168, R = 92
const VB: ViewBox = [-12, 38, 364, 257]

export default defineComponent({
  name: 'MpMaintien',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** couleur du bouton */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#3fe0c5' },
    /** couleur des diodes de progression (voyants d'information : jaune par défaut) */
    ledColor: { type: String, default: 'var(--mp-info, #ffe066)' },
    /** nombre de diodes de la couronne */
    ledCount: { type: Number, default: 16 },
    /** durée à maintenir, en ms */
    duration: { type: Number, default: 2000 },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const progress = useLocalModel<number>(props, emit, 0)
    const st = reactive({ down: false, done: false })
    const start = () => {
      if (st.done) return
      st.down = true; progress.value = 0
      const step = 50 / props.duration
      m.loop('hold', () => {
        const p = Math.min(1, progress.value + step)
        progress.value = p
        if (p >= 1) {
          m.stop('hold'); st.done = true
          emit('action', { completed: true })
          m.later(() => { st.done = false; progress.value = 0 }, 1800)
        }
      }, 50)
    }
    const release = () => {
      m.stop('hold')
      if (!st.done && progress.value > 0.08) emit('action', { completed: false, progress: progress.value })
      st.down = false
      if (!st.done) progress.value = 0
    }
    const handlers = m.drag(start, undefined, release)
    return () => {
      const u = m.u, sw = 3, n = props.ledCount
      const lit = Math.floor(progress.value * n + 0.001)
      const look = btnLook(st.down || st.done, false, btnTravel(R))
      if (st.done) { look.led = 1; look.glow = 0.85 }
      const pb = pushbutton(u, CX, CY, R, props.color, look, sw, props.ledColor)
      const ring = Array.from({ length: n }, (_, i) => {
        const a = ((-90 + (i * 360) / n) * Math.PI) / 180
        return led(u, CX + 150 * Math.cos(a), CY + 150 * Math.sin(a) * K, 8, props.ledColor, i < lit ? 1 : 0, sw * 0.8)
      }).flat()
      const body = [
        ...ring, ...pb.b,
        P(E(CX, CY, 1.24 * R + 8, (1.24 * R + 8) * K), `fill: none; stroke: ${props.ledColor}; stroke-width: 10; filter: url(#${u}-b1); opacity: ${st.done ? 0.9 : 0}; transition: opacity .2s`),
        hitArea(CX - 1.24 * R, CY - 0.7 * R, 2.48 * R, 1.6 * R, { label: props.ariaLabel || 'Maintenir le bouton enfoncé', round: true, disabled: props.disabled },
          { ...handlers, onKeydown: (ev: KeyboardEvent) => { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat && !st.down) { ev.preventDefault(); start() } }, onKeyup: (ev: KeyboardEvent) => { if (ev.key === ' ' || ev.key === 'Enter') release() } }),
      ]
      return mechSvg(u, VB, pb.d, body, props.ariaLabel || 'Bouton à maintenir', props.disabled)
    }
  },
})
</script>
