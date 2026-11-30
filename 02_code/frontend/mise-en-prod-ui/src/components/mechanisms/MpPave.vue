<script lang="ts">
/**
 * 21 · Pavé à code — un pavé de touches et un écran ; ⌫ efface, ✓ valide.
 * v-model : la saisie en cours (chaîne). Émet action { code, complete } sur ✓ (la saisie est alors vidée).
 * La disposition des touches est une prop : on peut faire un pavé hexadécimal, des lettres, etc.
 * Dessin à plat (30 nov. 2026) : touches élargies, pour que le pavé et son écran remplissent la largeur d'une case plate.
 */
import { defineComponent, type PropType, type VNode } from 'vue'
import { K, S, G, RR, box, keycap, lcd, f } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const ZP = 10, KD = 54, PY = 68
/** largeur visée du dessin par rapport à sa hauteur (case de jeu : 207 × 77 px) */
const RATIO = 2.75

export default defineComponent({
  name: 'MpPave',
  props: {
    ...commonProps,
    modelValue: { type: String, default: undefined },
    /** touches, rangée par rangée ; '⌫' efface, '✓' valide */
    keys: { type: Array as PropType<string[][]>, default: () => [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['⌫', '0', '✓']] },
    /** longueur du code */
    length: { type: Number, default: 4 },
    /** masquer la saisie à l'écran (●) */
    mask: { type: Boolean, default: false },
    clearKey: { type: String, default: '⌫' },
    okKey: { type: String, default: '✓' },
    okColor: { type: String, default: '#6ee7b0' },
    clearColor: { type: String, default: '#ffd23f' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const pin = useLocalModel<string>(props, emit, '')
    const press = (ch: string, id: string) => m.press(id, 7.7, () => {
      if (ch === props.clearKey) pin.value = pin.value.slice(0, -1)
      else if (ch === props.okKey) { emit('action', { code: pin.value, complete: pin.value.length === props.length }); pin.value = '' }
      else if (pin.value.length < props.length) pin.value = pin.value + ch
    })
    return () => {
      const u = m.u, sw = 3, rows = props.keys, cols = Math.max(...rows.map((r) => r.length))
      const lw = Math.max(124, props.length * 26 + 20)
      // pas horizontal choisi pour remplir la largeur visée
      const bd = rows.length * PY + 20, hgt = bd * K + 30
      const PX = Math.min(110, Math.max(68, (RATIO * hgt - 30 - 18 - 14 - lw - 20) / cols)), KW = PX - 8
      const bw = cols * PX + 18
      const defs: VNode[] = [], keys: VNode[] = [], hits: VNode[] = []
      rows.forEach((row, r) => row.forEach((ch, c) => {
        const id = `k${r}x${c}`, x = 30 + c * PX, y = 16 + (16 + r * PY) * K
        const top = ch === props.clearKey ? props.clearColor : ch === props.okKey ? props.okColor : undefined
        const k = keycap(u, id, x, y, KW, KD, ch, sw, { size: ch.length > 2 ? 18 : 28, z: 14, top, dy: m.keys[id] ?? 0 })
        defs.push(...k.d); keys.push(...k.b)
        const label = ch === props.clearKey ? 'Effacer' : ch === props.okKey ? 'Valider' : `Touche ${ch}`
        hits.push(hitArea(x - 4, y - ZP * S - 14 * S - 4, KW + 8, KD * K + 14 * S + 10, { label, disabled: props.disabled, onActivate: () => press(ch, id) }, { onClick: () => press(ch, id) }))
      }))
      const shown = (props.mask ? '●'.repeat(pin.value.length) : pin.value).padEnd(props.length, '_')
      const sx = 30 + bw + 14
      const body = [
        RR(14, 12, bw + 10, bd * K + 10, 18, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`),
        ...box(18, 16, bw, bd, 16, 0, ZP, `url(#${u}-gt)`, `url(#${u}-gs)`, sw),
        G(`transform: translateY(${f(-ZP * S)}px)`, keys),
        ...lcd(u, sx, 16 + (bd / 2 - 46) * K, lw, 92, shown, props.length > 6 ? 22 : 34, sw),
        ...hits,
      ]
      const vb: ViewBox = [0, -2, sx + lw + 20, hgt]
      return mechSvg(u, vb, defs, body, props.ariaLabel || 'Pavé à code', props.disabled)
    }
  },
})
</script>
