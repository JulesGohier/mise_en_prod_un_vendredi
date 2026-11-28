/**
 * Pièces SVG communes à tous les mécanismes.
 *
 * Vue plongeante « 2,5D » : un point du plan de la plaque (x, y) à la hauteur z
 * s'affiche en (x, y·K − z·S). K écrase le plan, S écrase les hauteurs.
 * Lumière en haut à gauche, contours à l'encre.
 *
 * Chaque fonction renvoie des VNodes Vue (h()) : on les assemble dans le
 * rendu d'un mécanisme comme des briques. Les fonctions qui ont besoin de
 * définitions (dégradés, découpes) renvoient { d, b } : d va dans <defs>, b dans le dessin.
 */
import { h, type VNode, type VNodeArrayChildren } from 'vue'
import { palette, type ColorInput } from './color'

export const K = 0.7
export const S = Math.sqrt(1 - K * K)
/** couleur d'encre des contours (jeton CSS, valeur de repli) */
export const INK = 'var(--mp-ink, #121829)'

export type Kids = VNodeArrayChildren
export interface Part { d: VNode[]; b: VNode[] }

/** arrondi à 2 décimales pour des chemins lisibles */
export const f = (v: number): number => Math.round(v * 100) / 100
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
export const rad = (deg: number): number => (deg * Math.PI) / 180

// ---------- chemins ----------
export const E = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${f(cx - rx)},${f(cy)}a${f(rx)},${f(ry)} 0 1,0 ${f(2 * rx)},0a${f(rx)},${f(ry)} 0 1,0 ${f(-2 * rx)},0Z`
/** bande verticale d'un cylindre, entre son haut (yt) et son bas (yb) */
export const band = (cx: number, yt: number, yb: number, r: number, ry: number): string =>
  `M${f(cx - r)},${f(yt)}A${f(r)},${f(ry)} 0 0,0 ${f(cx + r)},${f(yt)}L${f(cx + r)},${f(yb)}A${f(r)},${f(ry)} 0 0,1 ${f(cx - r)},${f(yb)}Z`
export const arc = (cx: number, cy: number, r: number, ry: number, a0: number, a1: number): string => {
  const p = (a: number) => [cx + r * Math.cos(rad(a)), cy + ry * Math.sin(rad(a))]
  const [x0, y0] = p(a0), [x1, y1] = p(a1)
  return `M${f(x0)},${f(y0)}A${f(r)},${f(ry)} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0},${a1 > a0 ? 1 : 0} ${f(x1)},${f(y1)}`
}
export type Pt = [number, number]
export const poly = (pts: Pt[]): string => 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join('L') + 'Z'
export const line = (pts: Pt[]): string => 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join('L')
/** enveloppe convexe (pour les volumes extrudés vus de biais) */
export function hull(pts: Pt[]): Pt[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: Pt[] = [], up: Pt[] = []
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}
/** point du plan autour de (cx, cy), projeté à la hauteur z */
export const pj = (cx: number, cy: number, dx: number, dy: number, z = 0): Pt => [cx + dx, cy + dy * K - z * S]
/** point sur un cercle du plan (angle en degrés) */
export const pol = (cx: number, cy: number, r: number, a: number): Pt => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a)) * K]
/** polygone du plan extrudé entre z0 et z1, tourné de a degrés : dessus + flanc */
export function prism(cx: number, cy: number, shape: Pt[], a: number, z0: number, z1: number): { top: string; side: string } {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a))
  const rot = shape.map(([x, y]) => [x * c - y * s, x * s + y * c] as Pt)
  const top = rot.map(([x, y]) => pj(cx, cy, x, y, z1))
  const bot = rot.map(([x, y]) => pj(cx, cy, x, y, z0))
  return { top: poly(top), side: poly(hull(top.concat(bot))) }
}

// ---------- éléments ----------
type Attrs = Record<string, unknown>
export const P = (d: string, style: string, attrs: Attrs = {}): VNode => h('path', { d, style, ...attrs })
export const EL = (cx: number, cy: number, rx: number, ry: number, style: string, attrs: Attrs = {}): VNode =>
  h('ellipse', { cx: f(cx), cy: f(cy), rx: f(rx), ry: f(ry), style, ...attrs })
export const RR = (x: number, y: number, w: number, hh: number, r: number, style: string, attrs: Attrs = {}): VNode =>
  h('rect', { x: f(x), y: f(y), width: f(w), height: f(hh), rx: f(r), ry: f(Math.min(r * K, hh / 2)), style, ...attrs })
export const C = (cx: number, cy: number, r: number, style: string): VNode => h('circle', { cx: f(cx), cy: f(cy), r: f(r), style })
export const G = (style: string | undefined, kids: Kids, attrs: Attrs = {}): VNode => h('g', style ? { style, ...attrs } : attrs, kids)
/** groupe dessiné dans le plan de la plaque (coordonnées non écrasées), centré en (cx, cy), à la hauteur z */
export const plane = (cx: number, cy: number, kids: Kids, z = 0, attrs: Attrs = {}): VNode =>
  h('g', { transform: `translate(${f(cx)} ${f(cy - z * S)}) scale(1 ${K})`, ...attrs }, kids)
/** groupe qui tourne dans le plan de la plaque (rotation d'abord, écrasement ensuite) */
export const spinning = (cx: number, cy: number, z: number, angle: number, kids: Kids, trans = 'none'): VNode =>
  h('g', { style: `transform: translate(${f(cx)}px, ${f(cy - z * S)}px) scale(1, ${K}) rotate(${f(angle)}deg); transition: ${trans}` }, kids)

export interface TextOpts { anchor?: 'start' | 'middle' | 'end'; weight?: number; family?: string; z?: number; glow?: string; u?: string; attrs?: Attrs }
const MONO = "'JetBrains Mono', ui-monospace, monospace"
/** texte imprimé à plat sur une surface (écrasé comme la plaque) */
export function flatText(x: number, y: number, text: string | number, size: number, color = '#36405c', o: TextOpts = {}): VNode {
  const style = `font: ${o.weight ?? 800} ${size}px ${o.family ?? MONO}; fill: ${color}`
  const t = (extra = '') => h('text', { x: 0, y: 0, 'text-anchor': o.anchor ?? 'middle', 'dominant-baseline': 'central', style: style + extra }, String(text))
  return h('g', { transform: `translate(${f(x)} ${f(y - (o.z ?? 0) * S)}) scale(1 ${K})`, 'pointer-events': 'none', ...o.attrs },
    o.glow && o.u ? [t(`; opacity: .8; filter: url(#${o.u}-b3)`), t()] : [t()])
}

