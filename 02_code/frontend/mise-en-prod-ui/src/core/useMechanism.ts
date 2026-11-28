/**
 * Outils communs à tous les mécanismes : identifiant unique, minuteries nettoyées
 * au démontage, animations, glisser et tourner au doigt ou à la souris,
 * enfoncement bref des touches.
 *
 * Les coordonnées renvoyées sont celles du repère du mécanisme (son viewBox),
 * quelle que soit la taille affichée : le composant reste juste à toutes les tailles.
 */
import { onBeforeUnmount, reactive, useId, h, ref, watch, computed, type VNode, type Ref, type WritableComputedRef } from 'vue'
import { K } from './svg'

export interface LocalPoint { x: number; y: number; cx: number; cy: number }
export interface DragState { p0: LocalPoint; last: LocalPoint; px: number; [k: string]: unknown }
export interface DragHandlers {
  onPointerdown: (ev: PointerEvent) => void
  onPointermove: (ev: PointerEvent) => void
  onPointerup: (ev: PointerEvent) => void
  onPointercancel: (ev: PointerEvent) => void
}

/** point de l'écran → repère du mécanisme */
export function toLocal(ev: PointerEvent | MouseEvent): LocalPoint {
  const el = ev.currentTarget as SVGGraphicsElement
  const svg = (el instanceof SVGSVGElement ? el : el.ownerSVGElement) as SVGSVGElement
  const m = svg.getScreenCTM()
  if (!m) return { x: 0, y: 0, cx: ev.clientX, cy: ev.clientY }
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse())
  return { x: p.x, y: p.y, cx: ev.clientX, cy: ev.clientY }
}

export function useMechanism() {
  const u = 'mp' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const loops = new Map<string, ReturnType<typeof setInterval>>()
  /** enfoncement en cours de chaque touche : keys[nom] = course en px */
  const keys = reactive<Record<string, number>>({})

  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.delete(t); fn() }, ms)
    timers.add(t)
    return t
  }
  const cancel = (t: ReturnType<typeof setTimeout> | undefined) => { if (t !== undefined) { clearTimeout(t); timers.delete(t) } }
  const stop = (k: string) => { const t = loops.get(k); if (t !== undefined) { clearInterval(t); loops.delete(k) } }
  const loop = (k: string, fn: () => void, ms: number) => { stop(k); loops.set(k, setInterval(fn, ms)) }
  const running = (k: string) => loops.has(k)

  /** anime obj[key] vers `to` en `ms` ; back = petit rebond à l'arrivée */
  function tween<T extends Record<string, unknown>>(obj: T, key: keyof T & string, to: number, ms: number, back = false, done?: () => void) {
    const from = Number(obj[key]), t0 = Date.now(), lk = 'tw:' + key
    const ease = (t: number) => (back ? 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2) : 1 - Math.pow(1 - t, 3))
    loop(lk, () => {
      const t = Math.min(1, (Date.now() - t0) / ms)
      ;(obj as Record<string, unknown>)[key] = from + (to - from) * ease(t)
      if (t >= 1) { stop(lk); done?.() }
    }, 16)
  }

  /** glisser : start / move / end reçoivent le point local et l'état du geste (d.px = distance parcourue à l'écran) */
  function drag(start?: (p: LocalPoint, d: DragState) => void, move?: (p: LocalPoint, d: DragState) => void, end?: (p: LocalPoint, d: DragState) => void): DragHandlers {
    let d: DragState | null = null
    return {
      onPointerdown: (ev) => {
        if (ev.button > 0) return
        try { (ev.currentTarget as Element).setPointerCapture(ev.pointerId) } catch { /* déjà capturé */ }
        const p = toLocal(ev)
        d = { p0: p, last: p, px: 0 }
        start?.(p, d)
      },
      onPointermove: (ev) => {
        if (!d) return
        const p = toLocal(ev)
        d.px = Math.max(d.px, Math.hypot(p.cx - d.p0.cx, p.cy - d.p0.cy))
        move?.(p, d)
        d.last = p
      },
      onPointerup: (ev) => { if (!d) return; const dd = d; d = null; end?.(toLocal(ev), dd) },
      onPointercancel: (ev) => { if (!d) return; const dd = d; d = null; end?.(toLocal(ev), dd) },
    }
  }

  /** angle dans le plan de la plaque autour de (cx, cy), en degrés, sens horaire */
  const ang = (p: LocalPoint, cx: number, cy: number) => (Math.atan2((p.y - cy) / K, p.x - cx) * 180) / Math.PI
  /** tourner autour d'un axe : onDelta reçoit l'angle parcouru depuis le dernier mouvement */
  function spin(cx: number, cy: number, onDelta: (delta: number, d: DragState) => void, onEnd?: (p: LocalPoint, d: DragState) => void, onStart?: (p: LocalPoint, d: DragState) => void) {
    return drag(
      (p, d) => { d.a = ang(p, cx, cy); onStart?.(p, d) },
      (p, d) => { const a = ang(p, cx, cy); const delta = ((a - (d.a as number) + 540) % 360) - 180; d.a = a; onDelta(delta, d) },
      onEnd,
    )
  }

  /** enfoncement bref d'une touche, puis action */
  function press(name: string, travel: number, fn?: () => void) {
    keys[name] = travel
    later(() => { keys[name] = 0 }, 110)
    fn?.()
  }

  onBeforeUnmount(() => {
    timers.forEach(clearTimeout); timers.clear()
    loops.forEach(clearInterval); loops.clear()
  })

  return { u, keys, later, cancel, loop, stop, running, tween, drag, spin, ang, press }
}
export type Mech = ReturnType<typeof useMechanism>

