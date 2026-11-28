<script lang="ts">
/**
 * 05 · Pompe à marteler — chaque coup fait monter la jauge, qui fuit si on s'arrête.
 * Émet action { full: true } quand la jauge atteint 100 %. v-model (optionnel) : niveau de 0 à 100.
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { RR, G, P, btnLook, btnTravel, pushbutton, slot, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const CX = 122, CY = 175, R = 86
const GX = 262, GY = 175 - 120 * 0.7, GW = 58, GD = 240
const VB: ViewBox = [4, 83, 345, 210]

export default defineComponent({
  name: 'MpPompe',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    color: { type: [String, Object] as PropType<ColorInput>, default: '#ff9a4d' },
    /** couleurs des segments de la jauge, du bas vers le haut (autant que de segments) */
    segmentColors: { type: Array as PropType<string[]>, default: () => ['#3fd892', '#3fd892', '#3fd892', '#3fd892', '#3fd892', '#3fd892', '#ffd23f', '#ffd23f', '#ff9a4d', '#ff9a4d'] },
    /** hausse de la jauge par coup, en % */
    step: { type: Number, default: 11 },
    /** fuite, en % toutes les 160 ms */
    leak: { type: Number, default: 2.5 },
    /** délai avant remise à zéro une fois pleine, en ms */
    resetAfter: { type: Number, default: 1600 },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const gauge = useLocalModel<number>(props, emit, 0)
    const st = reactive({ down: false })
    const pump = () => {
      st.down = true
      if (gauge.value >= 100) return
      const g = Math.min(100, gauge.value + props.step)
      gauge.value = g
      if (g >= 100) { m.stop('leak'); emit('action', { full: true }); m.later(() => { gauge.value = 0 }, props.resetAfter); return }
      m.loop('leak', () => { const w = Math.max(0, gauge.value - props.leak); gauge.value = w; if (!w) m.stop('leak') }, 160)
    }
    const handlers = m.drag(pump, undefined, () => { st.down = false })
    return () => {
      const u = m.u, sw = 3
      const pb = pushbutton(u, CX, CY, R, props.color, btnLook(st.down, false, btnTravel(R)), sw)
      const s = slot(u, GX, GY, GW, GD, 10, 10, sw, '#0b0f1c', '#121829', 'g')
      const cols = props.segmentColors, n = cols.length
      const top = GY + s.fo + 8, bot = GY + GD * 0.7 - 6, hseg = (bot - top) / n
      const segs = cols.flatMap((col, i) => {
        const y2 = bot - i * hseg, y1 = y2 - hseg + 3, on = gauge.value > (i * 100) / n
        return [
          RR(GX + 8, y1, GW - 16, y2 - y1, 3, 'fill: #1b2238'),
          G(`opacity: ${on ? 1 : 0}; transition: opacity .1s`, [
            RR(GX + 2, y1 - 4, GW - 4, y2 - y1 + 8, 6, `fill: ${col}; opacity: .55; filter: url(#${u}-b2)`),
            RR(GX + 8, y1, GW - 16, y2 - y1, 3, `fill: ${col}`),
            RR(GX + 10, y1 + 1, GW - 28, 2.5, 1, 'fill: #ffffff; opacity: .6'),
          ]),
        ]
      })
      const ticks = [0, Math.round(n / 2), n].map((i) => P(`M${GX + GW + 6},${f(bot - i * hseg)}H${GX + GW + 18}`, 'stroke: #5c667f; stroke-width: 2.5'))
      const body = [...pb.b, ...s.b, ...segs, ...ticks,
        hitArea(CX - 1.24 * R, CY - 0.7 * R, 2.48 * R, 1.6 * R, { label: props.ariaLabel || 'Marteler le bouton', round: true, disabled: props.disabled, onActivate: () => { pump(); m.later(() => { st.down = false }, 90) } }, handlers)]
      return mechSvg(u, VB, [...pb.d, ...s.d], body, props.ariaLabel || 'Pompe à marteler', props.disabled)
    }
  },
})
</script>
