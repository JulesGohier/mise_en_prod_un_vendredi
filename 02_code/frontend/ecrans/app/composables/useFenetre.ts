/**
 * Taille de la fenêtre et plein écran, suivis en direct (vérification au lancement, CL-25).
 */
import type { Fenetre } from '~/lib/ecran'
import { assezGrande, enPleinEcran } from '~/lib/ecran'

export function useFenetre() {
  const { ecran } = useAppConfig()
  const lire = (): Fenetre => ({
    largeur: window.innerWidth,
    hauteur: window.innerHeight,
    ecran: { largeur: window.screen.width, hauteur: window.screen.height },
    pleinEcranApi: document.fullscreenElement !== null,
  })
  const fenetre = ref<Fenetre>(lire())
  /** la fenêtre a été en plein écran depuis le chargement de la page */
  const pleinEcranVu = ref(enPleinEcran(fenetre.value))
  const maj = () => {
    fenetre.value = lire()
    if (enPleinEcran(fenetre.value)) pleinEcranVu.value = true
  }
  onMounted(() => {
    window.addEventListener('resize', maj)
    document.addEventListener('fullscreenchange', maj)
    document.addEventListener('visibilitychange', maj)
    maj()
  })
  onBeforeUnmount(() => {
    window.removeEventListener('resize', maj)
    document.removeEventListener('fullscreenchange', maj)
    document.removeEventListener('visibilitychange', maj)
  })

  /** demande le plein écran (doit suivre un clic) ; sans effet si le navigateur refuse */
  async function passerEnPleinEcran() {
    if (document.fullscreenElement) return
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }) } catch { /* refusé : F11 reste possible */ }
    maj()
  }

  const assez = computed(() => assezGrande(fenetre.value, ecran.min))
  return { fenetre, pleinEcranVu, assez, min: ecran.min, passerEnPleinEcran }
}
