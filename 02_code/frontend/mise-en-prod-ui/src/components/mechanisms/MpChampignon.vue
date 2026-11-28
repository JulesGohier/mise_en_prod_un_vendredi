<script lang="ts">
/**
 * 02 · Gros champignon — gros bouton d'arrêt à dôme, collerette à rayures.
 * Geste : taper dessus. Émet action { hits } à chaque coup (hits = coups depuis le montage).
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { K, S, E, P, EL, G, arc, band, poly, cyl, well, palDefs, aboveRound, f, rad, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const CX = 180, CY = 172, R = 112
const VB: ViewBox = [38, 65, 284, 213]

export default defineComponent({
  name: 'MpChampignon',
  props: {
    ...commonProps,
    /** couleur du dôme */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#a77bff' },
    /** couleur de la collerette (rayée de noir) */
    collarColor: { type: [String, Object] as PropType<ColorInput>, default: '#ffd23f' },
    /** couleur de l'éclair à chaque coup */
    flashColor: { type: String, default: '#ffd23f' },
  },
  emits: ['action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const st = reactive({ down: false, flash: 0, hits: 0 })
    const hitOnce = () => {
      st.down = false; st.hits++; st.flash = 1
      m.later(() => { st.flash = 0 }, 240)
      emit('action', { hits: st.hits })
    }
    const handlers = m.drag(() => { st.down = true }, undefined, () => hitOnce())
    return () => {
      const u = m.u, sw = 3
      const Rw = 1.18 * R, dw = 0.12 * R, zc = 0.07 * R
      const w = well(u, CX, CY, Rw, dw, sw, R)
      const yct = CY - zc * S
      const collar = typeof props.collarColor === 'string' ? props.collarColor : props.collarColor.base
      const d = [...w.d, ...palDefs(u, 'y', props.collarColor), ...palDefs(u, 'v', props.color)]
      const r1 = 0.62 * R, r2 = 0.97 * R
      let stripes = ''
      for (let i = 0; i < 28; i += 2) {
        const a0 = (i * 360) / 28, sweep = 360 / 28
        const pts: Pt[] = ([[r1, a0], [r2, a0 + 6], [r2, a0 + 6 + sweep], [r1, a0 + sweep]] as Pt[]).map(([rr, aa]) => [CX + rr * Math.cos(rad(aa)), yct + rr * K * Math.sin(rad(aa))])
        stripes += poly(pts)
      }
      const rh = 0.34 * R, zb = zc + 0.2 * R, stemId = `${u}-stem`
      d.push(aboveRound(stemId, CX, yct, rh, 1.3))
      const dy = st.down ? 12 : 0, tr = st.down ? 'transform 60ms ease-in' : 'transform 320ms cubic-bezier(.2,1.9,.4,1)'
      const zr = zb + 0.08 * R, yr = CY - zr * S, yb2 = yr - 0.1 * R * S
      const dome = [
        P(band(CX, yr, CY - zb * S, 0.9 * R, 0.9 * R * K), `fill: url(#${u}-vs); stroke: ${INK}; stroke-width: ${sw}`),
        P(E(CX, yr, 0.9 * R, 0.9 * R * K), `fill: url(#${u}-vc); stroke: ${INK}; stroke-width: ${sw}`),
        P(E(CX, yb2, 0.76 * R, 0.76 * R * K), `fill: url(#${u}-vf); stroke: #34156e; stroke-opacity: .45; stroke-width: ${sw * 0.5}`),
        EL(CX - 0.24 * R, yb2 - 0.22 * R * K, 0.34 * R, 0.22 * R * K, `fill: #ffffff; opacity: .42; filter: url(#${u}-b2)`),
        P(arc(CX, yb2, 0.6 * R, 0.6 * R * K, 205, 248), `fill: none; stroke: #ffffff; stroke-width: ${f(R * 0.05)}; stroke-linecap: round; opacity: .9`),
        P(E(CX, yb2, 0.76 * R, 0.76 * R * K), `fill: #05070e; opacity: ${st.down ? 0.2 : 0}; transition: opacity .08s`),
      ]
      const body = [
        ...w.b,
        P(band(CX, yct, w.yfl, R, R * K), `fill: url(#${u}-ys); stroke: ${INK}; stroke-width: ${sw}`),
        P(E(CX, yct, R, R * K), `fill: ${collar}; stroke: ${INK}; stroke-width: ${sw}`),
        P(stripes, `fill: ${INK}`),
        P(E(CX, yct, r1, r1 * K), `fill: url(#${u}-gt); stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        P(arc(CX, yct, R * 0.985, R * 0.985 * K, 196, 262), `fill: none; stroke: #ffffff; stroke-width: ${sw * 0.7}; opacity: .7; stroke-linecap: round`),
        P(E(CX, yct, rh, rh * K), `fill: #0b0f1c; stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        EL(CX + 0.06 * R, yct + 0.05 * R, 0.92 * R, 0.92 * R * K, `fill: #05070e; opacity: ${st.down ? 0.6 : 0.35}; filter: url(#${u}-b1); transition: opacity .1s`),
        G(`clip-path: url(#${stemId})`, [G(`transform: translateY(${dy}px); transition: ${tr}`, cyl(CX, CY, 0.28 * R, zc - 40, zb, `url(#${u}-gs)`, `url(#${u}-gt)`, sw))]),
        G(`transform: translateY(${dy}px); transition: ${tr}`, dome),
        P(E(CX, yct, R * 1.03, R * 1.03 * K), `fill: none; stroke: ${props.flashColor}; stroke-width: 14; filter: url(#${u}-b1); opacity: ${st.flash}; transition: opacity .25s`),
        hitArea(CX - 0.98 * R, yb2 - 0.8 * R * K - 6, 1.96 * R, 1.9 * R * K + 30, { label: props.ariaLabel || 'Taper sur le champignon', round: true, disabled: props.disabled, onActivate: () => { st.down = true; m.later(hitOnce, 90) } }, handlers),
      ]
      return mechSvg(u, VB, d, body, props.ariaLabel || 'Gros champignon', props.disabled)
    }
  },
})
</script>
