<script lang="ts">
/**
 * 36 · Dynamo — une manivelle qui charge une dynamo : chaque tour fait monter l'aiguille d'un cran,
 * elle redescend d'un cran par seconde (decay). Il faut la tenir dans la zone verte pendant holdMs.
 * v-model : niveau (crans, nombre décimal). Émet action { held: true } quand la zone est tenue assez longtemps.
 * Dessin du 30 nov. 2026, comme la manivelle (14) : cadran de la taille de la manivelle, à sa droite,
 * et la lampe en haut, entre les deux (la poignée peut passer devant).
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { S, K, P, EL, G, C, arc, cyl, knurl, well, prism, spinning, plane, flatText, radial, lin, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { palette, type ColorInput } from '../../core/color'

/** manivelle (HX, HY) ; cadran (GX, GY) de rayon GR, face de rayon GF ; lampe en haut (LX, LY) */
const HX = 110, HY = 200, GR = 82, GF = 72, GX = HX + 204, GY = HY - 20, LX = (HX + GX) / 2, LY = HY - 116
const ARM: Pt[] = [[-14, 14], [14, 14], [14, -94], [0, -104], [-14, -94]]
const VB: ViewBox = [HX - 96, LY - 52, GX + GR + 12 - (HX - 96), HY + 66 - (LY - 52)]

