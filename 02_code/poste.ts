// Lance un poste du jeu (lot L11) : le WAR de `npm run build` sur Payara Micro, avec le code de l'arbitre, le nom
// du poste et les dossiers du journal et des résultats fixés (01_design/FICHE_ARBITRE.md).
//
//   cd 02_code && npm run poste -- --poste poste-1 --code 135790 [--port 8080]
//
// Le journal et les résultats vont dans 02_code/backend/journal et 02_code/backend/resultats, quel que soit le
// dossier d'où l'on lance, sauf si MISEENPROD_JOURNAL ou MISEENPROD_RESULTATS sont déjà fixés.
// Node passe les arguments tels quels à Java : sous Git Bash, `--contextroot /` n'est pas converti en chemin.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir, networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values: a } = parseArgs({ options: { poste: { type: 'string' }, code: { type: 'string' }, port: { type: 'string', default: '8080' } } })
const backend = join(import.meta.dirname, 'backend')
const war = join(backend, 'target', 'mise-en-prod.war')
const version = /<payara\.version>([^<]+)</.exec(readFileSync(join(backend, 'pom.xml'), 'utf8'))?.[1] ?? ''
const jar = join(homedir(), '.m2', 'repository', 'fish', 'payara', 'extras', 'payara-micro', version, `payara-micro-${version}.jar`)

function arreter(message: string): never {
  console.error(message)
  process.exit(1)
}
const code = a.code?.trim()
if (!a.poste || !code) arreter('usage : npm run poste -- --poste poste-1 --code <code arbitre> [--port 8080]')
if (!existsSync(war)) arreter(`${war} manque : lancer d'abord npm run build dans 02_code`)
if (!existsSync(jar)) arreter(`${jar} manque : lancer une fois, avec internet, mvn package payara-micro:start dans 02_code/backend`)

const env = {
  ...process.env,
  MISEENPROD_CODE_ARBITRE: code,
  MISEENPROD_POSTE: a.poste,
  MISEENPROD_JOURNAL: process.env.MISEENPROD_JOURNAL || join(backend, 'journal'),
  MISEENPROD_RESULTATS: process.env.MISEENPROD_RESULTATS || join(backend, 'resultats'),
}
// les adresses à mettre en marque-page sur les PC des joueurs et de l'arbitre
const ips = Object.values(networkInterfaces()).flat().flatMap((i) => (i && i.family === 'IPv4' && !i.internal ? [i.address] : []))
console.log(`Poste ${a.poste}, adresses : ${['localhost', ...ips].map((h) => `http://${h}:${a.port}/`).join('  ')}`)
console.log('Joueurs : /jouer?place=A, /jouer?place=B, /jouer?place=C · arbitre : /arbitre · classement : /classement')
console.log(`Journal : ${env.MISEENPROD_JOURNAL} · résultats : ${env.MISEENPROD_RESULTATS}`)

const java = spawn('java', ['-jar', jar, '--deploy', war, '--contextroot', '/', '--port', a.port, '--nocluster'], { stdio: 'inherit', env })
java.on('error', (e) => arreter(`java introuvable (${e.message}) : installer Java 21 ou plus et le mettre dans le PATH`))
java.on('exit', (c) => process.exit(c ?? 1))
