<script lang="ts">
/**
 * 09 · Case à cocher — une grosse touche carrée qui s'enfonce et s'allume quand elle est cochée.
 * v-model : true = cochée. Émet action { checked }.
 */
import { defineComponent } from 'vue'
import { K, P, G, RR, box, slot, above, plane, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { darken, lighten } from '../../core/color'

const CX = 130, CY = 148, Z = 26
const VB: ViewBox = [28, 72, 204, 154]

export default defineComponent({
  name: 'MpCase',
  props: {
    ...commonProps,
    modelValue: { type: Boolean, default: undefined },
    /** couleur de la touche quand elle est cochée */
    color: { type: String, default: '#3fd892' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const checked = useLocalModel<boolean>(props, emit, false)
    const toggle = () => { checked.value = !checked.value; emit('action', { checked: checked.value }) }
    return () => {
      const u = m.u, sw = 3, on = checked.value
      const s = slot(u, 45, CY - 85 * K, 170, 170, 18, 14, sw, '#262d47', undefined, 'cb')
      const clip = `${u}-cbc`
      const chk = [
        P('M-40,6 L-12,34 L42,-26', `fill: none; stroke: ${darken(props.color, 45)}; stroke-width: 17; stroke-linecap: round; stroke-linejoin: round`),
        P('M-40,2 L-12,30 L42,-30', 'fill: none; stroke: #ffffff; stroke-width: 17; stroke-linecap: round; stroke-linejoin: round'),
      ]
      const cap = [
        ...box(62, CY - 68 * K, 136, 136, 14, -14, Z, `url(#${u}-kt)`, `url(#${u}-ks)`, sw),
        RR(62, CY - 68 * K - Z * 0.714, 136, 136 * K, 14, `fill: ${props.color}; opacity: ${on ? 1 : 0}; transition: opacity .15s`),
        G(`opacity: ${on ? 1 : 0}; transition: opacity .15s`, [plane(CX, CY, chk, Z)]),
      ]
      const dy = on ? 12.9 : 0, tr = on ? 'transform 90ms cubic-bezier(.55,0,.9,.4)' : 'transform 260ms cubic-bezier(.2,1.8,.4,1)'
      const body = [
        ...s.b,
        RR(38, CY - 92 * K, 184, 184 * K, 24, `fill: none; stroke: ${lighten(props.color, 70)}; stroke-width: 10; filter: url(#${u}-b1); opacity: ${on ? 1 : 0}; transition: opacity .2s`),
        G(`clip-path: url(#${clip})`, [G(`transform: translateY(${f(dy)}px); transition: ${tr}`, cap)]),
        hitArea(40, 72, 180, 150, { label: props.ariaLabel || 'Cocher ou décocher la case', disabled: props.disabled, onActivate: toggle }, { onClick: toggle }),
      ]
      return mechSvg(u, VB, [...s.d, above(clip, 40, 220, CY + 85 * K)], body, props.ariaLabel || 'Case à cocher', props.disabled)
    }
  },
})
</script>
