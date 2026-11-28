<script lang="ts">
/**
 * 37 · Écran d'incident (et 38 · Petit écran, variant="small") — un écran encastré qui affiche
 * l'erreur courante et, entre parenthèses, la consigne à suivre. Aucun geste, aucun voyant.
 *
 * Contenu par props (title, message, hint, tone) ou entièrement libre par le slot par défaut
 * (n'importe quel HTML : il est posé à plat sur la vitre, retour à la ligne automatique).
 *
 *   <MpEcran title="⚠ INCIDENT EN COURS" message="Erreur 503 : service indisponible" hint="relance le serveur" tone="alert" />
 */
import { defineComponent, h, computed, type PropType } from 'vue'
import { K, S, RR, P, box, f, INK } from '../../core/svg'
import { useMechanism } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

export type Tone = 'alert' | 'warning' | 'ok' | 'info'
const TONES: Record<Tone, string> = { alert: '#ff6b6b', warning: '#ffab5e', ok: '#6ee7b0', info: '#7aa2ff' }

const GEOM = {
  large: { box: [20, 20, 400, 196, 16, 18], screen: [38, 20 + 18 * K, 364, 160], vb: [0, -2, 440, 182] as ViewBox, sizes: [14, 22, 16] },
  small: { box: [16, 16, 268, 110, 12, 14], screen: [30, 16 + 12 * K, 240, 86], vb: [2, 0, 296, 113] as ViewBox, sizes: [0, 24, 17] },
}

export default defineComponent({
  name: 'MpEcran',
  props: {
    ...commonProps,
    /** 'large' (écran d'incident, bloc 2 × 2) ou 'small' (petit écran, 1 case) */
    variant: { type: String as PropType<'large' | 'small'>, default: 'large' },
    /** ligne de titre (grand écran seulement), ex. '⚠ INCIDENT EN COURS' */
    title: { type: String, default: '⚠ INCIDENT EN COURS' },
    /** message principal */
    message: { type: String, default: 'Erreur 503 : service indisponible' },
    /** consigne courte, affichée entre parenthèses */
    hint: { type: String, default: 'relance le serveur, puis attends le voyant vert' },
    /** tonalité : couleur du titre (ou du message sur le petit écran) */
    tone: { type: String as PropType<Tone>, default: 'warning' },
    /** couleur libre qui remplace la tonalité */
    accent: { type: String, default: '' },
    /** couleur de la consigne */
    hintColor: { type: String, default: 'var(--mp-screen-text, #7ef0bd)' },
  },
  setup(props, { slots }) {
    const m = useMechanism()
    const accent = computed(() => props.accent || TONES[props.tone] || TONES.warning)
    return () => {
      const u = m.u, sw = 3, g = GEOM[props.variant] ?? GEOM.large
      const [bx, by, bw, bd, br, zt] = g.box, [sx, sy, swd, sdp] = g.screen
      const yt = sy - zt * S
      const [s1, s2, s3] = g.sizes
      const line = (size: number, color: string, text: string, weight = 800, extra = '') =>
        h('div', { style: `font-size: ${size}px; font-weight: ${weight}; color: ${color}; text-shadow: 0 0 7px ${color}; ${extra}` }, text)
      const content = slots.default ? slots.default() : [
        props.variant === 'large' && props.title ? line(s1, accent.value, props.title, 800, 'letter-spacing: .08em') : null,
        line(s2, props.variant === 'large' ? '#f4f6fb' : accent.value, props.message, 800),
        props.hint ? line(s3, props.hintColor, `(${props.hint})`, 600) : null,
      ]
      const screenHtml = h('foreignObject', { x: 0, y: 0, width: swd, height: sdp, transform: `translate(${f(sx)} ${f(yt)}) scale(1 ${K})` }, [
        h('div', {
          xmlns: 'http://www.w3.org/1999/xhtml',
          style: 'width: 100%; height: 100%; box-sizing: border-box; padding: 6px 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; overflow: hidden; line-height: 1.15; font-family: var(--mp-font-mono, monospace); background: repeating-linear-gradient(rgba(255,255,255,.05) 0 1px, rgba(255,255,255,0) 1px 4px)',
        }, content),
      ])
      const body = [
        RR(bx - 6, by - 4, bw + 12, bd * K + 20, 18, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(bx, by, bw, bd, br, 0, zt, `url(#${u}-gt)`, `url(#${u}-gs)`, sw),
        RR(sx - 4, yt - 3, swd + 8, sdp * K + 6, 12, `fill: #2a3150; stroke: ${INK}; stroke-width: ${sw * 0.8}`),
        RR(sx, yt, swd, sdp * K, 9, `fill: var(--mp-screen, #05070e); stroke: ${INK}; stroke-width: ${sw * 0.6}`),
        RR(sx + 2, yt + 2, swd - 4, 7, 6, 'fill: rgba(0,0,0,.6)'),
        screenHtml,
        P(`M${f(sx + swd * 0.55)},${f(yt + 3)}L${f(sx + swd - 10)},${f(yt + 3)}L${f(sx + swd * 0.72)},${f(yt + sdp * K - 3)}L${f(sx + swd * 0.42)},${f(yt + sdp * K - 3)}Z`, 'fill: #ffffff; opacity: .05; pointer-events: none'),
      ]
      return h('div', { class: 'mp-ecran', role: 'status', 'aria-live': 'polite', style: 'width: 100%; height: 100%' },
        [mechSvg(u, g.vb, [], body, props.ariaLabel || (props.variant === 'large' ? 'Écran d’incident' : 'Petit écran'), props.disabled)])
    }
  },
})
</script>
