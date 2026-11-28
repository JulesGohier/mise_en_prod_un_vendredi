<script lang="ts">
/**
 * 23 · Aiguille à arrêter — un cadran dont l'aiguille balaie ; un appui la lance, un second l'arrête.
 * Émet action { hit, angle } à l'arrêt : hit = aiguille arrêtée dans la zone.
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { S, P, C, arc, cyl, knurl, plane, spinning, btnLook, btnTravel, pushbutton, f, INK } from '../../core/svg'
import { useMechanism, hitArea } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const GX = 140, GY = 172, BX = 322, BY = 214
const VB: ViewBox = [5, 68, 392, 220]

export default defineComponent({
  name: 'MpAiguille',
  props: {
    ...commonProps,
    /** demi-largeur de la zone à viser, en degrés (centrée en haut) */
    zone: { type: Number, default: 20 },
    /** amplitude du balayage de chaque côté, en degrés */
    sweep: { type: Number, default: 80 },
    /** vitesse : période d'un aller-retour complet, en ms */
    period: { type: Number, default: 1630 },
    zoneColor: { type: String, default: '#19c37d' },
    buttonColor: { type: [String, Object] as PropType<ColorInput>, default: '#5b8cff' },
  },
  emits: ['action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const st = reactive({ na: -props.sweep, run: false, down: false, win: false })
    const go = () => {
      st.down = true; m.later(() => { st.down = false }, 120)
      if (!st.run) {
        const t0 = Date.now()
        st.run = true; st.win = false
        m.loop('needle', () => { st.na = props.sweep * Math.sin(((Date.now() - t0) / props.period) * 2 * Math.PI) }, 30)
        return
      }
      m.stop('needle'); st.run = false
      st.win = Math.abs(st.na) <= props.zone
      emit('action', { hit: st.win, angle: st.na })
    }
    return () => {
      const u = m.u, sw = 3, z = props.zone
      const ticks = Array.from({ length: 17 }, (_, i) => {
        const a = ((-170 + i * 10) * Math.PI) / 180, r1 = i % 4 === 0 ? 66 : 72
        return P(`M${f(r1 * Math.cos(a))},${f(r1 * Math.sin(a))}L${f(96 * Math.cos(a))},${f(96 * Math.sin(a))}`, `stroke: ${INK}; stroke-width: ${i % 4 === 0 ? 3 : 2}`)
      })
      const face = [C(0, 0, 108, `fill: #fbfcff; stroke: ${INK}; stroke-width: 3`), P(arc(0, 0, 84, 84, -170, -10), 'fill: none; stroke: #dfe4ee; stroke-width: 22'),
        P(arc(0, 0, 84, 84, -90 - z, -90 + z), `fill: none; stroke: ${props.zoneColor}; stroke-width: 22`), ...ticks]
      const pb = pushbutton(u, BX, BY, 50, props.buttonColor, btnLook(st.down, false, btnTravel(50)), sw)
      const body = [
        ...cyl(GX, GY, 120, 0, 12, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...knurl(GX, GY, 120, 0, 12, sw),
        plane(GX, GY, face, 12),
        plane(GX, GY, [P(arc(0, 0, 84, 84, -92 - z, -88 + z), `fill: none; stroke: ${props.zoneColor}; stroke-width: 34; filter: url(#${u}-b2)`)], 12, { style: `opacity: ${st.win ? 1 : 0}; transition: opacity .2s` }),
        spinning(GX, GY, 16, st.na, [P('M-5,14 L0,-96 L5,14Z', `fill: ${INK}`)]),
        ...cyl(GX, GY, 12, 12, 20, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        P(arc(GX, GY - 12 * S, 100, 100 * 0.7, 200, 250), 'fill: none; stroke: #ffffff; stroke-width: 6; opacity: .7; stroke-linecap: round'),
        ...pb.b,
        hitArea(BX - 64, BY - 46, 128, 104, { label: props.ariaLabel || 'Lancer ou arrêter l’aiguille', round: true, disabled: props.disabled, onActivate: go }, { onClick: go }),
      ]
      return mechSvg(u, VB, pb.d, body, props.ariaLabel || 'Aiguille à arrêter', props.disabled)
    }
  },
})
</script>