// ---------- définitions ----------
type Stop = [number, string, number?]
const stops = (lst: Stop[]) => lst.map(([o, c, a]) => h('stop', { offset: o, style: `stop-color: ${c}${a !== undefined ? `; stop-opacity: ${a}` : ''}` }))
export const lin = (id: string, lst: Stop[], x1 = 0, y1 = 0, x2 = 1, y2 = 0): VNode => h('linearGradient', { id, x1, y1, x2, y2 }, stops(lst))
export const radial = (id: string, lst: Stop[], cx = 0.5, cy = 0.5, r = 0.5): VNode => h('radialGradient', { id, cx, cy, r }, stops(lst))
export const blur = (id: string, sd: number): VNode =>
  h('filter', { id, x: '-60%', y: '-60%', width: '220%', height: '220%' }, [h('feGaussianBlur', { stdDeviation: sd })])
export const clipDef = (id: string, d: string): VNode => h('clipPath', { id }, [h('path', { d })])

/**
 * Dégradés communs d'un mécanisme. u = préfixe unique de l'instance.
 * wl/fl : murs et fond de cuvette · gs/gt : graphite (flanc/dessus) · cs/ct : chrome
 * ks/kt : touche claire · gl : verre d'écran · lo : diode éteinte · sp : bille chromée
 * b1, b2, b3, bg : flous (halos, ombres)
 */
