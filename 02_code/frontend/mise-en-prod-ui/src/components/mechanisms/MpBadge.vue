<script lang="ts">
/**
 * 33 · Lecteur de badge — des badges posés sous un lecteur ; on en choisit un (clic), puis on le glisse dans la fente
 * d'un geste régulier. L'écran du lecteur dit le résultat de la lecture.
 * Émet action { badge, name, ms } à chaque passage complet (ms = durée du glissement) ; le serveur juge
 * (bon badge, vitesse entre minMs et maxMs). Émet pick { badge } quand on choisit un badge.
 * La prop message permet au parent d'afficher sa réponse sur l'écran ('Badge accepté', 'Trop vite'…).
 * Dessin à plat (30 nov. 2026) : lecteur moins haut et moins profond, badges rapprochés du lecteur, écran plus lisible.
 */
import { defineComponent, reactive, h, type PropType } from 'vue'
import { K, S, G, RR, box, lcd, above, flatText, f, INK } from '../../core/svg'
import { useMechanism, hitArea } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

export interface BadgeDef { name: string; color: string }
/** hauteur et profondeur du lecteur, position du râtelier de badges */
const ZT = 26, Y0 = 50, DD = 88, RY = 124, TRAVEL = 240
/** pas entre deux badges du râtelier, largeur d'un badge */
const BP = 150, BW = 124

