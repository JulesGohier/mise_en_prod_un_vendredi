// Rendu côté serveur de chaque composant avec ses props par défaut et des variantes :
// vérifie qu'aucun ne plante et que le SVG produit est complet.
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { catalogue } from '../src/catalogue'
import MpPlate from '../src/components/MpPlate.vue'

let bad = 0
for (const item of catalogue) {
  for (const [i, props] of [{}, ...(item.variants ?? [])].entries()) {
    try {
      const app = createSSRApp({ render: () => h(MpPlate, { label: item.name, status: 'ok', showLed: item.led !== false }, () => h(item.component, props)) })
      const html = await renderToString(app)
      const ok = html.includes('<svg') && html.includes('</svg>') && !/NaN|undefined/.test(html)
      if (!ok) { bad++; console.log('PROBLÈME', item.id, item.name, 'variante', i, /NaN/.test(html) ? 'NaN' : '', /undefined/.test(html) ? 'undefined' : '') }
      else if (i === 0) console.log(String(item.id).padStart(2, '0'), item.name.padEnd(26), Math.round(html.length / 1024) + ' Ko')
    } catch (e) { bad++; console.log('ERREUR', item.id, item.name, 'variante', i, (e as Error).message) }
  }
}
console.log(bad ? `${bad} problème(s)` : 'tous les composants se rendent')
process.exit(bad ? 1 : 0)