export function sharedDefs(u: string): VNode[] {
  return [
    lin(`${u}-wl`, [[0, '#4f5973'], [0.45, '#848ea6'], [1, '#c9d0de']], 0.1, 0, 0.7, 1),
    lin(`${u}-fl`, [[0, '#9ea8ba'], [0.45, '#c9d0dc'], [1, '#dfe4ee']], 0, 0, 0, 1),
    lin(`${u}-gs`, [[0, '#161b2e'], [0.1, '#2b3352'], [0.24, '#66718f'], [0.32, '#8b96b5'], [0.45, '#46506d'], [0.68, '#262e4a'], [0.86, '#3f4966'], [1, '#141929']]),
    lin(`${u}-gt`, [[0, '#8a95b3'], [0.35, '#5a6585'], [0.75, '#343c5a'], [1, '#232a44']], 0.15, 0, 0.85, 1),
    lin(`${u}-cs`, [[0, '#5d6780'], [0.1, '#8f99b0'], [0.24, '#eef1f7'], [0.32, '#ffffff'], [0.46, '#b4bccc'], [0.64, '#7d879e'], [0.82, '#a9b2c4'], [0.93, '#737d94'], [1, '#4f5870']]),
    lin(`${u}-ct`, [[0, '#ffffff'], [0.38, '#e6eaf2'], [0.7, '#b9c1d1'], [1, '#8d97ad']], 0.15, 0, 0.85, 1),
    lin(`${u}-ks`, [[0, '#7d879e'], [0.15, '#c9d0de'], [0.5, '#aab3c6'], [1, '#5c667f']]),
    lin(`${u}-kt`, [[0, '#ffffff'], [0.6, '#eef1f6'], [1, '#c9d0de']], 0, 0, 0, 1),
    lin(`${u}-gl`, [[0, '#1b2238'], [0.5, '#0b1020'], [1, '#05070e']], 0, 0, 0, 1),
    radial(`${u}-lo`, [[0, '#5c6582'], [0.7, '#262d47'], [1, '#161b2e']], 0.4, 0.32, 0.7),
    radial(`${u}-sp`, [[0, '#ffffff'], [0.5, '#d5dbe6'], [1, '#6b7489']], 0.38, 0.3, 0.75),
    lin(`${u}-br`, [[0, '#8a6d1c'], [0.25, '#f4e3b0'], [0.45, '#d9bd6a'], [0.75, '#a8862c'], [1, '#6e5310']]),
    lin(`${u}-brt`, [[0, '#fff3cc'], [0.5, '#e0c46e'], [1, '#9c7a22']], 0.15, 0, 0.85, 1),
    blur(`${u}-b1`, 6), blur(`${u}-b2`, 3), blur(`${u}-b3`, 1.5), blur(`${u}-bg`, 9),
  ]
}

/** dégradés d'une pièce colorée à partir d'une seule couleur : <name>s flanc, c dessus, f dôme, t dessus plat */
export function palDefs(u: string, name: string, color: ColorInput): VNode[] {
  const p = palette(color)
  return [
    lin(`${u}-${name}s`, [[0, p.deep], [0.07, p.dark], [0.2, p.base], [0.3, p.light], [0.42, p.base], [0.7, p.mid], [0.88, p.dark], [1, p.deep]]),
    lin(`${u}-${name}c`, [[0, p.light], [0.45, p.base], [0.8, p.dark], [1, p.deep]], 0, 0, 0, 1),
    radial(`${u}-${name}f`, [[0, p.light], [0.5, p.base], [1, p.mid]], 0.42, 0.3, 0.75),
    lin(`${u}-${name}t`, [[0, p.light], [0.55, p.base], [1, p.mid]], 0, 0, 0, 1),
  ]
}

