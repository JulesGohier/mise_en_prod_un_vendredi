<script lang="ts">
/**
 * 15 · Vanne — un volant sur une vanne en laiton, un manomètre et un écran à côté.
 * Un tour complet de volant = un cran. v-model : nombre de crans (0 à maxCrans).
 * Émet action { crans } quand on lâche le volant. La zone verte du manomètre est réglable.
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { S, P, E, band, arc, cyl, well, prism, spinning, plane, lcd, palDefs, C, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const WX = 138, WY = 192, GX = 302, GY = 150
const SPOKE: Pt[] = [[-6, -8], [6, -8], [6, -74], [-6, -74]]
const VB: ViewBox = [37, 59, 338, 227]

export default defineComponent({
  name: 'MpVanne',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** nombre de crans au maximum (tours de volant pour ouvrir à fond) */
    maxCrans: { type: Number, default: 10 },
    /** zone verte du manomètre, en crans [début, fin] */
    greenZone: { type: Array as unknown as PropType<[number, number]>, default: () => [6, 8] },
    /** couleur du volant */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#5b8cff' },
    /** couleur de la zone verte du manomètre */
    zoneColor: { type: String, default: '#19c37d' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const crans = useLocalModel<number>(props, emit, 0)
    const st = reactive({ a: crans.value * 360 })
    watch(crans, (c) => { if (Math.floor(st.a / 360 + 0.02) !== c) st.a = c * 360 })
    const handlers = m.spin(WX, WY - 60 * S, (dl) => {
      st.a = Math.max(0, Math.min(props.maxCrans * 360, st.a + dl))
      const c = Math.floor(st.a / 360 + 0.02)
      if (c !== crans.value) crans.value = c
    }, () => emit('action', { crans: crans.value }))
    const step = (dir: number) => { const c = Math.max(0, Math.min(props.maxCrans, crans.value + dir)); st.a = c * 360; crans.value = c; emit('action', { crans: c }) }
    return () => {
      const u = m.u, sw = 3, max = props.maxCrans
      const r = (st.a * Math.PI) / 180, v = st.a / 360 / max   // ouverture de 0 à 1
      const spokes = [0, 1, 2].flatMap((i) => {
        const pr = prism(WX, WY, SPOKE, st.a + i * 120, 52, 58)
        return [P(pr.side, `fill: #12286a; stroke: ${INK}; stroke-width: ${sw * 0.8}; stroke-linejoin: round`), P(pr.top, `fill: url(#${u}-wht); stroke: ${INK}; stroke-width: ${sw * 0.8}; stroke-linejoin: round`)]
      })
      const yr0 = WY - 52 * S, yr1 = WY - 62 * S
      const ang = (c: number) => -210 + (c / max) * 240
      const ticks = Array.from({ length: max + 1 }, (_, i) => {
        const a = (ang(i) * Math.PI) / 180, major = i % 5 === 0, r1 = major ? 34 : 40
        return P(`M${f(r1 * Math.cos(a))},${f(r1 * Math.sin(a))}L${f(47 * Math.cos(a))},${f(47 * Math.sin(a))}`, `stroke: ${INK}; stroke-width: ${major ? 3 : 2}`)
      })
      const [z0, z1] = props.greenZone
      const face = [C(0, 0, 54, `fill: #fbfcff; stroke: ${INK}; stroke-width: 2.5`), ...ticks, P(arc(0, 0, 43, 43, ang(z0), ang(z1)), `fill: none; stroke: ${props.zoneColor}; stroke-width: 8; opacity: .85`)]
      const w = well(u, WX, WY, 72, 10, sw, 40)
      const kx = WX + 79 * Math.sin(r), ky = WY - 79 * Math.cos(r) * 0.7
      const body = [
        ...w.b,
        ...cyl(WX, WY, 40, -10, 12, `url(#${u}-br)`, `url(#${u}-brt)`, sw),
        ...cyl(WX, WY, 12, 12, 52, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        ...spokes,
        P(band(WX, yr1, yr0, 88, 88 * 0.7), `fill: url(#${u}-whs); stroke: ${INK}; stroke-width: ${sw}`),
        P(E(WX, yr1, 88, 88 * 0.7) + E(WX, yr1, 70, 70 * 0.7), `fill: url(#${u}-whc); fill-rule: evenodd; stroke: ${INK}; stroke-width: ${sw}`),
        P(arc(WX, yr1, 84, 84 * 0.7, 196, 262), 'fill: none; stroke: #ffffff; stroke-width: 3; opacity: .65; stroke-linecap: round'),
        ...cyl(WX, WY, 20, 56, 66, `url(#${u}-br)`, `url(#${u}-brt)`, sw),
        spinning(kx, ky, 0, 0, cyl(0, 0, 11, 62, 86, `url(#${u}-whs)`, `url(#${u}-whf)`, sw)),
        ...cyl(GX, GY, 62, 0, 12, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        plane(GX, GY, face, 12),
        spinning(GX, GY, 14, -120 + 240 * Math.min(1, v), [P('M-4,8 L0,-44 L4,8Z', `fill: ${INK}`), C(0, 0, 7, `fill: #5c667f; stroke: ${INK}; stroke-width: 2`)], 'transform .2s'),
        P(arc(GX, GY - 12 * S, 46, 46 * 0.7, 200, 250), 'fill: none; stroke: #ffffff; stroke-width: 5; opacity: .75; stroke-linecap: round'),
        ...lcd(u, 248, 232, 108, 58, `${crans.value} / ${max}`, 22, sw),
        hitArea(WX - 110, 60, 220, 220, {
          label: props.ariaLabel || 'Tourner la vanne', cursor: 'grab', round: true, disabled: props.disabled,
          keys: { ArrowRight: () => step(1), ArrowUp: () => step(1), ArrowLeft: () => step(-1), ArrowDown: () => step(-1) },
        }, handlers),
      ]
      return mechSvg(u, VB, [...w.d, ...palDefs(u, 'wh', props.color)], body, props.ariaLabel || 'Vanne', props.disabled)
    }
  },
})
</script>
