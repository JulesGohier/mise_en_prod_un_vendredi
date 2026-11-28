// L9 : les polices sont embarquées et rien n'est chargé depuis internet, le jeu tourne sur un réseau
// local (REGLES.md § 9). Lit les sources des écrans et de la bibliothèque, et la sortie de
// npm run generate quand elle existe. Le chargement réel, réseau coupé, est vérifié dans Chrome
// (tests/navigateur/ecran.test.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'

const ECRANS = new URL('../', import.meta.url)
const UI = new URL('../../mise-en-prod-ui/', import.meta.url)
const PUBLIC = new URL('.output/public/', ECRANS)
const TEXTE = /\.(vue|ts|js|mjs|css|html|md|json)$/

// adresses externes (http, https ou //) : Google Fonts, url() et @import de CSS, <link href>, link de app.head
const EXTERNE = [
  /fonts\.(googleapis|gstatic)\.com/g,
  /url\(\s*['"]?(https?:)?\/\//g,
  /@import\s+(url\()?\s*['"]?(https?:)?\/\//g,
  /<link[^>]+href=["']?(https?:)?\/\//g,
  /href:\s*['"](https?:)?\/\//g,
]

/** fichiers texte sous chaque chemin (dossier parcouru en entier, ou fichier seul) */
function fichiers(racine: URL, chemins: string[]): URL[] {
  return chemins.map((c) => new URL(c, racine)).filter((u) => existsSync(u)).flatMap((u) =>
    statSync(u).isDirectory()
      ? readdirSync(u, { recursive: true, encoding: 'utf8' }).filter((f) => TEXTE.test(f)).map((f) => new URL(f.replaceAll('\\', '/'), u))
      : [u])
}

function adressesExternes(liste: URL[]): string[] {
  return liste.flatMap((u) => {
    const texte = readFileSync(u, 'utf8')
    return EXTERNE.flatMap((re) => texte.match(re) ?? []).map((m) => `${decodeURIComponent(u.pathname)} : ${m}`)
  })
}

test('aucune adresse externe de police ni de feuille de style dans les sources', () => {
  const liste = [
    ...fichiers(ECRANS, ['app/', 'faux-serveur/', 'tests/', 'nuxt.config.ts']),
    ...fichiers(UI, ['src/', 'playground/', 'tests/', 'README.md']),
  ]
  assert.ok(liste.length > 50, `sources trouvées : ${liste.length}`)
  assert.deepEqual(adressesExternes(liste), [])
})

test('tokens.css déclare les deux polices sur des fichiers du dépôt, avec leur licence', () => {
  const styles = new URL('src/styles/', UI)
  const tokens = readFileSync(new URL('tokens.css', styles), 'utf8')
  for (const famille of ['Barlow Condensed', 'JetBrains Mono']) {
    const regle = tokens.match(new RegExp(`@font-face \\{[^}]*font-family: '${famille}'[^}]*\\}`))?.[0]
    assert.ok(regle, `@font-face de ${famille}`)
    const fichier = regle.match(/url\('(\.\/polices\/[^']+\.woff2)'\)/)?.[1]
    assert.ok(fichier && existsSync(new URL(fichier, styles)), `fichier de ${famille} : ${fichier}`)
  }
  for (const licence of ['OFL-BarlowCondensed.txt', 'OFL-JetBrainsMono.txt']) {
    assert.match(readFileSync(new URL(`polices/${licence}`, styles), 'utf8'), /SIL Open Font License, Version 1\.1/)
  }
})

test('sortie de npm run generate : les deux polices y sont, aucune adresse externe', { skip: !existsSync(PUBLIC) && 'lancer npm run generate' }, () => {
  const liste = fichiers(PUBLIC, ['./'])
  const polices = readdirSync(new URL('_nuxt/', PUBLIC)).filter((f) => f.endsWith('.woff2'))
  assert.equal(polices.length, 2, `woff2 dans _nuxt/ : ${polices.join(', ')}`)
  assert.deepEqual(adressesExternes(liste), [])
})
