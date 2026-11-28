/**
 * Point d'entrée de la bibliothèque.
 *
 *   import { MpPlate, MpVanne } from 'mise-en-prod-ui'
 *   import 'mise-en-prod-ui/src/styles/tokens.css'
 *
 * Ou, pour tout enregistrer d'un coup : app.use(MiseEnProdUi)
 */
import type { App } from 'vue'
import MpPlate from './components/MpPlate.vue'
import MpEngraving from './components/MpEngraving.vue'
import MpLed from './components/MpLed.vue'
import { catalogue } from './catalogue'

export { MpPlate, MpEngraving, MpLed, catalogue }
export type { CatalogueItem, Footprint } from './catalogue'
export type { LedStatus } from './components/MpLed.vue'
export * from './core/color'
export { useMechanism, useLocalModel, hitArea, toLocal } from './core/useMechanism'
export { mechSvg, commonProps } from './core/frame'
export * as svg from './core/svg'

export { default as MpPoussoir } from './components/mechanisms/MpPoussoir.vue'
export { default as MpChampignon } from './components/mechanisms/MpChampignon.vue'
export { default as MpSousCapot } from './components/mechanisms/MpSousCapot.vue'
export { default as MpMaintien } from './components/mechanisms/MpMaintien.vue'
export { default as MpPompe } from './components/mechanisms/MpPompe.vue'
export { default as MpTige } from './components/mechanisms/MpTige.vue'
export { default as MpBascule } from './components/mechanisms/MpBascule.vue'
export { default as MpLevierCrans } from './components/mechanisms/MpLevierCrans.vue'
export { default as MpCase } from './components/mechanisms/MpCase.vue'
export { default as MpCle } from './components/mechanisms/MpCle.vue'
export { default as MpRadar } from './components/mechanisms/MpRadar.vue'
export { default as MpPotar } from './components/mechanisms/MpPotar.vue'
export { default as MpSelecteur } from './components/mechanisms/MpSelecteur.vue'
export { default as MpManivelle } from './components/mechanisms/MpManivelle.vue'
export { default as MpVanne } from './components/mechanisms/MpVanne.vue'
export { default as MpMolettes } from './components/mechanisms/MpMolettes.vue'
export { default as MpCadran } from './components/mechanisms/MpCadran.vue'
export { default as MpCurseur } from './components/mechanisms/MpCurseur.vue'
export { default as MpCompteur } from './components/mechanisms/MpCompteur.vue'
export { default as MpMixage } from './components/mechanisms/MpMixage.vue'
export { default as MpPave } from './components/mechanisms/MpPave.vue'
export { default as MpTerminal } from './components/mechanisms/MpTerminal.vue'
export { default as MpAiguille } from './components/mechanisms/MpAiguille.vue'
export { default as MpDip } from './components/mechanisms/MpDip.vue'
export { default as MpDiodes } from './components/mechanisms/MpDiodes.vue'
export { default as MpPads } from './components/mechanisms/MpPads.vue'
export { default as MpMatrice } from './components/mechanisms/MpMatrice.vue'
export { default as MpCable } from './components/mechanisms/MpCable.vue'
export { default as MpFils } from './components/mechanisms/MpFils.vue'
export { default as MpDisquette } from './components/mechanisms/MpDisquette.vue'
export { default as MpJoystick } from './components/mechanisms/MpJoystick.vue'
export { default as MpSchema } from './components/mechanisms/MpSchema.vue'
export { default as MpBadge } from './components/mechanisms/MpBadge.vue'
export { default as MpRelier } from './components/mechanisms/MpRelier.vue'
export { default as MpCollecteurs } from './components/mechanisms/MpCollecteurs.vue'
export { default as MpDynamo } from './components/mechanisms/MpDynamo.vue'
export { default as MpEcran } from './components/mechanisms/MpEcran.vue'
export { default as MpPetitEcran } from './components/mechanisms/MpPetitEcran.vue'

/** enregistre tous les composants (MpPlate, MpVanne…) dans l'application */
export default {
  install(app: App) {
    app.component('MpPlate', MpPlate)
    app.component('MpEngraving', MpEngraving)
    app.component('MpLed', MpLed)
    for (const it of catalogue) app.component(it.tag, it.component)
  },
}
