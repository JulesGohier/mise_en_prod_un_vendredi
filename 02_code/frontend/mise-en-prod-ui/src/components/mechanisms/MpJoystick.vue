<script lang="ts">
/**
 * 31 · Joystick — un manche à boule sur pivot ; on l'incline vers une flèche puis on lâche (il revient au centre).
 * v-model : dernière direction envoyée ('up' | 'down' | 'left' | 'right' | ''). Émet action { direction } au lâcher.
 * Clavier : flèches.
 * Dessin du 30 nov. 2026 : manche plus court et flèches plus proches en hauteur, plus grandes, pour grossir dans une case plate.
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { K, S, P, E, EL, G, C, well, plane, radial, f, INK, type Pt } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import { palette, type ColorInput } from '../../core/color'

export type Direction = 'up' | 'down' | 'left' | 'right'
const CX = 180, CY = 205, L = 140, P0 = -40, LIM = 0.44
const VB: ViewBox = [CX - 180, CY - 146, 360, 254]
const TRI: Record<Direction, string> = { up: '0,-21 21,13 -21,13', down: '0,21 21,-13 -21,-13', left: '-21,0 13,-21 13,21', right: '21,0 -13,-21 -13,21' }
const POS: Record<Direction, [number, number]> = { up: [0, -176], down: [0, 124], left: [-148, 0], right: [148, 0] }

export default defineComponent({
  name: 'MpJoystick',
  props: {
    ...commonProps,
    modelValue: { type: String, default: undefined },
    /** directions possibles (les autres flèches ne sont pas dessinées) */
    directions: { type: Array as PropType<Direction[]>, default: () => ['up', 'down', 'left', 'right'] },
    /** couleur de la boule */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#a77bff' },
    /** couleur des flèches allumées */
    arrowColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const last = useLocalModel<string>(props, emit, '')
    const st = reactive({ jx: 0, jy: 0 })
    const dirOf = (x: number, y: number): Direction | '' => {
      if (Math.max(Math.abs(x), Math.abs(y)) < LIM * 0.55) return ''
      const d: Direction = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'
      return props.directions.includes(d) ? d : ''
    }
    const fire = (d: Direction | '') => { if (d) { last.value = d; emit('action', { direction: d }) } }
    const handlers = m.drag(
      () => { m.stop('tw:jx'); m.stop('tw:jy') },
      (p, d) => { st.jx = Math.max(-LIM, Math.min(LIM, (p.x - d.p0.x) / L)); st.jy = Math.max(-LIM, Math.min(LIM, (p.y - d.p0.y) / (L * K))) },
      () => { fire(dirOf(st.jx, st.jy)); m.tween(st, 'jx', 0, 320, true); m.tween(st, 'jy', 0, 320, true) },
    )
    const nudge = (d: Direction) => { const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d]; st.jx = dx * LIM; st.jy = dy * LIM; fire(dirOf(st.jx, st.jy)); m.tween(st, 'jx', 0, 320, true); m.tween(st, 'jy', 0, 320, true) }
    return () => {
      const u = m.u, sw = 3, sx = st.jx, sy = st.jy, cz = Math.sqrt(Math.max(0.3, 1 - sx * sx - sy * sy))
      const scr = (x: number, y: number, z: number): Pt => [CX + x, CY + y * K - z * S]
      const bx = L * sx, by = L * sy, bz = P0 + L * cz, fk = -P0 / (L * cz)
      const Bp = scr(bx, by, bz), Cp = scr(bx * fk, by * fk, 0)
      const vx = Bp[0] - Cp[0], vy = Bp[1] - Cp[1], ln = Math.hypot(vx, vy) || 1, nx = -vy / ln, ny = vx / ln
      const q = (p: Pt, w: number): Pt => [p[0] + nx * w, p[1] + ny * w]
      const now = dirOf(sx, sy), w = well(u, CX, CY, 88, 12, sw, undefined, '#0b0f1c'), bp = palette(props.color)
      const washer = [EL(CX, w.yfl, 64, 64 * K, `fill: url(#${u}-gt); stroke: ${INK}; stroke-width: ${sw * 0.8}`), EL(CX, w.yfl, 46, 46 * K, 'fill: none; stroke: #232a44; stroke-width: 3'), EL(CX, w.yfl, 26, 26 * K, 'fill: #161b2e')]
      const arrows = props.directions.flatMap((d) => {
        const [dx, dy] = POS[d]
        return [
          plane(CX + dx, CY + dy * K, [P(`M${TRI[d].replace(/ /g, 'L')}Z`, `fill: ${now === d ? props.arrowColor : '#8d97ad'}; stroke: ${INK}; stroke-width: 2.5`)]),
          G(`opacity: ${now === d ? 0.9 : 0}`, [plane(CX + dx, CY + dy * K, [P(`M${TRI[d].replace(/ /g, 'L')}Z`, `fill: ${props.arrowColor}; filter: url(#${u}-b2)`)])]),
        ]
      })
      const body = [
        ...w.b,
        G(`clip-path: url(#${w.clip})`, [G(`transform: translate(${f(bx * fk * 0.9)}px, ${f(by * fk * 0.9 * K)}px)`, washer)]),
        P(E(CX, CY, 88 - sw, (88 - sw) * K), `fill: none; stroke: #05070e; stroke-width: 8; opacity: .35; filter: url(#${u}-b2)`),
        ...arrows,
        G(`transform: translate(${f(bx)}px, ${f(by * K)}px)`, [EL(CX + 10, CY + 6, 34, 14, `fill: #05070e; opacity: .4; filter: url(#${u}-b2)`)]),
        P('M' + [q(Cp, 10), q(Bp, 8), q(Bp, -8), q(Cp, -10)].map((p) => `${f(p[0])},${f(p[1])}`).join('L') + 'Z', `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${sw}; stroke-linejoin: round`),
        P(E(Cp[0], Cp[1], 15, 15 * K), `fill: #262d47; stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        G(`transform: translate(${f(Bp[0])}px, ${f(Bp[1])}px)`, [C(0, 0, 33, `fill: url(#${u}-ball); stroke: ${INK}; stroke-width: ${sw}`), EL(-11, -13, 11, 7, 'fill: #ffffff; opacity: .75')]),
        hitArea(CX - 170, CY - 146, 340, 254, {
          label: props.ariaLabel || 'Incliner le joystick', cursor: 'grab', round: true, disabled: props.disabled,
          keys: { ArrowUp: () => nudge('up'), ArrowDown: () => nudge('down'), ArrowLeft: () => nudge('left'), ArrowRight: () => nudge('right') },
        }, handlers),
      ]
      return mechSvg(u, VB, [...w.d, radial(`${u}-ball`, [[0, bp.light], [0.45, bp.base], [1, bp.deep]], 0.36, 0.3, 0.75)], body, props.ariaLabel || 'Joystick', props.disabled)
    }
  },
})
</script>
