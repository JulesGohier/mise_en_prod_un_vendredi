<script lang="ts">
/**
 * 18 · Curseur à écran — un curseur glisse dans sa fente, l'écran affiche la valeur ; touches −1 / +1.
 * v-model : valeur de min à max. Émet action { value } quand on lâche le curseur ou appuie sur une touche.
 * Dessin à plat (30 nov. 2026) : − à gauche de la fente, + à droite, l'écran au-dessus.
 */
import { defineComponent, reactive } from 'vue'
import { K, S, P, G, box, slot, keycap, lcd, above, flatText, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

/** touches : largeur, profondeur ; fente : bord gauche, largeur, position, profondeur */
const KW = 72, KD = 52, SL = 10 + KW + 14, SWD = 270, SY = 112, SDP = 36
const X0 = SL + 18, X1 = SL + SWD - 18, KX2 = SL + SWD + 14
const VB: ViewBox = [0, 6, KX2 + KW + 10, 174]

export default defineComponent({
  name: 'MpCurseur',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    /** unité affichée après la valeur */
    unit: { type: String, default: '%' },
    /** couleur de la barre de remplissage */
    color: { type: String, default: '#5b8cff' },
    /** pas des touches − / + */
    keyStep: { type: Number, default: 1 },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const value = useLocalModel<number>(props, emit, 63)
    const st = reactive({ drag: false })
    const toX = (v: number) => X0 + ((v - props.min) / (props.max - props.min)) * (X1 - X0)
    const set = (v: number) => { const s = props.step; value.value = Math.max(props.min, Math.min(props.max, Math.round(v / s) * s)) }
    const fromX = (x: number) => props.min + ((x - X0) / (X1 - X0)) * (props.max - props.min)
    const handlers = m.drag((p) => { st.drag = true; set(fromX(p.x)) }, (p) => set(fromX(p.x)), () => { st.drag = false; emit('action', { value: value.value }) })
    const bump = (nm: string, d: number) => m.press(nm, 7.7, () => { set(value.value + d); emit('action', { value: value.value }) })
    return () => {
      const u = m.u, sw = 3, kx = toX(value.value), y0 = SY + 14 * S + 5
      const s = slot(u, SL, SY, SWD, SDP, 10, 14, sw, '#0b0f1c', '#121829', 'sl')
      const bar = `M${SL + 6},${f(y0)}H${f(kx)}V${f(y0 + 12)}H${SL + 6}Z`
      const ticks = Array.from({ length: 11 }, (_, i) => P(`M${f(X0 + (i * (X1 - X0)) / 10)},${f(SY + SDP * K + 8)}V${f(SY + SDP * K + (i % 5 === 0 ? 18 : 13))}`, `stroke: #5c667f; stroke-width: ${i % 5 === 0 ? 3 : 2}`))
      const mid = (props.min + props.max) / 2
      const scale = [[props.min, X0], [mid, (X0 + X1) / 2], [props.max, X1]].map(([v, x]) => flatText(x, SY + SDP * K + 32, Number.isInteger(v) ? v : v.toFixed(1), 17))
      const clip = `${u}-knc`, ky = SY + (SDP * K) / 2 - 32 * K
      const knob = [...box(-18, ky, 36, 64, 7, -10, 30, `url(#${u}-kt)`, `url(#${u}-ks)`, sw),
        ...[0.3, 0.5, 0.7].map((t) => P(`M-10,${f(ky - 30 * S + 64 * K * t)}H10`, 'stroke: #5c667f; stroke-width: 2.5; stroke-linecap: round'))]
      const km = keycap(u, 'm', 10, SY - 10, KW, KD, `−${props.keyStep}`, sw, { size: 24, z: 14, dy: m.keys.m ?? 0 })
      const kp = keycap(u, 'p', KX2, SY - 10, KW, KD, `+${props.keyStep}`, sw, { size: 24, z: 14, dy: m.keys.p ?? 0 })
      const body = [
        ...lcd(u, (X0 + X1) / 2 - 75, 20, 150, 74, `${value.value}${props.unit ? ' ' + props.unit : ''}`, 34, sw),
        ...s.b,
        P(bar, `fill: ${props.color}; opacity: .6; filter: url(#${u}-b2)`), P(bar, `fill: ${props.color}`),
        ...ticks, ...scale,
        G(`clip-path: url(#${clip})`, [G(`transform: translateX(${f(kx)}px); transition: ${st.drag ? 'none' : 'transform .12s'}`, knob)]),
        ...km.b, ...kp.b,
        hitArea(SL - 6, 84, SWD + 12, 92, { label: props.ariaLabel || 'Faire glisser le curseur', cursor: 'ew-resize', disabled: props.disabled, keys: { ArrowRight: () => bump('p', props.keyStep), ArrowLeft: () => bump('m', -props.keyStep) } }, handlers),
        hitArea(4, 66, KW + 12, 104, { label: `Moins ${props.keyStep}`, disabled: props.disabled, onActivate: () => bump('m', -props.keyStep) }, { onClick: () => bump('m', -props.keyStep) }),
        hitArea(KX2 - 6, 66, KW + 12, 104, { label: `Plus ${props.keyStep}`, disabled: props.disabled, onActivate: () => bump('p', props.keyStep) }, { onClick: () => bump('p', props.keyStep) }),
      ]
      return mechSvg(u, VB, [...s.d, above(clip, SL - 10, SL + SWD + 10, SY + SDP * K), ...km.d, ...kp.d], body, props.ariaLabel || 'Curseur à écran', props.disabled)
    }
  },
})
</script>