export default defineComponent({
  name: 'MpDynamo',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** graduation maximale du cadran */
    maxCrans: { type: Number, default: 10 },
    /** zone verte [début, fin], en crans */
    greenZone: { type: Array as unknown as PropType<[number, number]>, default: () => [4, 6] },
    /** baisse du niveau, en crans par seconde */
    decay: { type: Number, default: 1 },
    /** temps à tenir dans la zone, en ms */
    holdMs: { type: Number, default: 2000 },
    handleColor: { type: [String, Object] as PropType<ColorInput>, default: () => ({ light: '#f6c88a', base: '#c9844a', mid: '#b86f2c', dark: '#9a5a24', deep: '#4a2208' }) },
    zoneColor: { type: String, default: '#19c37d' },
    lampColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const level = useLocalModel<number>(props, emit, 0)
    const st = reactive({ a: 0, hold: 0, ok: false, last: 0 })
    const inZone = (c: number) => c >= props.greenZone[0] && c <= props.greenZone[1]
    watch(() => st.ok, (v) => { if (v) emit('action', { held: true }) })
    const run = () => {
      if (m.running('sp')) return
      m.loop('sp', () => {
        const c = Math.max(0, level.value - props.decay / 10), z = inZone(c)
        st.hold = z ? st.hold + 100 : Math.max(0, st.hold - 300)
        st.ok = (st.ok || st.hold >= props.holdMs) && (z || st.hold > 0)
        level.value = Math.round(c * 100) / 100
        if (c <= 0 && Date.now() - st.last > 800) { m.stop('sp'); st.hold = 0; st.ok = false }
      }, 100)
    }
    const handlers = m.spin(HX, HY - 30 * S, (dl) => { const d = Math.max(0, dl); st.a += d; st.last = Date.now(); level.value = Math.min(props.maxCrans, level.value + d / 360); run() })
    return () => {
      const u = m.u, sw = 3, max = props.maxCrans, c = level.value, hp = palette(props.handleColor)
      const ang = (v: number) => -210 + (v / max) * 240
      const ticks = Array.from({ length: max + 1 }, (_, i) => { const a = (ang(i) * Math.PI) / 180, r1 = (i % 5 ? 0.74 : 0.62) * GF, r2 = 0.87 * GF; return P(`M${f(r1 * Math.cos(a))},${f(r1 * Math.sin(a))}L${f(r2 * Math.cos(a))},${f(r2 * Math.sin(a))}`, `stroke: ${INK}; stroke-width: ${i % 5 === 0 ? 4 : 2.5}`) })
      const [z0, z1] = props.greenZone
      const face = [C(0, 0, GF, `fill: #fbfcff; stroke: ${INK}; stroke-width: 2.5`), ...ticks, P(arc(0, 0, 0.8 * GF, 0.8 * GF, ang(z0), ang(z1)), `fill: none; stroke: ${props.zoneColor}; stroke-width: 11; opacity: .85`)]
      const nums = [0, Math.round(max / 2), max].map((v) => { const a = (ang(v) * Math.PI) / 180; return flatText(GX + 0.48 * GF * Math.cos(a), GY + 0.48 * GF * Math.sin(a) * K, v, 19, '#36405c', { z: 12 }) })
      const r = (st.a * Math.PI) / 180, pr = prism(HX, HY, ARM, st.a, 22, 32)
      const w = well(u, HX, HY, 78, 10, sw, 60), gl = LY - 8 * S
      const lamp = Math.min(1, c / ((z0 + z1) / 2))
      const body = [
        ...w.b,
        ...cyl(HX, HY, 60, -10, 8, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...knurl(HX, HY, 60, -10, 8, sw),
        ...cyl(HX, HY, 28, 8, 24, `url(#${u}-gs)`, `url(#${u}-gt)`, sw),
        ...cyl(GX, GY, GR, 0, 12, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        plane(GX, GY, face, 12),
        plane(GX, GY, [P(arc(0, 0, 0.8 * GF, 0.8 * GF, ang(z0) - 2, ang(z1) + 2), `fill: none; stroke: ${props.zoneColor}; stroke-width: 20; filter: url(#${u}-b2)`)], 12, { style: `opacity: ${st.ok ? 1 : 0}; transition: opacity .2s` }),
        ...nums,
        spinning(GX, GY, 14, -120 + 240 * Math.min(1, c / max), [P(`M-6,11 L0,${f(-0.84 * GF)} L6,11Z`, `fill: ${INK}`), C(0, 0, 9, `fill: #5c667f; stroke: ${INK}; stroke-width: 2`)], 'transform .12s'),
        P(arc(GX, GY - 12 * S, 0.86 * GF, 0.86 * GF * K, 200, 250), 'fill: none; stroke: #ffffff; stroke-width: 6; opacity: .75; stroke-linecap: round'),
        ...cyl(LX, LY, 40, 0, 8, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        EL(LX, gl - 14, 32, 28, `fill: url(#${u}-loff); stroke: ${INK}; stroke-width: ${sw}`),
        G(`opacity: ${f(lamp)}`, [EL(LX, gl - 14, 80, 70, `fill: ${props.lampColor}; opacity: .55; filter: url(#${u}-bg)`), EL(LX, gl - 14, 32, 28, `fill: url(#${u}-lon); stroke: ${INK}; stroke-width: ${sw}`)]),
        EL(LX - 10, gl - 26, 8, 5, 'fill: #ffffff; opacity: .8'),
        P(pr.side, `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(pr.top, `fill: url(#${u}-ct); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        ...cyl(HX, HY, 16, 30, 36, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        G(`transform: translate(${f(HX + 92 * Math.sin(r))}px, ${f(HY - 92 * Math.cos(r) * K)}px)`, [...cyl(0, 0, 15, 30, 98, `url(#${u}-wds)`, `url(#${u}-wood)`, sw), EL(-5, -98 * S - 3, 5, 3, 'fill: #ffffff; opacity: .6')]),
        hitArea(HX - 110, HY - 150, 220, 220, { label: props.ariaLabel || 'Tourner la manivelle de la dynamo', cursor: 'grab', round: true, disabled: props.disabled }, handlers),
      ]
      const defs = [...w.d,
        radial(`${u}-wood`, [[0, hp.light], [0.55, hp.mid], [1, hp.deep]], 0.36, 0.3, 0.75), lin(`${u}-wds`, [[0, hp.deep], [0.3, hp.base], [0.55, hp.dark], [1, hp.deep]]),
        radial(`${u}-lon`, [[0, '#ffffff'], [0.35, '#fff3b0'], [0.75, props.lampColor], [1, props.lampColor]], 0.42, 0.35, 0.7),
        radial(`${u}-loff`, [[0, '#e8ecf3'], [0.5, '#9aa3b8'], [1, '#4a5470']], 0.38, 0.3, 0.75)]
      return mechSvg(u, VB, defs, body, props.ariaLabel || 'Dynamo', props.disabled)
    }
  },
})
</script>
