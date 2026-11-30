<script lang="ts">
/**
 * 28 · Câble à brancher — une fiche jack au bout d'un câble ; on l'attrape et on la branche sur un port.
 * v-model : index du port branché (−1 = au repos). Émet action { port, label } quand on branche, { port: -1 } quand on débranche.
 * Les ports (nombre, libellés) et les couleurs du câble et de la fiche sont des props.
 * Dessin du 30 nov. 2026 : le câble et sa fiche au repos à gauche, les ports en ligne à droite, plus gros.
 */
import { defineComponent, reactive, watch, type PropType } from 'vue'
import { K, S, P, E, EL, G, band, cyl, knurl, led, flatText, palDefs, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { lighten, type ColorInput } from '../../core/color'

export interface Port { label: string; value?: string | number }
/** ligne des ports, pas entre deux ports, premier port, rayon d'un port ; fiche au repos et sortie du câble, à gauche */
const PY = 110, PAS = 100, PX0 = 170, PR = 38, HOME: [number, number] = [76, PY + 22], GLAND: [number, number] = [26, PY + 50]

export default defineComponent({
  name: 'MpCable',
  props: {
    ...commonProps,
    modelValue: { type: Number, default: undefined },
    /** ports : libellé imprimé (et valeur renvoyée) */
    ports: { type: Array as PropType<Port[]>, default: () => [{ label: '80' }, { label: '443' }, { label: '22' }, { label: '3306' }] },
    /** couleur de la gaine du câble (toute couleur CSS, ex. 'rgb(220 40 90)') */
    cableColor: { type: String, default: '#3d4668' },
    /** couleur de la fiche */
    plugColor: { type: [String, Object] as PropType<ColorInput>, default: '#ffd23f' },
    /** couleur des diodes de port */
    ledColor: { type: String, default: 'var(--mp-info, #ffe066)' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const port = useLocalModel<number>(props, emit, -1)
    const xs = () => props.ports.map((_, i) => PX0 + i * PAS)
    const at = (i: number): [number, number] => (i >= 0 ? [xs()[i], PY] : HOME)
    const st = reactive({ x: at(port.value)[0], y: at(port.value)[1], z: 6, held: false, anim: false, glow: -1 })
    watch(port, (i) => { if (!st.held) { const [x, y] = at(i); Object.assign(st, { x, y, anim: true }); m.later(() => { st.anim = false }, 340) } })
    const handlers = m.drag(
      (p, d) => {
        d.grab = Math.hypot(p.x - st.x, (p.y - (st.y - (st.z + 22) * S)) / 1.4) < 48
        if (!d.grab) return
        if (port.value >= 0) { port.value = -1; emit('action', { port: -1 }) }
        Object.assign(st, { held: true, anim: false }); m.tween(st, 'z', 40, 120)
      },
      (p, d) => { if (d.grab) { st.x = Math.max(24, Math.min(xs()[xs().length - 1] + 40, p.x)); st.y = Math.max(PY - 40, Math.min(PY + 60, p.y + 62 * S)) } },
      (_p, d) => {
        if (!d.grab) return
        const best = xs().findIndex((px) => Math.abs(st.x - px) < PAS / 2 && Math.abs(st.y - PY) < 52)
        if (best >= 0) {
          Object.assign(st, { held: false, x: xs()[best], y: PY })
          m.tween(st, 'z', 6, 240, false, () => { port.value = best; st.glow = best; emit('action', { port: best, label: props.ports[best].label, value: props.ports[best].value ?? props.ports[best].label }); m.later(() => { st.glow = -1 }, 500) })
        } else { m.stop('tw:z'); Object.assign(st, { held: false, anim: true, x: HOME[0], y: HOME[1], z: 6 }); m.later(() => { st.anim = false }, 340) }
      },
    )
    return () => {
      const u = m.u, sw = 3, X = xs(), cable = props.cableColor
      const top = st.y - (st.z + 60) * S, g0: [number, number] = [GLAND[0], GLAND[1] - 14 * S]
      const path = `M${g0[0]},${f(g0[1])}C${g0[0]},${f(g0[1] - 80)} ${f(st.x)},${f(top - 50)} ${f(st.x)},${f(top)}`
      const tip = [...cyl(0, 0, 6, -34, 0, `url(#${u}-cs)`, `url(#${u}-ct)`, sw * 0.7), ...[-12, -22].map((z) => P(band(0, -(z + 3) * S, -z * S, 6.3, 6.3 * K), `fill: ${INK}`)), EL(0, 34 * S, 5, 5 * K, `fill: url(#${u}-ct); stroke: ${INK}; stroke-width: ${sw * 0.6}`)]
      const plug = [
        G(`opacity: ${f(Math.max(0, Math.min(1, (st.z - 8) / 26)))}`, tip),
        ...cyl(0, 0, 16, 0, 44, `url(#${u}-pls)`, `url(#${u}-plf)`, sw),
        ...[-10, -4, 2, 8].map((x) => P(`M${x},${f(-8 * S)}V${f(-36 * S)}`, 'stroke: rgba(0,0,0,.25); stroke-width: 2.5')),
        ...cyl(0, 0, 10, 44, 60, cable, lighten(cable, 75), sw),
      ]
      const portsV = X.flatMap((x, i) => [
        ...led(u, x, PY - 58, 10, props.ledColor, port.value === i ? 1 : 0, sw * 0.7),
        P(E(x, PY, PR + 5, (PR + 5) * K), `fill: ${props.ledColor}; opacity: ${st.glow === i ? 0.9 : 0}; filter: url(#${u}-b1); transition: opacity .3s`),
        ...cyl(x, PY, PR, -4, 6, `url(#${u}-cs)`, `url(#${u}-ct)`, sw), ...knurl(x, PY, PR, -4, 6, sw),
        P(E(x, PY - 6 * S, 16, 16 * K), `fill: #05070e; stroke: ${INK}; stroke-width: ${sw * 0.6}`),
        flatText(x, PY + 56, props.ports[i].label, props.ports[i].label.length > 5 ? 21 : props.ports[i].label.length > 4 ? 24 : 28, '#36405c'),
      ])
      const body = [
        ...portsV,
        ...cyl(HOME[0], HOME[1], 22, -4, 6, `url(#${u}-gs)`, `url(#${u}-gt)`, sw), P(E(HOME[0], HOME[1] - 6 * S, 10, 10 * K), 'fill: #05070e'),
        ...cyl(GLAND[0], GLAND[1], 18, 0, 14, `url(#${u}-gs)`, `url(#${u}-gt)`, sw), P(E(GLAND[0], GLAND[1] - 14 * S, 9, 9 * K), 'fill: #05070e'),
        G(`transform: translate(${f(st.x)}px, ${f(st.y)}px); opacity: ${st.held ? 0.8 : 0.45}`, [EL(8, 6, 24, 10, `fill: #05070e; opacity: .45; filter: url(#${u}-b2)`)]),
        P(path, `fill: none; stroke: ${INK}; stroke-width: 15; stroke-linecap: round`),
        P(path, `fill: none; stroke: ${cable}; stroke-width: 10; stroke-linecap: round`),
        P(path, `fill: none; stroke: ${lighten(cable, 55)}; stroke-width: 2.5; stroke-linecap: round; transform: translate(-2px, -2px)`),
        G(`transform: translate(${f(st.x)}px, ${f(st.y - st.z * S)}px); transition: ${st.anim ? 'transform .32s cubic-bezier(.3,1.3,.5,1)' : 'none'}`, plug),
        hitArea(10, PY - 82, X[X.length - 1] + 50, 168, { label: props.ariaLabel || 'Attraper la fiche et la brancher sur un port', cursor: 'grab', disabled: props.disabled }, handlers),
      ]
      const vb: ViewBox = [-6, PY - 84, X[X.length - 1] + PAS / 2 + 24, 168]
      return mechSvg(u, vb, palDefs(u, 'pl', props.plugColor), body, props.ariaLabel || 'Câble à brancher', props.disabled)
    }
  },
})
</script>
