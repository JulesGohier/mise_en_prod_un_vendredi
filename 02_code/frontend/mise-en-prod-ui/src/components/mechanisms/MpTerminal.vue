<script lang="ts">
/**
 * 22 · Commande à assembler — un écran de terminal et des touches-mots ; ⌫ retire le dernier mot, ⏎ envoie.
 * v-model : les mots de la commande en cours (tableau). Émet action { command } sur ⏎ (la ligne est vidée).
 * Les mots disponibles sont une prop : on peut faire n'importe quelle commande.
 */
import { defineComponent, type PropType, type VNode } from 'vue'
import { K, S, keycap, lcd } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const ROW0 = 112, ROWH = 70, MAXW = 400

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
      const defs: VNode[] = [], body: VNode[] = [], hits: VNode[] = []
      let x = 20, y = ROW0
      for (const it of items) {
        if (x + it.w > MAXW + 20 && x > 20) { x = 20; y += ROWH }
        const k = keycap(u, it.id, x, y, it.w, 58, it.label, sw, { size: it.label.length > 2 ? 19 : 24, z: 14, top: it.top, dy: m.keys[it.id] ?? 0 })
        defs.push(...k.d); body.push(...k.b)
        const go = () => m.press(it.id, 7.7, it.fn)
        hits.push(hitArea(x - 4, y - 14 * S - 6, it.w + 8, 58 * K + 14 * S + 12, { label: it.aria, disabled: props.disabled, onActivate: go }, { onClick: go }))
        x += it.w + 8
      }
      const line = `${props.prompt} ${cmd.value.join(' ')}_`
      const vb: ViewBox = [0, 8, 420, y + 58 * K + 26]
      return mechSvg(u, vb, defs, [...lcd(u, 20, 22, 380, 76, line, 20, sw, { anchor: 'start', pad: 16 }), ...body, ...hits], props.ariaLabel || 'Commande à assembler', props.disabled)
    }
  },
})
</script>
