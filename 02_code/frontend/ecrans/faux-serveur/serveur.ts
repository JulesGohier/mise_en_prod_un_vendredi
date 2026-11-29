/**
 * Faux serveur WebSocket du lot L5 : il parle exactement le format de 02_code/contrat/,
 * avec ses propres panneaux et ordres factices (partie.ts), pour jouer contre l'écran joueur
 * sans le serveur Java (lot L7).
 *
 *   npm run faux-serveur                       WebSocket sur ws://<machine>:8081/ws
 *   npm run faux-serveur -- --statique         sert aussi .output/public (après npm run generate),
 *                                              écrans et WebSocket à la même adresse, comme le WAR
 *   options : --port 8081  --graine 42  --etapes 1 (dernière étape)  --depart 6 (étape après la démo)
 *             --libre 10000 (démo libre, en ms)  --clavier  --statique [dossier]
 *             --ouverture-auto (essai rapide : la démo s'ouvre seule quand les trois sont prêts)
 *
 * Comme le vrai serveur (lot L7) : la démo attend `openDemo`, une pause attend `resume`, un
 * nouvel onglet en cours de partie attend `admit`. Code arbitre : MISEENPROD_CODE_ARBITRE, sinon
 * 6 chiffres tirés au démarrage et écrits sur la console.
 *
 * L'arbitre, en attendant le lot L10 : la page http://<machine>:8081/faux-arbitre (code, messages
 * d'arbitre du contrat, vue `overview`, « Accepter » un onglet en attente), ou le clavier du terminal :
 *   o ouvrir la démo · s passer au lancement · d recommencer la démo · p pause · r reprise
 *   a annuler la partie · v valider le résultat · q quitter
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, type WebSocket } from 'ws'
import type { ServerMessage } from '../app/types/contrat.ts'
import { FaussePartie, type ConfigJeu, type OptionsPartie } from './partie.ts'

const ICI = fileURLToPath(new URL('.', import.meta.url))
export const CHEMIN_CONFIG = resolve(ICI, '../../../config/etapes.json')

export function lireConfig(chemin = CHEMIN_CONFIG): ConfigJeu {
  return JSON.parse(readFileSync(chemin, 'utf8')) as ConfigJeu
}

export interface OptionsServeur extends Partial<Omit<OptionsPartie, 'config'>> {
  port?: number
  hote?: string
  /** dossier des écrans générés (nuxt generate) à servir à la même adresse */
  statique?: string | null
  config?: ConfigJeu
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}

function servirStatique(dossier: string, req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://x')
  const demande = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
  let fichier = join(dossier, demande)
  if (!fichier.startsWith(dossier)) { res.writeHead(403).end(); return }
  if (!existsSync(fichier) || statSync(fichier).isDirectory()) {
    const index = join(fichier, 'index.html')
    // application d'une seule page : /jouer, /bac-a-sable… renvoient l'application (comme le WAR)
    fichier = existsSync(index) ? index : existsSync(join(dossier, '200.html')) ? join(dossier, '200.html') : join(dossier, 'index.html')
  }
  if (!existsSync(fichier)) { res.writeHead(404).end('introuvable'); return }
  res.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
  res.end(readFileSync(fichier))
}

/** démarre le faux serveur ; `port: 0` choisit un port libre (tests) */
export function demarrerFauxServeur(o: OptionsServeur = {}): Promise<{ port: number; partie: FaussePartie; fermer: () => Promise<void> }> {
  const config = o.config ?? lireConfig()
  const partie = new FaussePartie({ ...o, config })
  const statique = o.statique ? resolve(o.statique) : null
  const http = createServer((req, res) => {
    if ((req.url ?? '').split('?')[0] === '/faux-arbitre') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(readFileSync(join(ICI, 'arbitre.html')))
    } else if (statique) servirStatique(statique, req, res)
    else res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('Faux serveur du jeu : WebSocket sur /ws\n')
  })
  const wss = new WebSocketServer({ server: http, path: '/ws' })
  wss.on('connection', (ws: WebSocket) => {
    const session = partie.connecter({
      envoyer: (m: ServerMessage) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)) },
      fermer: (code, raison) => ws.close(code, raison),
    })
    ws.on('message', (data) => session.recevoir(String(data)))
    ws.on('close', () => session.fermer())
    ws.on('error', () => session.fermer())
  })
  return new Promise((ok) => {
    http.listen(o.port ?? 8081, o.hote ?? '0.0.0.0', () => {
      const adresse = http.address()
      const port = typeof adresse === 'object' && adresse ? adresse.port : 0
      ok({
        port,
        partie,
        fermer: () => new Promise<void>((fin) => {
          partie.arreter()
          for (const c of wss.clients) c.terminate()
          wss.close()
          http.close(() => fin())
        }),
      })
    })
  })
}

// ---------- en ligne de commande ----------
function lireArguments(argv: string[]): OptionsServeur {
  const o: OptionsServeur = {}
  const suivant = (i: number) => argv[i + 1]
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--port') o.port = Number(suivant(i++))
    else if (a === '--hote') o.hote = suivant(i++)
    else if (a === '--graine') o.graine = Number(suivant(i++))
    else if (a === '--etapes') o.etapes = Number(suivant(i++))
    else if (a === '--depart') o.depart = Number(suivant(i++))
    else if (a === '--libre') o.config = { ...(o.config ?? lireConfig()), timings: { ...(o.config ?? lireConfig()).timings, demoFreeMs: Number(suivant(i++)) } }
    else if (a === '--clavier') o.clavier = true
    else if (a === '--ouverture-auto') o.ouvertureAuto = true
    else if (a === '--statique') o.statique = suivant(i)?.startsWith('--') || !suivant(i) ? resolve(ICI, '../.output/public') : suivant(i++)
  }
  return o
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = lireArguments(process.argv.slice(2))
  const { port, partie, fermer } = await demarrerFauxServeur(options)
  console.log(`faux serveur : ws://localhost:${port}/ws${options.statique ? ` et écrans sur http://localhost:${port}/jouer?place=A` : ''} · arbitre : http://localhost:${port}/faux-arbitre`)
  console.log('touches : o ouvrir la démo · s lancement · d recommencer la démo · p pause · r reprise · a annuler · v valider · q quitter')
  const commandes = { o: 'openDemo', s: 'skipToLaunch', d: 'restartDemo', p: 'pause', r: 'resume', a: 'abort', v: 'validate' } as const
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', async (txt: string) => {
    for (const ch of txt.trim()) {
      if (ch === 'q') { await fermer(); process.exit(0) }
      const c = commandes[ch as keyof typeof commandes]
      if (c) partie.commande(c)
    }
  })
  process.on('SIGINT', async () => { await fermer(); process.exit(0) })
}
