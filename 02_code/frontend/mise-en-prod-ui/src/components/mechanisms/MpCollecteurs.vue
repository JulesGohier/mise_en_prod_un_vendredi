<script lang="ts">
/**
 * 35 · Collecteurs de 1 à N — des touches numérotées dans le désordre ; il faut les presser dans l'ordre croissant.
 * Une erreur remet le compte à 1. v-model : prochain nombre attendu.
 * Émet action { value, correct } à chaque appui, complete quand tout est fait.
 */
import { defineComponent, reactive, watch, type PropType, type VNode } from 'vue'
import { K, S, RR, keycap, lcd } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const shuffle = (n: number) => { const a = Array.from({ length: n }, (_, i) => i + 1); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export default defineComponent({
  name: 'MpCollecteurs',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** nombre de touches */
    count: { type: Number, default: 10 },
    /** ordre des nombres sur les touches (sinon mélangé au hasard) */
    order: { type: Array as PropType<number[]>, default: undefined },
    /** touches par rangée */
    perRow: { type: Number, default: 5 },
    /** couleur des touches déjà validées */
    litColor: { type: String, default: 'var(--mp-info, #ffe066)' },
    /** couleur du halo d'erreur */
    errorColor: { type: String, default: '#ffab5e' },
    /** remélanger quand tout est fait */
    reshuffle: { type: Boolean, default: true },
  },
  emits: ['update:modelValue', 'action', 'complete'],
  setup(props, { emit }) {
    const m = useMechanism()
    const next = useLocalModel<number>(props, emit, 1)
    const st = reactive({ order: props.order ?? shuffle(props.count), err: false })
    watch(() => props.order, (o) => { if (o) st.order = o })
    const tap = (i: number) => m.press(`n${i}`, 7.7, () => {
      if (next.value > props.count) return
      const v = st.order[i]
      if (v < next.value) return
      const correct = v === next.value
      emit('action', { value: v, correct })
      if (correct) {
        next.value = next.value + 1; st.err = false
        if (next.value > props.count) { emit('complete'); m.later(() => { if (props.reshuffle && !props.order) st.order = shuffle(props.count); next.value = 1 }, 1800) }
      } else { next.value = 1; st.err = true; m.later(() => { st.err = false }, 700) }
    })
    return () => {
      const u = m.u, sw = 3, N = st.order.length, cols = Math.min(props.perRow, N), rows = Math.ceil(N / cols)
      const defs: VNode[] = [], body: VNode[] = [], hits: VNode[] = []
      const W = cols * 78 + 10
      body.push(RR(10, 22, W, (rows * 92 + 24) * K + 8, 16, `fill: none; stroke: ${props.errorColor}; stroke-width: 9; filter: url(#${u}-b1); opacity: ${st.err ? 0.9 : 0}; transition: opacity .2s`))
      st.order.forEach((v, i) => {
        const r = Math.floor(i / cols), c = i % cols, x = 22 + c * 78, y = 40 + r * 92 * K
        const k = keycap(u, `n${i}`, x, y, 66, 60, v, sw, { size: 26, z: 14, lit: [props.litColor, v < next.value ? 1 : 0], dy: m.keys[`n${i}`] ?? 0 })
        defs.push(...k.d); body.push(...k.b)
        hits.push(hitArea(x - 4, y - 14 * S - 6, 74, 60 * K + 18, { label: `Touche ${v}`, disabled: props.disabled, onActivate: () => tap(i) }, { onClick: () => tap(i) }))
      })
      const ly = 40 + rows * 92 * K + 4
      const txt = next.value > props.count ? 'OK !' : st.err ? 'ERREUR' : `${next.value - 1} / ${props.count}`
      body.push(...lcd(u, W / 2 + 10 - 80, ly, 160, 42, txt, 20, sw))
      const vb: ViewBox = [-4, 12, Math.max(428, W + 28), ly + 42 * K + 18]
      return mechSvg(u, vb, defs, [...body, ...hits], props.ariaLabel || 'Collecteurs', props.disabled)
    }
  },
})
</script>
