<script lang="ts">
/**
 * 17 · Cadran à l'ancienne — disque de téléphone : on prend un trou et on l'amène à la butée.
 * Chaque trou porte son chiffre. Le numéro composé s'écrit au centre ; ⌫ efface, ✓ valide.
 * v-model : le numéro composé (chaîne). Émet digit { digit } à chaque chiffre, action { number } sur ✓.
 */
import { defineComponent, reactive, watch, type PropType, type VNode } from 'vue'
import { K, S, P, E, EL, C, G, band, arc, cyl, knurl, well, keycap, prismStatic, pol, flatText, lin, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CX = 180, CY = 200, R = 92, RH = 20
const VB: ViewBox = [-14, 8, 392, 340]
const holeAng = (k: number) => -30 - (k - 1) * 27
const El = (x: number, y: number, rx: number) => E(x, y, rx, rx * K)

export default defineComponent({
  name: 'MpCadran',
  props: {
    ...commonProps,
    modelValue: { type: String, default: undefined },
    /** chiffres des 10 trous, dans le sens du cadran */
    digits: { type: Array as PropType<string[]>, default: () => ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] },
    /** nombre de chiffres au maximum */
    maxDigits: { type: Number, default: 4 },
    okColor: { type: String, default: '#6ee7b0' },
    clearColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action', 'digit'],
  setup(props, { emit }) {
    const m = useMechanism()
    const num = useLocalModel<string>(props, emit, '')
    const st = reactive({ a: 0, drag: false, msg: '' })
    watch(num, () => { st.msg = '' })
    const yt = CY - 24 * S
    const handlers = m.spin(CX, yt,
      (dl, d) => { if (!d.k) return; d.r = Math.max(0, Math.min(d.max as number, (d.r as number) + dl)); st.a = d.r as number },
      (_p, d) => {
        if (!d.k) return
        const ok = (d.r as number) >= (d.max as number) - 16
        st.drag = false
        if (ok && num.value.length < props.maxDigits) { const dg = props.digits[(d.k as number) - 1]; num.value = num.value + dg; emit('digit', { digit: dg }) }
        st.msg = ok ? (num.value.length >= props.maxDigits ? 'plein' : '') : 'butée'
        m.tween(st, 'a', 0, 120 + (d.r as number) * 1.6)
      },
      (p, d) => {
        m.stop('tw:a')
        const a = m.ang(p, CX, yt) - st.a
        let best = 0, gap = 20
        for (let k = 1; k <= 10; k++) { const gg = Math.abs(((a - holeAng(k) + 540) % 360) - 180); if (gg < gap) { gap = gg; best = k } }
        d.k = best; d.r = st.a; d.max = 80 + (best - 1) * 27
        if (best) st.drag = true
      })
    const clear = () => m.press('clr', 6.6, () => { num.value = '' })
    const validate = () => m.press('ok', 6.6, () => { emit('action', { number: num.value }); num.value = '' })
    return () => {
      const u = m.u, sw = 3
      let walls = '', top = El(CX, yt, 122), rims = ''
      const labels: VNode[] = []
      for (let k = 1; k <= 10; k++) {
        const t = ((holeAng(k) + st.a) * Math.PI) / 180, hx = CX + R * Math.cos(t), hy = CY + R * Math.sin(t) * K
        top += El(hx, hy - 24 * S, RH); walls += El(hx, hy - 24 * S, RH) + El(hx, hy - 16 * S, RH)
        const y0 = hy - 24 * S
        rims += `M${f(hx - RH)},${f(y0)}A${RH},${f(RH * K)} 0 0,0 ${f(hx + RH)},${f(y0)}`
        labels.push(EL(hx, hy - 21 * S, 15, 15 * K, `fill: #f4f6fb; stroke: ${INK}; stroke-width: 2`), flatText(hx, hy - 21 * S, props.digits[k - 1] ?? '', 19, INK))
      }
      top += El(CX, yt, 40)
      const w = well(u, CX, CY, 172, 8, sw, 162)
      const yp = CY - 6 * S
      const [bx, by] = pol(CX, CY, 98, 50)
      const kc = keycap(u, 'clr', 4, 30, 56, 40, '⌫', sw, { size: 22, z: 12, top: props.clearColor, dy: m.keys.clr ?? 0 })
      const ko = keycap(u, 'ok', 300, 30, 56, 40, '✓', sw, { size: 22, z: 12, top: props.okColor, dy: m.keys.ok ?? 0 })
      const body = [
        ...w.b,
        ...cyl(CX, CY, 162, -8, 10, `url(#${u}-gs)`, `url(#${u}-gt)`, sw), ...knurl(CX, CY, 162, -8, 10, sw, undefined, 0.15, 0.3),
        P(arc(CX, CY - 10 * S, 158, 158 * K, 196, 262), 'fill: none; stroke: #ffffff; stroke-width: 3; opacity: .5; stroke-linecap: round'),
        P(E(CX, CY - 10 * S, 134, 134 * K), `fill: #0b0f1c; stroke: ${INK}; stroke-width: ${sw * 0.8}`),
        P(E(CX, yp, 131, 131 * K), `fill: url(#${u}-plt); stroke: ${INK}; stroke-width: ${sw * 0.6}`),
        EL(CX + 8, yp + 8, 124, 124 * K, `fill: #05070e; opacity: .16; filter: url(#${u}-b1)`),
        P(walls, 'fill: #3a4262; fill-rule: evenodd'),
        P(band(CX, yt, CY - 16 * S, 122, 122 * K), `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${sw}`),
        P(top, `fill: url(#${u}-ct); fill-rule: evenodd; stroke: ${INK}; stroke-width: ${sw}`),
        P(rims, 'fill: none; stroke: #ffffff; stroke-width: 2.5; opacity: .7'),
        P(arc(CX, yt, 116, 116 * K, 196, 262), 'fill: none; stroke: #ffffff; stroke-width: 4; opacity: .8; stroke-linecap: round'),
        G(undefined, labels),
        ...cyl(CX, CY, 38, 20, 30, `url(#${u}-cs)`, `url(#${u}-ct)`, sw),
        P(E(CX, CY - 30 * S, 30, 30 * K), `fill: #fff8e6; stroke: ${INK}; stroke-width: ${sw * 0.6}`),
        flatText(CX, CY - 30 * S, num.value || '…', num.value.length > 3 ? 15 : 18, INK),
        ...prismStatic(CX, CY, [[98, -9], [140, -9], [140, 9], [98, 9]], 50, 24, 36, `url(#${u}-ct)`, `url(#${u}-cs)`, sw),
        C(bx, by - 36 * S, 9, `fill: url(#${u}-sp); stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        ...kc.b, ...ko.b,
        hitArea(CX - 170, 84, 340, 236, { label: props.ariaLabel || 'Composer un chiffre : prendre un trou et l’amener à la butée', cursor: 'grab', round: true, disabled: props.disabled }, handlers),
        hitArea(0, 16, 64, 40 * K + 22, { label: 'Effacer le numéro', disabled: props.disabled, onActivate: clear }, { onClick: clear }),
        hitArea(296, 16, 64, 40 * K + 22, { label: 'Valider le numéro', disabled: props.disabled, onActivate: validate }, { onClick: validate }),
      ]
      const defs = [...w.d, ...kc.d, ...ko.d, lin(`${u}-plt`, [[0, '#eef1f6'], [0.35, '#ffffff'], [1, '#e4e8ef']], 0, 0, 0, 1)]
      return mechSvg(u, VB, defs, body, props.ariaLabel || 'Cadran à l’ancienne', props.disabled)
    }
  },
})
</script>
