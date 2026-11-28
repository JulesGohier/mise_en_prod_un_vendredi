<script lang="ts">
/**
 * 38 · Petit écran — un mot-clé d'état et sa consigne entre parenthèses, sur une seule case.
 * C'est MpEcran en variante « small » : mêmes props (message, hint, tone, accent) et même slot.
 *
 *   <MpPetitEcran message="DISQUE PLEIN" hint="purge les logs" tone="warning" />
 */
import { defineComponent, h, type PropType } from 'vue'
import MpEcran, { type Tone } from './MpEcran.vue'
import { commonProps } from '../../core/frame'

export default defineComponent({
  name: 'MpPetitEcran',
  props: {
    ...commonProps,
    message: { type: String, default: 'DISQUE PLEIN' },
    hint: { type: String, default: 'purge les logs' },
    tone: { type: String as PropType<Tone>, default: 'warning' },
    accent: { type: String, default: '' },
    hintColor: { type: String, default: 'var(--mp-screen-text, #7ef0bd)' },
  },
  setup(props, { slots }) {
    return () => h(MpEcran, { ...props, variant: 'small', title: '' }, slots)
  },
})
</script>
