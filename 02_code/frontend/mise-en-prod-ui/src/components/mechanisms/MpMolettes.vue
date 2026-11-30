<script lang="ts">
/**
 * 16 · Molettes à code — des tambours chiffrés derrière leurs fenêtres, chacun avec ▲ et ▼, et une touche ✓.
 * v-model : le code affiché (chaîne de chiffres, ex. '427'). Émet action { code } quand on appuie sur ✓.
 * Geste : faire rouler un tambour (glisser haut/bas) ou toucher ▲ / ▼.
 * Dessin à plat (30 nov. 2026) : boîtier resserré, touches ▲ ▼ plus grandes, ✓ à droite du boîtier.
 */
import { defineComponent, reactive, watch, type VNode } from 'vue'
import { K, S, G, RR, box, keycap, clipDef, flatText, lin, f, INK } from '../../core/svg'
import { useMechanism, hitArea, useLocalModel, type DragHandlers } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'

const CYM = 150, ZT = 16, SP = 90
/** demi-profondeur du boîtier, position des touches ▲ ▼, taille des touches */
const BD = 96, DZ = 68, AW = 60, AD = 34

export default defineComponent({
  name: 'MpMolettes',
  props: {
    ...commonProps,
    modelValue: { type: String, default: undefined },
    /** nombre de tambours */
    wheels: { type: Number, default: 3 },
    /** couleur de la touche de validation */
    okColor: { type: String, default: '#6ee7b0' },
    /** inscription de la touche de validation */
    okLabel: { type: String, default: '✓' },
  },
  emits: ['update:modelValue', 'action'],
  setup(props, { emit }) {
    const m = useMechanism()
    const norm = (v: number) => ((v % 10) + 10) % 10
    const code = useLocalModel<string>(props, emit, '407'.padEnd(props.wheels, '0').slice(0, props.wheels))
    const st = reactive({ v: Array.from({ length: props.wheels }, (_, i) => Number(code.value[i] ?? 0)), anim: Array.from({ length: props.wheels }, () => true) })
    watch(code, (c) => { for (let i = 0; i < props.wheels; i++) if (norm(st.v[i]) !== Number(c[i] ?? 0)) st.v[i] = Number(c[i] ?? 0) })
    const drags: Record<number, { v0: number } | null> = {}
    const publish = () => { const c = st.v.map(norm).join(''); if (c !== code.value) code.value = c }
    const roll = (i: number, nv: number) => {
      st.v[i] = nv; st.anim[i] = true; publish()
      if (Math.abs(nv) > 5) m.later(() => {
        const old = st.v[i], n2 = norm(old), d = drags[i]
        if (d) d.v0 += n2 - old
        st.anim[i] = false; st.v[i] = n2
        m.later(() => { st.anim[i] = true }, 40)
      }, 260)
    }
    const wheelDrag = (i: number): DragHandlers => m.drag(
      () => { drags[i] = { v0: st.v[i] } },
      (p, d) => { const g = drags[i]; if (!g) return; const nv = g.v0 + Math.round((d.p0.y - p.y) / 22); if (nv !== st.v[i]) roll(i, nv) },
      () => { drags[i] = null },
    )
    const validate = () => m.press('ok', 6.6, () => emit('action', { code: st.v.map(norm).join('') }))
    return () => {
      const u = m.u, sw = 3, N = props.wheels
      const xs = Array.from({ length: N }, (_, i) => 190 + (i - (N - 1) / 2) * SP)
      const x0 = xs[0] - 60, W = (N - 1) * SP + 120
      const defs: ReturnType<typeof clipDef>[] = [lin(`${u}-shade`, [[0, 'rgba(5,7,14,.85)'], [0.3, 'rgba(5,7,14,.12)'], [0.5, 'rgba(5,7,14,0)'], [0.7, 'rgba(5,7,14,.12)'], [1, 'rgba(5,7,14,.85)']], 0, 0, 0, 1)]
      const body = [RR(x0 - 6, CYM - (BD + 6) * K, W + 12, (2 * BD + 12) * K + 6, 16, `fill: rgba(5,7,14,.35); filter: url(#${u}-b2)`), ...box(x0, CYM - BD * K, W, 2 * BD, 16, 0, ZT, `url(#${u}-gt)`, `url(#${u}-gs)`, sw)]
      const hits: VNode[] = []
      const wy = CYM - 40 * K - ZT * S, wh = 80 * K
      xs.forEach((c, i) => {
        const id = `${u}-win${i}`
        defs.push(clipDef(id, `M${f(c - 31)},${f(wy)}h62v${f(wh)}h-62Z`))
        const strip = Array.from({ length: 30 }, (_, j) => [
          RR(c - 31, wy + wh / 2 + j * 40 - 19, 62, 38, 0, 'fill: #f4f6fb'),
          flatText(c, wy + wh / 2 + j * 40, j % 10, 32, INK),
        ]).flat()
        body.push(RR(c - 38, wy - 5 * K, 76, wh + 10 * K, 8, `fill: #0b0f1c; stroke: ${INK}; stroke-width: ${sw}`))
        body.push(G(`clip-path: url(#${id})`, [
          G(`transform: translateY(${f(-(10 + st.v[i]) * 40)}px); transition: ${st.anim[i] ? 'transform .22s cubic-bezier(.3,1.5,.5,1)' : 'none'}`, strip),
          RR(c - 31, wy, 62, wh, 0, `fill: url(#${u}-shade)`),
        ]))
        for (const [nm, dz, ch, dir] of [[`u${i}`, -DZ, '▲', 1], [`d${i}`, DZ, '▼', -1]] as [string, number, string, number][]) {
          const ky = CYM + dz * K - (AD / 2) * K
          const k = keycap(u, nm, c - AW / 2, ky, AW, AD, ch, sw, { size: 20, z: 12, dy: m.keys[nm] ?? 0 })
          defs.push(...k.d)
          body.push(G(`transform: translateY(${f(-ZT * S)}px)`, k.b))
          hits.push(hitArea(c - SP / 2 + 4, ky - 12 * S - ZT * S - (dz < 0 ? 10 : 2), SP - 8, AD * K + 12 * S + 12, { label: `Molette ${i + 1} : ${dir > 0 ? 'plus' : 'moins'} un`, disabled: props.disabled, onActivate: () => m.press(nm, 6.6, () => roll(i, st.v[i] + dir)) }, { onClick: () => m.press(nm, 6.6, () => roll(i, st.v[i] + dir)) }))
        }
        hits.push(hitArea(c - 34, wy - 6, 68, wh + 12, {
          label: `Faire rouler la molette ${i + 1}`, cursor: 'ns-resize', disabled: props.disabled,
          keys: { ArrowUp: () => roll(i, st.v[i] + 1), ArrowDown: () => roll(i, st.v[i] - 1) },
        }, wheelDrag(i)))
      })
      const okx = x0 + W + 18, OW = 76, OD = 70
      const ok = keycap(u, 'ok', okx, CYM - (OD / 2) * K, OW, OD, props.okLabel, sw, { size: 28, z: 12, top: props.okColor, dy: m.keys.ok ?? 0 })
      defs.push(...ok.d); body.push(...ok.b)
      hits.push(hitArea(okx - 6, CYM - BD * K - ZT * S, OW + 12, 2 * BD * K + ZT * S, { label: 'Valider le code', disabled: props.disabled, onActivate: validate }, { onClick: validate }))
      const vb: ViewBox = [x0 - 14, CYM - BD * K - ZT * S - 12, W + 18 + OW + 28, 2 * BD * K + ZT * S + 24]
      return mechSvg(u, vb, defs, [...body, ...hits], props.ariaLabel || 'Molettes à code', props.disabled)
    }
  },
})
</script>
