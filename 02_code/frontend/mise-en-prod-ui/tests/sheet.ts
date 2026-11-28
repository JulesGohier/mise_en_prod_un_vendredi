// Planche statique de tous les composants (rendu serveur) : ouvre dist-test/sheet.html dans un navigateur
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { catalogue } from '../src/catalogue'
import MpPlate from '../src/components/MpPlate.vue'

const size: Record<string, [number, number]> = { '1': [317, 171], '2v': [317, 342], '2x2': [634, 342] }
const app = createSSRApp({
  render: () => h('div', { style: 'display:flex;flex-wrap:wrap;gap:28px;padding:28px;background:#1f2640;font-family:sans-serif' },
    catalogue.map((it) => h('div', { style: 'color:#fff' }, [
      h('div', { style: 'margin-bottom:10px;font:800 14px monospace' }, `${String(it.id).padStart(2, '0')} · ${it.name}`),
      h('div', { style: `width:${size[it.footprint][0]}px;height:${size[it.footprint][1]}px` },
        [h(MpPlate, { label: it.name, status: it.id % 3 === 0 ? 'ko' : 'ok', showLed: it.led !== false }, () => h(it.component))]),
    ]))),
})
const html = await renderToString(app)
// tokens.css est recopié dans dist-test/sheet.html : ses polices y sont cherchées depuis dist-test/
const css = ['src/styles/tokens.css'].map((p) => readFileSync(p, 'utf8').replaceAll("url('./polices/", "url('../src/styles/polices/")).join('\n') + readdirSync('dist-test/assets').filter((f) => f.endsWith('.css')).map((f) => readFileSync('dist-test/assets/' + f, 'utf8')).join('\n')
writeFileSync('dist-test/sheet.html', `<!doctype html><meta charset="utf-8"><style>body{margin:0}${css}</style>${html}`)
console.log('planche écrite')
