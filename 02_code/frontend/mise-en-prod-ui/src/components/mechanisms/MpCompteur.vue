<script lang="ts">
/**
 * 19 · Compteur + / − — un écran à deux chiffres entre deux grosses touches.
 * v-model : valeur de min à max. Émet action { value } à chaque appui.
 */
import { defineComponent } from 'vue'
import { keycap, lcd } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const VB: ViewBox = [2, 38, 356, 108]

export default defineComponent({
  name: 'MpCompteur',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 20 },
    step: { type: Number, default: 1 },
    /** nombre de chiffres affichés (zéros devant) */
    pad: { type: Number, default: 2 },
    minusLabel: { type: String, default: '−' },
    plusLabel: { type: String, default: '+' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const value = useLocalModel<number>(props, emit, 7)
    const bump = (nm: string, d: number) => m.press(nm, 12, () => { value.value = Math.max(props.min, Math.min(props.max, value.value + d)); emit('action', { value: value.value }) })
    return () => {
      const u = m.u, sw = 3
      const km = keycap(u, 'm', 18, 64, 76, 84, props.minusLabel, sw, { size: 46, z: 22, dy: m.keys.m ?? 0 })
      const kp = keycap(u, 'p', 266, 64, 76, 84, props.plusLabel, sw, { size: 46, z: 22, dy: m.keys.p ?? 0 })
      const body = [
        ...lcd(u, 120, 50, 120, 120, String(value.value).padStart(props.pad, '0'), 64, sw),
        ...km.b, ...kp.b,
        hitArea(10, 30, 92, 120, { label: `Retirer ${props.step}`, disabled: props.disabled, onActivate: () => bump('m', -props.step), keys: { ArrowDown: () => bump('m', -props.step), ArrowLeft: () => bump('m', -props.step) } }, { onClick: () => bump('m', -props.step) }),
        hitArea(258, 30, 92, 120, { label: `Ajouter ${props.step}`, disabled: props.disabled, onActivate: () => bump('p', props.step), keys: { ArrowUp: () => bump('p', props.step), ArrowRight: () => bump('p', props.step) } }, { onClick: () => bump('p', props.step) }),
      ]
      return mechSvg(u, VB, [...km.d, ...kp.d], body, props.ariaLabel || 'Compteur', props.disabled)
    }
  },
})
</script>
