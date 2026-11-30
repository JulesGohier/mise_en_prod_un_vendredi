<script lang="ts">
/**
 * 20 · Table de mixage — des curseurs verticaux, chacun avec son écran.
 * v-model : tableau des niveaux (un par curseur, de 0 à max) ; sa longueur fixe le nombre de curseurs.
 * Émet action { levels } quand on lâche un curseur.
 * Dessin à plat (30 nov. 2026) : chaque écran et son nom à gauche de son curseur, plus au-dessus.
 */
import { defineComponent, reactive, type PropType, type VNode } from 'vue'
import { K, S, P, G, box, slot, lcd, above, flatText, palDefs, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

/** largeur d'une voie (écran + curseur) */
const CH = 150

export default defineComponent({
  name: 'MpMixage',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<number[]>, default: undefined },
    /** nombre de curseurs si aucun v-model n'est donné */
    count: { type: Number, default: 3 },
    max: { type: Number, default: 10 },
    /** noms imprimés sous chaque curseur (sinon 1, 2, 3…) */
    names: { type: Array as PropType<string[]>, default: () => [] },
    /** couleur des capuchons (une seule, ou une par curseur) */
    colors: { type: Array as PropType<ColorInput[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const levels = useLocalModel<number[]>(props, emit, Array.from({ length: props.count }, (_, i) => [3, 8, 5, 6, 2, 9][i % 6]))
    const st = reactive({ drag: -1 })
    const span = 120   // course du curseur, dans le plan
    const yOf = (v: number) => 200 - (v / props.max) * span
    const set = (i: number, v: number) => { const a = levels.value.slice(); a[i] = Math.max(0, Math.min(props.max, v)); levels.value = a }
    const fader = (i: number) => m.drag(
      (_p, d) => { d.v0 = levels.value[i]; st.drag = i },
      (p, d) => set(i, (d.v0 as number) + Math.round((d.p0.y - p.y) / (span / props.max))),
      (p, d) => { if (d.px < 5) set(i, levels.value[i] + (p.y < yOf(levels.value[i]) ? 1 : -1)); st.drag = -1; emit('action', { levels: levels.value.slice() }) },
    )
    return () => {
      const u = m.u, sw = 3, N = levels.value.length
      const xs = Array.from({ length: N }, (_, i) => 20 + i * CH + 104)
      const defs: VNode[] = [], body: VNode[] = [], hits: VNode[] = []
      xs.forEach((x, i) => {
        const col = props.colors.length ? props.colors[Math.min(i, props.colors.length - 1)] : null
        if (col) defs.push(...palDefs(u, `c${i}`, col))
        const top = col ? `url(#${u}-c${i}t)` : `url(#${u}-gt)`, side = col ? `url(#${u}-c${i}s)` : `url(#${u}-gs)`
        body.push(...lcd(u, x - 104, 94, 64, 56, levels.value[i], 30, sw))
        const s = slot(u, x - 11, 74, 22, 200, 8, 12, sw, '#0b0f1c', '#121829', `f${i}`)
        defs.push(...s.d); body.push(...s.b)
        for (let j = 0; j <= props.max; j++) {
          const y = yOf(j), major = j % 5 === 0 || j === props.max
          body.push(P(`M${x + 18},${f(y)}H${x + (major ? 32 : 26)}`, `stroke: #5c667f; stroke-width: ${major ? 3 : 2}`))
        }
        body.push(flatText(x - 72, 168, props.names[i] ?? String(i + 1), props.names[i] && props.names[i].length > 4 ? 17 : 21, '#36405c'))
        const clip = `${u}-fc${i}`
        defs.push(above(clip, x - 40, x + 40, 74 + 200 * K))
        const cap = [...box(x - 30, -14 * K, 60, 28, 6, -12, 26, top, side, sw), P(`M${x - 24},${f(-26 * S)}H${x + 24}`, 'stroke: #ffffff; stroke-width: 3; opacity: .85')]
        body.push(G(`clip-path: url(#${clip})`, [G(`transform: translateY(${f(yOf(levels.value[i]))}px); transition: ${st.drag === i ? 'transform 40ms' : 'transform .14s'}`, cap)]))
        hits.push(hitArea(x - 46, 60, 92, 170, {
          label: `Curseur ${props.names[i] ?? i + 1}`, cursor: 'ns-resize', disabled: props.disabled,
          keys: { ArrowUp: () => { set(i, levels.value[i] + 1); emit('action', { levels: levels.value.slice() }) }, ArrowDown: () => { set(i, levels.value[i] - 1); emit('action', { levels: levels.value.slice() }) } },
        }, fader(i)))
      })
      const vb: ViewBox = [6, 44, N * CH + 28, 182]
      return mechSvg(u, vb, defs, [...body, ...hits], props.ariaLabel || 'Table de mixage', props.disabled)
    }
  },
})
</script>
