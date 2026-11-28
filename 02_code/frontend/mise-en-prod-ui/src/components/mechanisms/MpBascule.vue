<script lang="ts">
/**
 * 07 · Interrupteur à bascule — bascule I / O au dessus légèrement creusé, dans un cadre.
 * v-model : true = côté « on » enfoncé (éclairé). Émet action { on }.
 * Geste : appuyer sur un côté (clic à gauche ou à droite), ou glisser.
 */
import { defineComponent, reactive, watch } from 'vue'
import { K, S, P, G, RR, box, above, flatText, line, poly, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CX = 170, CY = 168, W = 80, D = 50, HE = 30, HV = 25, ZP = 6
const VB: ViewBox = [42, 94, 256, 146]

export default defineComponent({
  name: 'MpBascule',
  props: {
    ...commonProps,
    modelValue: { type: Boolean, default: undefined },
    /** inscription du côté « on » (droite) */
    onLabel: { type: String, default: 'I' },
    /** inscription du côté « off » (gauche) */
    offLabel: { type: String, default: 'O' },
    /** couleur de l'éclairage côté « on » */
    glowColor: { type: String, default: 'var(--mp-info, #ffe066)' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const on = useLocalModel<boolean>(props, emit, false)
    const st = reactive({ t: on.value ? 7 : -7 })
    watch(on, (v) => m.tween(st, 't', v ? 7 : -7, 120, true))
    const set = (v: boolean) => { if (v !== on.value) { on.value = v; emit('action', { on: v }) } }
    const handlers = m.drag(undefined, undefined, (p, d) => set(d.px < 5 ? p.x > CX : p.x - d.p0.x > 0))
    return () => {
      const u = m.u, sw = 3
      const r = (st.t * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r)
      const rot = (x: number, z: number): Pt => [CX + x * c + (z - ZP) * s, ZP - x * s + (z - ZP) * c]
      const at = (x: number, z: number, y: number): Pt => { const q = rot(x, z); return [q[0], y - q[1] * S] }
      const yb = CY - D * K, yf = CY + D * K, ybot = CY + 64 * K
      const Lb = at(-W, HE, yb), Lf = at(-W, HE, yf), Vb = at(0, HV, yb), Vf = at(0, HV, yf), Rb = at(W, HE, yb), Rf = at(W, HE, yf)
      const zL = rot(-W, HE)[1], zR = rot(W, HE)[1], zV = rot(0, HV)[1]
      const oy = CY - 54 * K - 22 * S, clip = `${u}-rk`
      const glow = on.value ? 0.85 : 0
      const pad = [
        P(poly([Lf, Vf, Rf, [Rf[0], ybot], [Lf[0], ybot]]), `fill: url(#${u}-ks); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(poly([Lb, Vb, Vf, Lf]), `fill: ${st.t > 0 ? '#ffffff' : '#dfe4ee'}; stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(poly([Vb, Rb, Rf, Vf]), `fill: ${st.t > 0 ? '#dfe4ee' : '#ffffff'}; stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(poly([Vb, Rb, Rf, Vf]), `fill: ${props.glowColor}; opacity: ${glow}; transition: opacity .2s`),
        P(line([Vb, Vf]), 'fill: none; stroke: #8d97ad; stroke-width: 2.5'),
        P(line([Lb, Lf]) + line([Rb, Rf]), 'fill: none; stroke: #ffffff; stroke-width: 2.5; opacity: .8; stroke-linecap: round'),
        flatText((Vf[0] + Rf[0]) / 2, CY - ((zV + zR) / 2) * S, props.onLabel, 28, INK),
        flatText((Vf[0] + Lf[0]) / 2, CY - ((zV + zL) / 2) * S, props.offLabel, 28, INK),
      ]
      const body = [
        RR(54, CY - 76 * K, 232, 152 * K + 10, 20, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(60, CY - 70 * K, 220, 140, 18, 0, 22, `url(#${u}-gt)`, `url(#${u}-gs)`, sw),
        RR(84, oy, 172, 108 * K, 10, `fill: #0b0f1c; stroke: ${INK}; stroke-width: ${sw * 0.8}`),
        RR(78, oy - 6, 184, 108 * K + 12, 14, `fill: none; stroke: ${props.glowColor}; stroke-width: 9; filter: url(#${u}-b1); opacity: ${glow}; transition: opacity .2s`),
        G(`clip-path: url(#${clip})`, pad),
        hitArea(55, 94, 230, 140, {
          label: props.ariaLabel || 'Appuyer sur un côté de la bascule', disabled: props.disabled,
          onActivate: () => set(!on.value), keys: { ArrowLeft: () => set(false), ArrowRight: () => set(true) },
        }, handlers),
      ]
      return mechSvg(u, VB, [above(clip, 70, 270, oy + 108 * K)], body, props.ariaLabel || 'Interrupteur à bascule', props.disabled)
    }
  },
})
</script>
