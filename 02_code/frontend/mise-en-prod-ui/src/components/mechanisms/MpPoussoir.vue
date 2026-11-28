<script lang="ts">
/**
 * 01 · Poussoir — bouton encastré dans une cuvette, bague lumineuse.
 * Geste : un clic. Glisser hors du bouton avant de lâcher annule l'appui.
 * Émet action { pressed: true, ms } à chaque appui réussi, cancel sinon.
 */
import { defineComponent, reactive, type PropType } from 'vue'
import { K, btnLook, btnTravel, pushbutton } from '../../core/svg'
import { useMechanism, hitArea, type LocalPoint } from '../../core/useMechanism'
import { mechSvg, commonProps, type ViewBox } from '../../core/frame'
import type { ColorInput } from '../../core/color'

const R = 100, CX = 130, CY = 90
const VB: ViewBox = [0, 12, 260, 172]

export default defineComponent({
  name: 'MpPoussoir',
  props: {
    ...commonProps,
    /** couleur du capuchon (toute couleur CSS, ou palette) */
    color: { type: [String, Object] as PropType<ColorInput>, default: '#5b8cff' },
    /** couleur de la bague lumineuse (par défaut : celle du capuchon) */
    glow: { type: String, default: '' },
  },
  emits: ['action', 'cancel'],
  setup(props, { emit }) {
    const m = useMechanism()
    const st = reactive({ down: false, armed: false, hover: false })
    let t0 = 0
    const inside = (p: LocalPoint) => Math.hypot(p.x - CX, (p.y - CY) / K) <= 1.24 * R
    const finish = (ok: boolean) => {
      if (!st.down) return
      const success = ok && st.armed
      st.down = false; st.armed = false
      if (success) emit('action', { pressed: true, ms: Date.now() - t0 })
      else emit('cancel')
    }
    const handlers = m.drag(() => { st.down = true; st.armed = true; t0 = Date.now() }, (p) => { st.armed = inside(p) }, (p) => finish(inside(p)))
    const keyPress = () => { st.down = true; st.armed = true; t0 = Date.now(); m.later(() => finish(true), 120) }
    return () => {
      const look = btnLook(st.down && st.armed && !props.disabled, st.hover && !st.down, btnTravel(R))
      const pb = pushbutton(m.u, CX, CY, R, props.color, look, 3, props.glow || undefined)
      const hit = hitArea(CX - 1.24 * R, CY - 0.75 * R, 2.48 * R, 1.62 * R, { label: props.ariaLabel || 'Appuyer', round: true, disabled: props.disabled, onActivate: keyPress },
        { ...handlers, onPointerenter: () => { st.hover = true }, onPointerleave: () => { st.hover = false } })
      return mechSvg(m.u, VB, pb.d, [...pb.b, hit], props.ariaLabel || 'Poussoir', props.disabled)
    }
  },
})
</script>