export default defineComponent({
  name: 'MpBadge',
  props: {
    ...commonProps,
    badges: { type: Array as PropType<BadgeDef[]>, default: () => [{ name: 'ROUGE', color: '#ff6b6b' }, { name: 'BLEU', color: '#5b8cff' }, { name: 'VERT', color: '#3fd892' }] },
    /** texte de l'écran du lecteur (sinon : consigne automatique) */
    message: { type: String, default: '' },
    /** bornes de vitesse affichées en retour immédiat (le serveur reste juge) */
    minMs: { type: Number, default: 350 },
    maxMs: { type: Number, default: 1100 },
  },
  emits: ['action', 'pick'],
  setup(props, { emit }) {
    const m = useMechanism()
    const st = reactive({ x: 0, sel: -1, local: 'Choisis un badge' })
    const pick = (i: number) => {
      m.stop('tw:x')
      if (st.sel === i) { Object.assign(st, { sel: -1, x: 0, local: 'Choisis un badge' }); return }
      Object.assign(st, { sel: i, x: -40, local: 'Glisse le badge →' }); m.tween(st, 'x', 0, 260, true)
      emit('pick', { badge: i })
    }
    const handlers = m.drag(
      (p, d) => { d.no = st.sel < 0 || !(p.x >= 20 + st.x && p.x <= 164 + st.x); if (d.no) return; m.stop('tw:x'); d.x0 = st.x; d.t0 = 0; d.done = false; st.local = 'Glisse…' },
      (p, d) => {
        if (d.no || d.done) return
        const nx = Math.max(0, Math.min(TRAVEL, (d.x0 as number) + p.x - d.p0.x))
        if (!d.t0 && nx > 10) d.t0 = Date.now()
        st.x = nx
        if (nx >= TRAVEL) {
          d.done = true
          const ms = Date.now() - ((d.t0 as number) || Date.now())
          st.local = ms < props.minMs ? 'Trop vite' : ms > props.maxMs ? 'Trop lent' : 'Lecture…'
          emit('action', { badge: st.sel, name: props.badges[st.sel].name, ms })
        }
      },
      (_p, d) => { if (d.no) return; if (!d.done) st.local = st.x > 20 ? 'Badge incomplet' : 'Glisse le badge →'; m.tween(st, 'x', 0, 380) },
    )
    return () => {
      const u = m.u, sw = 3, ytop = Y0 - ZT * S, gy0 = ytop + 20 * K, gy1 = ytop + 38 * K, yl = (gy0 + gy1) / 2
      const top = yl - 62 * S, bot = yl + 22 * S, clip = `${u}-badge`
      const sel = st.sel >= 0 ? props.badges[st.sel] : null
      const card = sel ? [
        RR(0, top, 124, bot - top, 8, `fill: #fbfcff; stroke: ${INK}; stroke-width: ${sw}`, { ry: 8 }),
        RR(1.5, top + 1.5, 121, 13, 6, `fill: ${sel.color}`, { ry: 6 }),
        RR(12, top + 20, 22, 16, 3, 'fill: #e0c46e; stroke: #8a6a16; stroke-width: 1.5', { ry: 3 }),
        ...[66, 52, 40].map((w, j) => RR(44, top + 20 + j * 7, w, 3.5, 1.5, 'fill: #aab3c6')),
        // nom du badge en blanc sur sa bande de couleur (la carte est debout : texte non écrasé)
        h('text', { x: 62, y: f(top + 8), 'text-anchor': 'middle', 'dominant-baseline': 'central', style: "font: 800 10px 'JetBrains Mono', monospace; fill: #ffffff" }, sel.name),
      ] : []
      const rack = props.badges.flatMap((b, i) => {
        const x = 28 + i * BP, y = RY, yt = y - 3 * S, here = st.sel !== i
        return [
          RR(x - 5, y - 4, BW + 10, 66 * K + 8, 9, `fill: #0b0f1c; stroke: ${INK}; stroke-width: ${sw * 0.6}`),
          G(`opacity: ${here ? 1 : 0}; transition: opacity .2s`, [
            ...box(x, y, BW, 66, 7, 0, 3, '#fbfcff', '#aab3c6', sw),
            RR(x + 1.5, yt + 1.5, BW - 3, 14 * K + 2, 6, `fill: ${b.color}`),
            RR(x + 10, yt + 21 * K, 20, 18 * K, 3, 'fill: #e0c46e; stroke: #8a6a16; stroke-width: 1.5'),
            ...[60, 44].map((w, j) => RR(x + 40, yt + (22 + j * 9) * K, w, 4, 1.5, 'fill: #aab3c6')),
            flatText(x + BW / 2, yt + 53 * K, b.name, b.name.length > 6 ? 17 : 21, INK),
          ]),
        ]
      })
      const width = Math.max(410, 28 + props.badges.length * BP)
      const body = [
        RR(14, Y0 - 4, width - 18, (DD + 8) * K + ZT * S - 2, 16, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(20, Y0, width - 30, DD, 14, 0, ZT, `url(#${u}-gt)`, `url(#${u}-gs)`, sw),
        RR(32, gy0, width - 54, gy1 - gy0, 5, `fill: #05070e; stroke: ${INK}; stroke-width: ${sw * 0.7}`),
        G(`transform: translateY(${f(-ZT * S)}px)`, lcd(u, 44, Y0 + 50 * K, width - 110, 30, props.message || st.local, 18, sw, { frame: false })),
        G(`clip-path: url(#${clip})`, [G(`transform: translateX(${f(st.x + 30)}px)`, card)]),
        ...rack,
        hitArea(10, 0, width - 10, Y0 + DD * K + 2, { label: 'Faire glisser le badge dans le lecteur, de gauche à droite', cursor: 'grab', disabled: props.disabled }, handlers),
        ...props.badges.map((b, i) => hitArea(22 + i * BP, Y0 + DD * K + 4, BW + 12, RY + 66 * K + 8 - (Y0 + DD * K + 4), { label: `Prendre ou reposer le badge ${b.name.toLowerCase()}`, disabled: props.disabled, onActivate: () => pick(i) }, { onClick: () => pick(i) })),
      ]
      const vb: ViewBox = [10, 2, width + 2, RY + 66 * K + 10]
      return mechSvg(u, vb, [above(clip, 20, width + 10, gy1)], body, props.ariaLabel || 'Lecteur de badge', props.disabled)
    }
  },
})
</script>
