<script lang="ts">
/**
 * 11 · Radar à recentrer — un point lumineux dérive sur l'écran radar ; il faut l'attraper
 * et le ramener dans le cercle central. Il se verrouille, puis repart après un moment.
 * Émet action { locked: true } à chaque recentrage réussi.
 */
import { defineComponent, reactive, onMounted } from 'vue'
import { K, S, P, E, EL, G, C, arc, well, plane, radial, f, INK } from '../../core/svg'
import { useMechanism, hitArea } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CX = 165, CY = 160
const VB: ViewBox = [14, 52, 302, 216]

export default defineComponent({
  name: 'MpRadar',
  props: {
    ...commonProps,
    /** couleur du balayage et du point */
    color: { type: String, default: '#6ee7b0' },
    /** rayon de la zone centrale où le point se verrouille */
    tolerance: { type: Number, default: 20 },
    /** vitesse maximale de dérive (unités du repère par pas de 90 ms) */
    drift: { type: Number, default: 1.4 },
    /** délai avant que le point reparte après verrouillage, en ms (0 = reste verrouillé) */
    relockAfter: { type: Number, default: 2600 },
  },
  emits: ['action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const a0 = Math.random() * 6.28
    const st = reactive({ tx: 80 * Math.cos(a0), ty: 80 * Math.sin(a0), vx: 0.6, vy: -0.4, held: false, locked: false })
    const yfl = CY + 10 * S
    const driftStep = () => {
      if (st.held || st.locked || props.disabled) return
      const lim = props.drift
      let vx = Math.max(-lim, Math.min(lim, st.vx + (Math.random() - 0.5) * 0.5)), vy = Math.max(-lim, Math.min(lim, st.vy + (Math.random() - 0.5) * 0.5))
      let tx = st.tx + vx, ty = st.ty + vy
      const r = Math.hypot(tx, ty)
      if (r > 106) { tx *= 106 / r; ty *= 106 / r; vx = -vx; vy = -vy }
      if (r < 30) { vx += (tx / (r || 1)) * 0.3; vy += (ty / (r || 1)) * 0.3 }
      Object.assign(st, { tx, ty, vx, vy })
    }
    onMounted(() => m.loop('drift', driftStep, 90))
    const handlers = m.drag(
      (p, d) => { d.ok = !st.locked && Math.hypot(p.x - (CX + st.tx), (p.y - (yfl + st.ty * K)) / K) < 44; if (d.ok) { d.o = [st.tx - (p.x - CX), st.ty - (p.y - yfl) / K]; st.held = true } },
      (p, d) => {
        if (!d.ok) return
        const o = d.o as [number, number]
        let tx = p.x - CX + o[0], ty = (p.y - yfl) / K + o[1]
        const r = Math.hypot(tx, ty)
        if (r > 110) { tx *= 110 / r; ty *= 110 / r }
        st.tx = tx; st.ty = ty
      },
      (_p, d) => {
        if (!d.ok) return
        st.held = false
        if (Math.hypot(st.tx, st.ty) < props.tolerance) {
          Object.assign(st, { locked: true, tx: 0, ty: 0 })
          emit('action', { locked: true })
          if (props.relockAfter > 0) m.later(() => { const a = Math.random() * 6.28; Object.assign(st, { locked: false, tx: 85 * Math.cos(a), ty: 85 * Math.sin(a) }) }, props.relockAfter)
        }
      },
    )
    return () => {
      const u = m.u, sw = 3, col = props.color
      const w = well(u, CX, CY, 130, 10, sw, undefined, `url(#${u}-rad)`)
      const grid = [
        ...[36, 72, 108].map((r) => C(0, 0, r, `fill: none; stroke: ${col}; stroke-width: 2; opacity: .4`)),
        P('M-118,0H118M0,-118V118', `stroke: ${col}; stroke-width: 2; opacity: .4`),
        P('M0,0L0,-116A116,116 0 0,1 82,-82Z', `fill: ${col}; opacity: .14`),
      ]
      const lock = st.locked ? 1 : 0
      const blip = plane(0, 0, [C(0, 0, 18, `fill: ${col}; opacity: .45; filter: url(#${u}-b2)`), C(0, 0, 9, `fill: #ffffff; stroke: ${INK}; stroke-width: 2`), C(0, 0, 15, `fill: none; stroke: ${col}; stroke-width: 2.5`)])
      const body = [
        ...w.b,
        P(E(CX, CY, 134, 134 * K), `fill: none; stroke: url(#${u}-cs); stroke-width: 9`),
        P(E(CX, CY, 138.5, 138.5 * K), `fill: none; stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        plane(CX, yfl, grid),
        plane(CX, yfl, [C(0, 0, props.tolerance, `fill: none; stroke: ${col}; stroke-width: 3`)]),
        G(`opacity: ${lock}; transition: opacity .2s`, [plane(CX, yfl, [C(0, 0, props.tolerance + 6, `fill: ${col}; opacity: .5; filter: url(#${u}-b2)`), C(0, 0, props.tolerance, 'fill: none; stroke: #ffffff; stroke-width: 4')])]),
        G(`transform: translate(${f(CX + st.tx)}px, ${f(yfl + st.ty * K)}px); transition: ${st.locked ? 'transform .25s cubic-bezier(.3,1.5,.5,1)' : 'none'}`, [blip]),
        P(arc(CX, CY, 120, 120 * K, 200, 250), 'fill: none; stroke: #ffffff; stroke-width: 4; opacity: .25; stroke-linecap: round'),
        hitArea(CX - 135, CY - 98, 270, 196, { label: props.ariaLabel || 'Attraper le point lumineux et le ramener au centre', cursor: 'grab', round: true, disabled: props.disabled }, handlers),
      ]
      return mechSvg(u, VB, [...w.d, radial(`${u}-rad`, [[0, '#123a2a'], [0.7, '#0a1f18'], [1, '#05100c']], 0.5, 0.45, 0.6)], body, props.ariaLabel || 'Radar à recentrer', props.disabled)
    }
  },
})
</script>
