<script lang="ts">
/**
 * 22 · Commande à assembler — un écran de terminal et des touches-mots ; ⌫ retire le dernier mot, ⏎ envoie.
 * v-model : les mots de la commande en cours (tableau). Émet action { command } sur ⏎ (la ligne est vidée).
 * Les mots disponibles sont une prop : on peut faire n'importe quelle commande.
 * Dessin à plat (30 nov. 2026) : écran moins haut, touches sur deux rangées équilibrées, élargies pour remplir la largeur.
 */
import { defineComponent, type PropType, type VNode } from 'vue'
import { K, S, keycap, lcd } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

/** première rangée de touches, pas entre deux rangées, largeur d'une rangée, profondeur d'une touche, écart */
const ROW0 = 80, ROWH = 62, MAXW = 440, KD = 50, GAP = 8

export default defineComponent({
  name: 'MpTerminal',
  props: {
    ...commonProps,
    modelValue: { type: Array as PropType<string[]>, default: undefined },
    /** mots disponibles, dans l'ordre des touches */
    words: { type: Array as PropType<string[]>, default: () => ['git', 'push', 'pull', '--force', 'main'] },
    /** longueur maximale de la ligne, en caractères */
    maxLength: { type: Number, default: 26 },
    /** invite affichée avant la commande */
    prompt: { type: String, default: '$' },
    deleteLabel: { type: String, default: '⌫' },
    sendLabel: { type: String, default: '⏎' },
    sendColor: { type: String, default: '#6ee7b0' },
    deleteColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const cmd = useLocalModel<string[]>(props, emit, [])
    const add = (w: string) => { const nx = cmd.value.concat(w); if (nx.join(' ').length <= props.maxLength) cmd.value = nx }
    const del = () => { cmd.value = cmd.value.slice(0, -1) }
    const send = () => { if (cmd.value.length) { emit('action', { command: cmd.value.join(' ') }); cmd.value = [] } }
    return () => {
      const u = m.u, sw = 3
      const items: { label: string; id: string; fn: () => void; top?: string; w: number; aria: string }[] = [
        ...props.words.map((w, i) => ({ label: w, id: `w${i}`, fn: () => add(w), w: Math.max(76, w.length * 13 + 30), aria: `Mot ${w}` })),
        { label: props.deleteLabel, id: 'wdel', fn: del, top: props.deleteColor, w: 90, aria: 'Effacer le dernier mot' },
        { label: props.sendLabel, id: 'wok', fn: send, top: props.sendColor, w: 150, aria: 'Envoyer la commande' },
      ]
      // rangées : deux rangées équilibrées si tout tient, sinon autant qu'il faut ; chaque rangée est étirée sur toute la largeur
      const total = items.reduce((t, it) => t + it.w + GAP, -GAP)
      const rows: (typeof items)[] = []
      if (total <= 2 * MAXW) {
        let best = 1, worst = Infinity
        for (let k = 1; k < items.length; k++) {
          const w1 = items.slice(0, k).reduce((t, it) => t + it.w + GAP, -GAP), w2 = total - w1 - GAP
          if (Math.max(w1, w2) < worst) { worst = Math.max(w1, w2); best = k }
        }
        rows.push(items.slice(0, best), items.slice(best))
      } else {
        let row: typeof items = [], x = 0
        for (const it of items) { if (row.length && x + it.w > MAXW) { rows.push(row); row = []; x = 0 } row.push(it); x += it.w + GAP }
        rows.push(row)
      }
      const defs: VNode[] = [], body: VNode[] = [], hits: VNode[] = []
      rows.forEach((row, r) => {
        const natural = row.reduce((t, it) => t + it.w, 0), stretch = (MAXW - GAP * (row.length - 1)) / natural
        let x = 20
        const y = ROW0 + r * ROWH
        for (const it of row) {
          const w = it.w * stretch
          const k = keycap(u, it.id, x, y, w, KD, it.label, sw, { size: it.label.length > 2 ? 20 : 26, z: 14, top: it.top, dy: m.keys[it.id] ?? 0 })
          defs.push(...k.d); body.push(...k.b)
          const go = () => m.press(it.id, 7.7, it.fn)
          hits.push(hitArea(x - GAP / 2, y - 14 * S - 6, w + GAP, KD * K + 14 * S + 10, { label: it.aria, disabled: props.disabled, onActivate: go }, { onClick: go }))
          x += w + GAP
        }
      })
      const line = `${props.prompt} ${cmd.value.join(' ')}_`
      const vb: ViewBox = [6, 8, MAXW + 28, ROW0 + (rows.length - 1) * ROWH + KD * K + 12]
      return mechSvg(u, vb, defs, [...lcd(u, 20, 22, MAXW, 54, line, 20, sw, { anchor: 'start', pad: 16 }), ...body, ...hits], props.ariaLabel || 'Commande à assembler', props.disabled)
    }
  },
})
</script>