// ---------- volumes ----------
const sil = (x: number, yt: number, w: number, hh: number, r: number, e: number): string => {
  const ry = Math.min(r * K, hh / 2)
  return `M${f(x + r)},${f(yt)}H${f(x + w - r)}A${f(r)},${f(ry)} 0 0,1 ${f(x + w)},${f(yt + ry)}V${f(yt + hh - ry + e)}A${f(r)},${f(ry)} 0 0,1 ${f(x + w - r)},${f(yt + hh + e)}` +
    `H${f(x + r)}A${f(r)},${f(ry)} 0 0,1 ${f(x)},${f(yt + hh - ry + e)}V${f(yt + ry)}A${f(r)},${f(ry)} 0 0,1 ${f(x + r)},${f(yt)}Z`
}
/** boîte arrondie : (x, y) coin arrière gauche à z=0, dp profondeur dans le plan, de z0 à z1 */
export function box(x: number, y: number, w: number, dp: number, r: number, z0: number, z1: number, top: string, side: string, sw = 3): VNode[] {
  const hh = dp * K, yt = y - z1 * S, e = (z1 - z0) * S
  return [
    P(sil(x, yt, w, hh, r, e), `fill: ${side}; stroke: ${INK}; stroke-width: ${f(sw)}; stroke-linejoin: round`),
    RR(x, yt, w, hh, r, `fill: ${top}; stroke: ${INK}; stroke-width: ${f(sw)}`),
  ]
}
/** cylindre debout de rayon r entre z0 et z1 */
export function cyl(cx: number, cy: number, r: number, z0: number, z1: number, side: string, top: string, sw = 3, topStroke?: string): VNode[] {
  const yt = cy - z1 * S, yb = cy - z0 * S
  const o: VNode[] = []
  if (yb - yt > 0.05) o.push(P(band(cx, yt, yb, r, r * K), `fill: ${side}; stroke: ${INK}; stroke-width: ${f(sw)}; stroke-linejoin: round`))
  o.push(P(E(cx, yt, r, r * K), `fill: ${top}; stroke: ${topStroke ?? INK}; stroke-width: ${f(sw)}`))
  return o
}
/** moletage vertical sur le flanc d'un cylindre */
export function knurl(cx: number, cy: number, r: number, z0: number, z1: number, sw = 3, count?: number, light = 0.22, dark = 0.4): VNode[] {
  const N = count ?? Math.max(10, Math.floor(r / 3.4))
  const yt = cy - z1 * S, yb = cy - z0 * S
  let dk = '', lt = ''
  for (let i = 1; i < N; i++) {
    const ph = (Math.PI * i) / N, x = cx - r * Math.cos(ph)
    const y1 = yt + r * K * Math.sin(ph) + sw * 0.7, y2 = yb + r * K * Math.sin(ph) - sw * 0.7
    if (y2 - y1 < 1.5) continue
    dk += `M${f(x)},${f(y1)}V${f(y2)}`; lt += `M${f(x + Math.max(0.7, r * 0.006))},${f(y1)}V${f(y2)}`
  }
  if (!dk) return []
  const kw = f(Math.max(0.6, r * 0.008))
  return [P(lt, `fill: none; stroke: rgba(255,255,255,${light}); stroke-width: ${kw}`), P(dk, `fill: none; stroke: rgba(5,7,14,${dark}); stroke-width: ${kw}`)]
}
/** écrou hexagonal */
export function hexnut(u: string, cx: number, cy: number, r: number, z0: number, z1: number, sw = 3, rot = 0): VNode[] {
  const pts = Array.from({ length: 6 }, (_, i) => [r * Math.cos(rad(rot + 60 * i)), r * Math.sin(rad(rot + 60 * i))] as Pt)
  const top = pts.map(([x, y]) => [cx + x, cy + y * K - z1 * S] as Pt), bot = pts.map(([x, y]) => [cx + x, cy + y * K - z0 * S] as Pt)
  return [
    P(poly(hull(top.concat(bot))), `fill: url(#${u}-cs); stroke: ${INK}; stroke-width: ${f(sw)}; stroke-linejoin: round`),
    P(poly(top), `fill: url(#${u}-ct); stroke: ${INK}; stroke-width: ${f(sw)}; stroke-linejoin: round`),
  ]
}
/** volume extrudé fixe (dessus + flanc) */
export function prismStatic(cx: number, cy: number, shape: Pt[], a: number, z0: number, z1: number, top: string, side: string, sw = 3): VNode[] {
  const p = prism(cx, cy, shape, a, z0, z1)
  return [
    P(p.side, `fill: ${side}; stroke: ${INK}; stroke-width: ${f(sw)}; stroke-linejoin: round`),
    P(p.top, `fill: ${top}; stroke: ${INK}; stroke-width: ${f(sw)}; stroke-linejoin: round`),
  ]
}

