/**
 * L'heure locale, rafraîchie dix fois par seconde : chrono, compte à rebours des ordres,
 * bulles et voiles s'en servent pour s'afficher entre deux messages du serveur.
 */
export function useHorloge(periodeMs = 100) {
  const maintenant = ref(Date.now())
  let minuterie: ReturnType<typeof setInterval> | null = null
  onMounted(() => { minuterie = setInterval(() => { maintenant.value = Date.now() }, periodeMs) })
  onBeforeUnmount(() => { if (minuterie) clearInterval(minuterie) })
  return maintenant
}