// ---------- zones sensibles (transparentes, au-dessus du dessin) ----------
export interface HitOpts { label: string; cursor?: string; round?: boolean; disabled?: boolean; onActivate?: () => void; keys?: Record<string, () => void> }
const keyHandler = (o: HitOpts) => (ev: KeyboardEvent) => {
  if (o.disabled) return
  if ((ev.key === 'Enter' || ev.key === ' ') && o.onActivate) { ev.preventDefault(); o.onActivate(); return }
  const fn = o.keys?.[ev.key]
  if (fn) { ev.preventDefault(); fn() }
}
/** zone cliquable rectangulaire (ou ronde) ; accessible au clavier (Entrée, Espace, flèches si keys) */
export function hitArea(x: number, y: number, w: number, hh: number, o: HitOpts, handlers: object = {}): VNode {
  const common = {
    class: 'mp-hit', role: 'button', tabindex: o.disabled ? -1 : 0, 'aria-label': o.label, 'aria-disabled': o.disabled || undefined,
    style: `fill: transparent; cursor: ${o.disabled ? 'not-allowed' : o.cursor ?? 'pointer'}; touch-action: none; outline: none`,
    onKeydown: keyHandler(o),
    ...(o.disabled ? {} : handlers),
  }
  return o.round
    ? h('ellipse', { cx: x + w / 2, cy: y + hh / 2, rx: w / 2, ry: hh / 2, ...common })
    : h('rect', { x, y, width: w, height: hh, rx: 8, ...common })
}

/**
 * v-model optionnel : le composant marche seul (état interne) ou piloté par le parent.
 * Chaque écriture émet update:<name>.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useLocalModel<T>(props: Record<string, any>, emit: (event: any, value: T) => void, init: T, name = 'modelValue'): WritableComputedRef<T> {
  const local = ref((props[name] ?? init) as T) as Ref<T>
  watch(() => props[name], (v) => { if (v !== undefined && v !== null) local.value = v as T })
  return computed<T>({ get: () => local.value, set: (v) => { local.value = v; emit(`update:${name}`, v) } })
}