// ---------- logements dans la plaque ----------
/** cuvette ronde emboutie ; shadow = rayon de la pièce posée au fond (ombre de contact) */
export function well(u: string, cx: number, cy: number, Rw: number, dw: number, sw = 3, shadow?: number, floor?: string): Part & { yfl: number; clip: string } {
  const rfl = Rw - dw * 0.55, yfl = cy + dw * S
  const id = `${u}-w${Math.round(cx)}x${Math.round(cy)}`
  const inner: VNode[] = [
    P(E(cx, yfl, rfl, rfl * K), `fill: ${floor ?? `url(#${u}-fl)`}`),
    P(E(cx, yfl, rfl, rfl * K), `fill: none; stroke: #05070e; stroke-width: ${f(Rw * 0.06)}; opacity: .32; filter: url(#${u}-b2)`),
  ]
  if (shadow) {
    inner.push(EL(cx + shadow * 0.07, yfl + shadow * 0.05, shadow * 1.06, shadow * 1.06 * K, `fill: #05070e; opacity: .28; filter: url(#${u}-b1)`))
    inner.push(EL(cx + shadow * 0.03, yfl + shadow * 0.015, shadow * 1.02, shadow * 1.02 * K, `fill: #05070e; opacity: .5; filter: url(#${u}-b2)`))
  }
  const lip = Rw - sw * 0.9
  return {
    d: [clipDef(id, E(cx, cy, Rw, Rw * K))],
    b: [
      P(E(cx, cy, Rw, Rw * K), `fill: url(#${u}-wl)`),
      G(`clip-path: url(#${id})`, inner),
      P(E(cx, cy, Rw, Rw * K), `fill: none; stroke: ${INK}; stroke-width: ${f(sw)}`),
      P(arc(cx, cy, lip, lip * K, 22, 158), `fill: none; stroke: #ffffff; stroke-width: ${f(Math.max(1.2, sw * 0.6))}; stroke-linecap: round; opacity: .85`),
    ],
    yfl, clip: id,
  }
}
/** fente rectangulaire ; (x, y) coin arrière gauche ; dp profondeur dans le plan */
export function slot(u: string, x: number, y: number, w: number, dp: number, r: number, dw: number, sw = 3, floor?: string, wall?: string, name = ''): Part & { fo: number } {
  const hh = dp * K, id = `${u}-s${name}${Math.round(x)}x${Math.round(y)}`
  const rk = r * K
  const clipPath = `M${f(x + r)},${f(y)}H${f(x + w - r)}A${f(r)},${f(rk)} 0 0,1 ${f(x + w)},${f(y + rk)}V${f(y + hh - rk)}A${f(r)},${f(rk)} 0 0,1 ${f(x + w - r)},${f(y + hh)}H${f(x + r)}A${f(r)},${f(rk)} 0 0,1 ${f(x)},${f(y + hh - rk)}V${f(y + rk)}A${f(r)},${f(rk)} 0 0,1 ${f(x + r)},${f(y)}Z`
  return {
    d: [clipDef(id, clipPath)],
    b: [
      RR(x, y, w, hh, r, `fill: ${wall ?? `url(#${u}-wl)`}`),
      G(`clip-path: url(#${id})`, [
        RR(x + dw * 0.3, y + dw * S, w - dw * 0.6, hh, r, `fill: ${floor ?? `url(#${u}-fl)`}`),
        RR(x + dw * 0.3, y + dw * S, w - dw * 0.6, hh, r, `fill: none; stroke: #05070e; stroke-width: ${f(Math.max(3, dw * 0.6))}; opacity: .35; filter: url(#${u}-b2)`),
      ]),
      RR(x, y, w, hh, r, `fill: none; stroke: ${INK}; stroke-width: ${f(sw)}`),
      P(`M${f(x + r)},${f(y + hh - sw * 0.9)}H${f(x + w - r)}`, `fill: none; stroke: #ffffff; stroke-width: ${f(Math.max(1.2, sw * 0.6))}; stroke-linecap: round; opacity: .85`),
    ],
    fo: dw * S,
  }
}
/** découpe : tout ce qui est au-dessus du bord avant d'une ouverture rectangulaire */
export const above = (id: string, x0: number, x1: number, yfront: number): VNode => clipDef(id, `M${f(x0)},${f(yfront - 3000)}H${f(x1)}V${f(yfront)}H${f(x0)}Z`)
/** découpe : tout ce qui est au-dessus du bord avant d'un trou rond */
export const aboveRound = (id: string, cx: number, cy: number, r: number, ext = 2): VNode =>
  clipDef(id, `M${f(cx - r * ext)},${f(cy - r * 6)}H${f(cx + r * ext)}V${f(cy)}H${f(cx + r)}A${f(r)},${f(r * K)} 0 0,1 ${f(cx - r)},${f(cy)}H${f(cx - r * ext)}Z`)

// ---------- diode, écran, touche ----------
/** diode : bague chromée, dôme de verre, lumière et halo ; on = opacité de 0 à 1 */
export function led(u: string, cx: number, cy: number, r: number, color: string, on: number, sw = 3, z = 0): VNode[] {
  const yd = cy - (z + r * 0.28) * S
  return [
    ...cyl(cx, cy - z * S, r * 1.42, 0, r * 0.28, `url(#${u}-cs)`, `url(#${u}-ct)`, sw * 0.7),
    EL(cx, yd, r, r * K, `fill: url(#${u}-lo); stroke: ${INK}; stroke-width: ${f(sw * 0.6)}`),
    G(`opacity: ${on}; transition: opacity .14s`, [
      EL(cx, yd, r * 2.6, r * 2.6 * K, `fill: ${color}; opacity: .5; filter: url(#${u}-b1)`),
      EL(cx, yd - r * 0.08, r * 0.96, r * 0.96 * K, `fill: ${color}`),
      EL(cx - r * 0.12, yd - r * 0.2, r * 0.5, r * 0.5 * K, 'fill: #ffffff; opacity: .7'),
    ]),
    EL(cx - r * 0.35, yd - r * 0.3, r * 0.24, r * 0.15, 'fill: #ffffff; opacity: .85'),
  ]
}
/** écran encastré à plat : cadre, verre sombre, texte lumineux */
export function lcd(u: string, x: number, y: number, w: number, dp: number, text: string | number, size: number, sw = 3,
  o: { color?: string; anchor?: 'start' | 'middle'; pad?: number; frame?: boolean; z?: number } = {}): VNode[] {
  const hh = dp * K, color = o.color ?? 'var(--mp-screen-text, #7ef0bd)'
  const out: VNode[] = []
  if (o.frame !== false) out.push(RR(x - 7, y - 7 * K, w + 14, hh + 14 * K, 9, `fill: #2a3150; stroke: ${INK}; stroke-width: ${f(sw)}`))
  out.push(RR(x, y, w, hh, 5, `fill: url(#${u}-gl); stroke: #05070e; stroke-width: ${f(sw * 0.6)}`))
  const tx = o.anchor === 'start' ? x + (o.pad ?? 12) : x + w / 2
  out.push(flatText(tx, y + hh / 2 + (o.z ?? 0) * S, text, size, color, { anchor: o.anchor ?? 'middle', glow: color, u, z: o.z }))
  out.push(P(`M${f(x + 4)},${f(y + 3)}H${f(x + w * 0.55)}L${f(x + w * 0.35)},${f(y + hh - 3)}H${f(x + 4)}Z`, 'fill: #ffffff; opacity: .05'))
  return out
}

export interface KeyOpts { size?: number; z?: number; top?: string; side?: string; lit?: [string, number]; r?: number; fg?: string; hole?: boolean; dy?: number }
/** touche dans son trou : la fente, la touche qui s'enfonce de dy, l'étiquette imprimée dessus */
export function keycap(u: string, name: string, x: number, y: number, w: number, dp: number, label: string | number, sw = 3, o: KeyOpts = {}): Part & { travel: number } {
  const hh = dp * K, dw = 6, z = o.z ?? 16, r = o.r ?? 7
  const d: VNode[] = [], b: VNode[] = []
  if (o.hole !== false) {
    const s = slot(u, x - 4, y - 4 * K, w + 8, dp + 8, r + 2, dw, sw * 0.8, '#121829', '#0b0f1c', name)
    d.push(...s.d); b.push(...s.b)
  }
  const id = `${u}-k${name}`
  d.push(above(id, x - 10, x + w + 10, y - 4 * K + (dp + 8) * K))
  const key: VNode[] = box(x, y, w, dp, r, -dw, z, o.top ?? `url(#${u}-kt)`, o.side ?? `url(#${u}-ks)`, sw)
  if (o.lit) key.push(RR(x, y - z * S, w, hh, r, `fill: ${o.lit[0]}; opacity: ${o.lit[1]}; transition: opacity .12s`))
  if (label !== '' && label !== undefined) key.push(flatText(x + w / 2, y + hh / 2, label, o.size ?? Math.min(26, w * 0.42), o.fg ?? '#121829', { z }))
  b.push(G(`clip-path: url(#${id})`, [G(`transform: translateY(${f(o.dy ?? 0)}px); transition: transform 90ms`, key)]))
  return { d, b, travel: z * 0.55 }
}

/** état visuel d'un bouton poussoir (enfoncé, survolé) */
export interface BtnLook { dy: number; tr: string; shade: number; shadeTr: string; hov: number; led: number; glow: number; ledTr: string }
export function btnLook(pressed: boolean, hover: boolean, travel: number): BtnLook {
  return {
    dy: pressed ? travel : 0,
    tr: pressed ? 'transform 70ms cubic-bezier(.55,0,.9,.4)' : 'transform 300ms cubic-bezier(.2,1.8,.4,1)',
    shade: pressed ? 0.24 : 0, shadeTr: pressed ? 'opacity 70ms' : 'opacity 300ms',
    hov: hover && !pressed ? 0.16 : 0,
    led: pressed ? 1 : hover ? 0.3 : 0, glow: pressed ? 0.85 : hover ? 0.2 : 0,
    ledTr: pressed ? 'opacity 50ms' : 'opacity 520ms ease-out',
  }
}
/** course d'un bouton poussoir de rayon R */
export const btnTravel = (R: number): number => 0.21 * R * S

/** bouton poussoir encastré (embase graphite, bague lumineuse, capuchon coloré) */
export function pushbutton(u: string, cx: number, cy: number, R: number, color: ColorInput, look: BtnLook, sw = 3, glow?: string, prefix = 'pb'): Part {
  const p = palette(color), gcol = glow ?? p.base
  const Rw = 1.24 * R, dw = 0.13 * R, hf = 0.075 * R, zf = -dw + hf
  const rflat = 0.9 * R, rled = 0.87 * R, ri = 0.8 * R, rc = 0.75 * R
  const yft = cy - zf * S, yc = cy - (zf + 0.27 * R) * S, yb = cy + 0.6 * R
  const ch = 0.03 * R * S, rf = 0.86 * rc
  const w = well(u, cx, cy, Rw, dw, sw, R)
  const holeId = `${u}-${prefix}hole`, cu = `${u}${prefix}`
  const d = [...w.d, ...palDefs(cu, 'cap', p), aboveRound(holeId, cx, yft, ri, 1.6)]
  const a = rad(259)
  const cap: VNode[] = [
    P(band(cx, yc, yb, rc, rc * K), `fill: url(#${cu}-caps); stroke: ${INK}; stroke-width: ${f(sw)}`),
    P(E(cx, yc, rc, rc * K), `fill: url(#${cu}-capc); stroke: ${INK}; stroke-width: ${f(sw)}`),
    P(E(cx, yc - ch, rf, rf * K), `fill: url(#${cu}-capf); stroke: ${p.deep}; stroke-opacity: .4; stroke-width: ${f(sw * 0.5)}`),
    P(arc(cx, yc - ch, rf * 0.93, rf * 0.93 * K, 28, 152), `fill: none; stroke: #ffffff; stroke-opacity: .32; stroke-width: ${f(R * 0.02)}; stroke-linecap: round`),
    EL(cx - 0.28 * rf, yc - ch - 0.3 * rf * K, 0.4 * rf, 0.3 * rf * K, `fill: #ffffff; opacity: .4; filter: url(#${u}-b2)`),
    P(arc(cx, yc - ch, rf * 0.74, rf * 0.74 * K, 204, 246), `fill: none; stroke: #ffffff; stroke-opacity: .92; stroke-width: ${f(R * 0.045)}; stroke-linecap: round`),
    EL(cx + rf * 0.74 * Math.cos(a), yc - ch + rf * 0.74 * K * Math.sin(a), R * 0.026, R * 0.022, 'fill: #ffffff; opacity: .92'),
    P(E(cx, yc - ch, rf, rf * K), `fill: #ffffff; opacity: ${look.hov}; transition: opacity .15s`),
    P(E(cx, yc, rc, rc * K), `fill: #05070e; opacity: ${look.shade}; transition: ${look.shadeTr}`),
  ]
  const r2 = rled - sw * 0.35, dd = 0.06 * R, ry2 = ri * K - dd
  const b: VNode[] = [
    ...w.b,
    P(band(cx, yft, w.yfl, R, R * K), `fill: url(#${u}-gs); stroke: ${INK}; stroke-width: ${f(sw)}`),
    ...knurl(cx, w.yfl, R, 0, (w.yfl - yft) / S, sw, undefined, 0.2, 0.4),
    P(E(cx, yft, R, R * K), `fill: url(#${u}-gt); stroke: ${INK}; stroke-width: ${f(sw)}`),
    P(arc(cx, yft, R * 0.972, R * 0.972 * K, 196, 262), `fill: none; stroke: #ffffff; stroke-width: ${f(Math.max(1, R * 0.014))}; stroke-linecap: round; opacity: .55`),
    P(E(cx, yft, rflat, rflat * K), `fill: #262d47; stroke: rgba(5,7,14,.55); stroke-width: ${f(sw * 0.5)}`),
    P(E(cx, yft, rled, rled * K), `fill: url(#${u}-lo); stroke: ${INK}; stroke-width: ${f(sw * 0.7)}`),
    P(E(cx, yft, r2, r2 * K), `fill: ${p.light}; opacity: ${look.led}; transition: ${look.ledTr}`),
    P(E(cx, yft, ri, ri * K), `fill: #3a4262; stroke: ${INK}; stroke-width: ${f(sw * 0.8)}`),
    P(E(cx, yft + dd, ry2 / K, ry2), 'fill: #0b0f1c'),
    P(arc(cx, yft, 0.835 * R, 0.835 * R * K, 180, 360), `fill: none; stroke: ${gcol}; stroke-width: ${f(R * 0.1)}; filter: url(#${u}-b2); opacity: ${look.glow}; transition: ${look.ledTr}`),
    G(`clip-path: url(#${holeId})`, [
      G(`transform: translateY(${f(look.dy)}px); transition: ${look.tr}`, cap),
      P(arc(cx, yft, ri, ri * K, 0, 180), `fill: none; stroke: #05070e; stroke-width: ${f(R * 0.08)}; opacity: .55; filter: url(#${u}-b2)`),
    ]),
    P(arc(cx, yft, 0.835 * R, 0.835 * R * K, 0, 180), `fill: none; stroke: ${gcol}; stroke-width: ${f(R * 0.12)}; filter: url(#${u}-b2); opacity: ${look.glow}; transition: ${look.ledTr}`),
  ]
  return { d, b }
}

/** ombre floue posée sur la plaque sous une pièce */
export const shadowRect = (u: string, x: number, y: number, w: number, hh: number, r: number): VNode => RR(x, y, w, hh, r, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`)
