<script lang="ts">
/**
 * 03 · Bouton sous capot — un capot transparent à charnière protège un bouton.
 * Geste : un clic soulève le capot, un second clic appuie. Le capot se referme seul.
 * Émet action { pressed: true } quand le bouton est enfoncé capot ouvert, et open quand le capot s'ouvre.
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { K, S, P, EL, G, RR, box, btnLook, btnTravel, pushbutton, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const CX = 200, CY = 262, R = 70
const YB = CY - 98 * K, YF = CY + 98 * K, X0 = CX - 102, X1 = CX + 102
const L3 = { x0: 98, W: 204, yb: YB, yf: YF, zh: 40, H: 32 }
// cadrage sur le capot fermé : ouvert, il dépasse vers le haut (le SVG ne coupe pas) ;
// une marge sous les hachures, pour que le capot ne touche pas le bas de la plaque (30 nov. 2026)
const VB: ViewBox = [62, 148, 260, 222]

export default defineComponent({
  name: 'MpSousCapot',
  props: {
    ...commonProps,
    /** couleur du bouton sous le capot */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#ff9a4d' },
    /** teinte du capot transparent (r, g, b sans parenthèses, ex. '255,196,64') */
    lidTint: { type: String, default: '255,196,64' },
    /** couleur des hachures autour du capot */
    stripeColor: { type: String, default: '#ffd23f' },
    /** délai avant fermeture automatique du capot, en ms */
    closeAfter: { type: Number, default: 1400 },
  },
  emits: ['action', 'open'],
  setup(props, { emit }) {
    const m = useMechanism()
    const st = reactive({ th: 0, down: false, open: false })
    let closeT: ReturnType<typeof setTimeout> | undefined
    const activate = () => {
      if (!st.open) { st.open = true; emit('open'); m.tween(st, 'th', 104, 420, true); return }
      if (st.down || st.th < 90) return
      st.down = true
      m.later(() => { st.down = false; emit('action', { pressed: true }) }, 170)
      m.cancel(closeT)
      closeT = m.later(() => { st.open = false; m.tween(st, 'th', 0, 360) }, props.closeAfter)
    }
    /** le capot tourne autour de sa charnière (côté gauche) */
    const lid = (th: number) => {
      const t = (th * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t)
      const Pp = (uu: number, y: number, zz: number): Pt => [L3.x0 + uu * c - zz * s, y - (L3.zh + uu * s + zz * c) * S]
      const path = (pts: Pt[]) => 'M' + pts.map((q) => `${f(q[0])},${f(q[1])}`).join('L') + 'Z'
      const top = [Pp(0, L3.yb, 0), Pp(L3.W, L3.yb, 0), Pp(L3.W, L3.yf, 0), Pp(0, L3.yf, 0)]
      const front = [Pp(0, L3.yf, 0), Pp(L3.W, L3.yf, 0), Pp(L3.W, L3.yf, -L3.H), Pp(0, L3.yf, -L3.H)]
      const side = [Pp(L3.W, L3.yb, 0), Pp(L3.W, L3.yf, 0), Pp(L3.W, L3.yf, -L3.H), Pp(L3.W, L3.yb, -L3.H)]
      const fills = { top: `rgba(${props.lidTint},.34)`, front: `rgba(${props.lidTint},.55)`, side: `rgba(${props.lidTint},.6)` }
      const order: [keyof typeof fills, Pt[]][] = th > 90 ? [['top', top], ['side', side], ['front', front]] : [['side', side], ['front', front], ['top', top]]
      return {
        faces: order.map(([k, pts]) => P(path(pts), `fill: ${fills[k]}; stroke: ${INK}; stroke-width: 3; stroke-linejoin: round`)),
        tab: path([Pp(L3.W - 6, L3.yf, -6), Pp(L3.W + 14, L3.yf, -6), Pp(L3.W + 14, L3.yf, -26), Pp(L3.W - 6, L3.yf, -26)]),
        shine: 'M' + [Pp(16, L3.yb + 8, 0), Pp(L3.W * 0.7, L3.yb + 8, 0)].map((q) => `${f(q[0])},${f(q[1])}`).join('L'),
        lsh: f(0.22 * (1 - Math.min(1, th / 90))),
      }
    }
    return () => {
      const u = m.u, sw = 3
      const look = btnLook(st.down, false, btnTravel(R))
      const pb = pushbutton(u, CX, CY, R, props.color, look, sw)
      const frame = `M${X0 - 8},${f(YB - 8 * K)}H${X1 + 8}V${f(YF + 8 * K)}H${X0 - 8}Z`
      const zh = 40
      const hinge = [...[YB + 10 * K, YF - 34 * K].flatMap((yy) => box(X0 - 22, yy, 26, 24, 4, 0, zh - 4, `url(#${u}-ct)`, `url(#${u}-cs)`, sw)),
        RR(X0 - 8, YB - zh * S - 4, 16, YF - YB + 8, 8, `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${sw}`),
        ...[1, 2, 3].map((i) => P(`M${X0 - 8},${f(YB - zh * S + (i * (YF - YB)) / 4)}H${X0 + 8}`, 'fill: none; stroke: #5c667f; stroke-width: 2'))]
      const l = lid(st.th)
      const body = [
        P(frame, `fill: none; stroke: ${INK}; stroke-width: 9; stroke-linejoin: round`),
        P(frame, `fill: none; stroke: ${props.stripeColor}; stroke-width: 9; stroke-dasharray: 11 11; stroke-linejoin: round`),
        ...pb.b, ...hinge,
        EL(CX + 20, CY + 10, 120, 80, `fill: #05070e; opacity: ${l.lsh}; filter: url(#${u}-b1)`),
        ...l.faces,
        P(l.shine, 'fill: none; stroke: #ffffff; stroke-width: 3; opacity: .6; stroke-linecap: round'),
        P(l.tab, `fill: rgba(140,90,0,.6); stroke: ${INK}; stroke-width: ${sw * 0.6}`),
        hitArea(X0 - 20, YB - zh * S - 20, X1 - X0 + 40, YF - YB + zh * S + 40, { label: props.ariaLabel || 'Soulever le capot, puis appuyer', disabled: props.disabled, onActivate: activate }, { onClick: activate }),
      ]
      return mechSvg(u, VB, pb.d, [G(undefined, body)], props.ariaLabel || 'Bouton sous capot', props.disabled)
    }
  },
})
</script>
