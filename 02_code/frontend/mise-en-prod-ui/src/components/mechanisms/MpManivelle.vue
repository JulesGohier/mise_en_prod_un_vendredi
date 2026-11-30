<script lang="ts">
/**
 * 14 · Manivelle — on fait des tours complets ; un ventilateur tourne avec, l'écran compte les tours.
 * v-model : nombre de tours complets. Émet action { turns } quand on s'arrête de tourner (pause de 650 ms).
 * resetAfter : remise à zéro automatique du compteur après l'arrêt (0 = jamais).
 * Dessin du 30 nov. 2026 : ventilateur de la taille de la manivelle, à sa droite, et l'écran en
 * bandeau au-dessus des deux (la poignée peut passer devant).
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { S, P, EL, G, cyl, knurl, well, prism, spinning, plane, lcd, radial, lin, C, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { palette, type ColorInput } from '../../core/color'

/** manivelle (HX, HY), ventilateur (FX, FY) dans un puits de rayon FR ; écran en haut */
const HX = 110, HY = 200, FR = 76, FX = HX + 202, FY = HY - 16, LY = HY - 134
const ARM: Pt[] = [[-14, 14], [14, 14], [14, -94], [0, -104], [-14, -94]]
const VB: ViewBox = [HX - 96, LY - 10, FX + FR + 12 - (HX - 96), HY + 66 - (LY - 10)]

export default defineComponent({
  name: 'MpManivelle',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** couleur de la poignée (bois par défaut) */
    handleColor: { type: [String, Object] as PropType<ColorInput>, default: () => ({ light: '#f6c88a', base: '#c9844a', mid: '#b86f2c', dark: '#9a5a24', deep: '#4a2208' }) },
    /** couleur du halo du ventilateur quand il tourne */
    fanGlow: { type: String, default: '#3a86ff' },
    /** texte de l'écran avant le nombre */
    unit: { type: String, default: 'TOURS' },
    /** autoriser à tourner en arrière (décompte) */
    allowReverse: { type: Boolean, default: false },
    /** remise à zéro après l'arrêt, en ms (0 = jamais) */
    resetAfter: { type: Number, default: 0 },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const turns = useLocalModel<number>(props, emit, 0)
    const st = reactive({ a: turns.value * 360, last: 0 })
    watch(turns, (t) => { if (Math.floor(st.a / 360) !== t) st.a = t * 360 })
    let pause: ReturnType<typeof setTimeout> | undefined, reset: ReturnType<typeof setTimeout> | undefined
    const handlers = m.spin(HX, HY - 30 * S, (dl) => {
      const d = props.allowReverse ? dl : Math.max(0, dl)
      st.a = Math.max(0, st.a + d); st.last = Date.now()
      const t = Math.floor(st.a / 360)
      if (t !== turns.value) turns.value = t
      m.cancel(pause); m.cancel(reset)
      pause = m.later(() => {
        emit('action', { turns: turns.value })
        if (props.resetAfter > 0) reset = m.later(() => { st.a = 0; turns.value = 0 }, props.resetAfter)
      }, 650)
    })
    return () => {
      const u = m.u, sw = 3, hp = palette(props.handleColor)
      const r = (st.a * Math.PI) / 180, pr = prism(HX, HY, ARM, st.a, 22, 32)
      const tip: Pt = [92 * Math.sin(r), -92 * Math.cos(r)]
      const recent = Date.now() - st.last < 600
      const w1 = well(u, HX, HY, 78, 10, sw, 60), w2 = well(u, FX, FY, FR, 16, sw, undefined, '#0b0f1c')
      const blades = Array.from({ length: 5 }, (_, i) => P('M0,0 C13,-18 33,-38 18,-59 C5,-51 -5,-25 0,0Z', `fill: #c9d0de; stroke: ${INK}; stroke-width: 2.5`, { transform: `rotate(${i * 72})` }))
      const grille = [...[66, 48, 30].map((rr) => C(0, 0, rr, 'fill: none; stroke: #aab3c6; stroke-width: 3.5')), P('M-69,0H69M0,-69V69', 'stroke: #aab3c6; stroke-width: 3.5')]
      const handle = [...cyl(0, 0, 15, 30, 98, `url(#${u}-wds)`, `url(#${u}-wood)`, sw), EL(-5, -98 * S - 3, 5, 3, 'fill: #ffffff; opacity: .6')]
      const body = [
        ...lcd(u, (HX + FX) / 2 - 110, LY, 220, 44, `${props.unit} ${turns.value}`.trim(), 26, sw),
        ...w1.b,
        ...cyl(HX, HY, 60, -10, 8, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...knurl(HX, HY, 60, -10, 8, sw),
        ...cyl(HX, HY, 28, 8, 24, `url(#${u}-gs)`, `url(#${u}-gt)`, sw),
        ...w2.b,
        EL(FX, w2.yfl, FR - 6, (FR - 6) * 0.7, `fill: ${props.fanGlow}; opacity: ${recent ? 0.75 : 0}; filter: url(#${u}-b1); transition: opacity .3s`),
        spinning(FX, FY, -14, st.a * 2.5, [...blades, C(0, 0, 11, `fill: #5c667f; stroke: ${INK}; stroke-width: 2`)]),
        plane(FX, FY, grille, 1),
        P(pr.side, `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(pr.top, `fill: url(#${u}-ct); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        ...cyl(HX, HY, 16, 30, 36, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        G(`transform: translate(${f(HX + tip[0])}px, ${f(HY + tip[1] * 0.7)}px)`, handle),
        hitArea(HX - 110, HY - 150, 220, 220, { label: props.ariaLabel || 'Tourner la manivelle', cursor: 'grab', round: true, disabled: props.disabled }, handlers),
      ]
      const defs = [...w1.d, ...w2.d,
        radial(`${u}-wood`, [[0, hp.light], [0.55, hp.mid], [1, hp.deep]], 0.36, 0.3, 0.75),
        lin(`${u}-wds`, [[0, hp.deep], [0.3, hp.base], [0.55, hp.dark], [1, hp.deep]])]
      return mechSvg(u, VB, defs, body, props.ariaLabel || 'Manivelle', props.disabled)
    }
  },
})
</script>
