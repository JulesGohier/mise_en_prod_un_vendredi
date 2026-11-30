<script lang="ts">
/**
 * 25 · Diodes — de grosses diodes carrées ; chaque clic fait passer une diode à l'état suivant, en boucle.
 * v-model : index d'état de chaque diode. Émet action { index, state, states } à chaque clic.
 * Les états (nom + couleur, null = éteinte) sont une prop.
 * Dessin à plat (30 nov. 2026) : 4 diodes par rangée par défaut (au lieu de 2), pour remplir une case plate.
 */
import { defineComponent, type PropType, type VNode } from 'vue'
import { S, well, led, flatText } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

export interface DiodeState { name: string; color: string | null }

export default defineComponent({
  name: 'MpDiodes',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<number[]>, default: undefined },
    /** nombre de diodes si aucun v-model n'est donné */
    count: { type: Number, default: 4 },
    /** diodes par rangée */
    columns: { type: Number, default: 4 },
    /** cycle des états : éteinte, puis chaque couleur */
    states: { type: Array as PropType<DiodeState[]>, default: () => [{ name: 'éteinte', color: null }, { name: 'orange', color: '#ffab5e' }, { name: 'verte', color: '#6ee7b0' }, { name: 'bleue', color: '#7aa2ff' }] },
    /** nom imprimé sous chaque diode (par défaut D1, D2…) */
    labels: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const leds = useLocalModel<number[]>(props, emit, Array.from({ length: props.count }, (_, i) => [0, 1, 2, 0][i % 4]))
    const cycle = (i: number) => {
      const a = leds.value.slice(); a[i] = (a[i] + 1) % props.states.length; leds.value = a
      emit('action', { index: i, state: props.states[a[i]].name, states: a })
    }
    return () => {
      const u = m.u, sw = 3, N = leds.value.length, cols = Math.max(1, props.columns)
      const pos = Array.from({ length: N }, (_, i) => [85 + (i % cols) * 120, 88 + Math.floor(i / cols) * 108] as [number, number])
      const defs: VNode[] = [], body: VNode[] = [], hits: VNode[] = []
      pos.forEach(([x, y], i) => {
        const w = well(u, x, y, 54, 8, sw, 42)
        const s = props.states[leds.value[i] % props.states.length]
        defs.push(...w.d)
        body.push(...w.b, ...led(u, x, y + 8 * S, 31, s.color ?? '#121829', s.color ? 1 : 0, sw), flatText(x, y + 52, props.labels[i] ?? `D${i + 1}`, 22, '#36405c'))
        hits.push(hitArea(x - 52, y - 58, 104, 104, { label: `Changer l’état de la diode ${props.labels[i] ?? i + 1} (${s.name})`, round: true, disabled: props.disabled, onActivate: () => cycle(i) }, { onClick: () => cycle(i) }))
      })
      const rows = Math.ceil(N / cols)
      const vb: ViewBox = [16, 24, Math.min(N, cols) * 120 + 18, rows * 108 + 44]
      return mechSvg(u, vb, defs, [...body, ...hits], props.ariaLabel || 'Diodes', props.disabled)
    }
  },
})
</script>
