// Richtet alles ein. Mehrfach ausführen ist ungefährlich.
//   node einrichten.mjs          Server veröffentlichen und Alexa-Skill anlegen
//   node einrichten.mjs stimme   laute Durchsagen über Voice Monkey
//   node einrichten.mjs bote     Antworten sofort an den richtigen Chat bringen
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

const HIER = fileURLToPath(new URL('.', import.meta.url))
process.chdir(HIER)
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js'
const ASK = 'node_modules/ask-cli/dist/bin/ask.js'
const GEHEIM = '.geheim.json'

function stopp(text) {
  console.error(`\nAbgebrochen: ${text}`)
  process.exit(1)
}

/** Startet ein Werkzeug sichtbar im Fenster; mit { still: true } wird die Ausgabe zurückgegeben. */
function los(skript, args, { still = false, eingabe, env, darfScheitern = false } = {}) {
  const r = spawnSync(process.execPath, [skript, ...args], {
    encoding: 'utf8',
    input: eingabe,
    env: { ...process.env, ...env },
    stdio: [eingabe === undefined ? 'inherit' : 'pipe', still ? 'pipe' : 'inherit', still ? 'pipe' : 'inherit']
  })
  if (r.status !== 0 && !darfScheitern) stopp(`"${args.slice(0, 2).join(' ')}" ist fehlgeschlagen.${still ? `\n${r.stderr || r.stdout}` : ''}`)
  return { ok: r.status === 0, aus: r.stdout || '' }
}

const lies = datei => (existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : {})
const merke = neu => writeFileSync(GEHEIM, JSON.stringify({ ...lies(GEHEIM), ...neu }, null, 2), { mode: 0o600 })
const setzeGeheimnisse = werte => los(WRANGLER, ['secret', 'bulk'], { eingabe: JSON.stringify(werte) })

async function frage(fragen) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const antworten = []
  for (const f of fragen) antworten.push((await rl.question(`${f}: `)).trim())
  rl.close()
  if (antworten.some(a => !a)) stopp('Es fehlt eine Angabe.')
  return antworten
}

function veroeffentliche() {
  if (!los(WRANGLER, ['whoami', '--json'], { still: true, darfScheitern: true }).ok) {
    console.log('\nEs öffnet sich der Browser. Melde dich bei Cloudflare an (kostenloses Konto genügt).')
    los(WRANGLER, ['login'])
  }
  const datei = join(HIER, '.wrangler-ausgabe.ndjson')
  rmSync(datei, { force: true })
  los(WRANGLER, ['deploy'], { env: { WRANGLER_OUTPUT_FILE_PATH: datei } })
  const zeilen = existsSync(datei) ? readFileSync(datei, 'utf8').trim().split('\n').map(z => JSON.parse(z)) : []
  rmSync(datei, { force: true })
  const ziel = zeilen.find(z => z.type === 'deploy')?.targets?.find(t => t.includes('.workers.dev'))
  if (!ziel) stopp('Cloudflare hat keine workers.dev-Adresse gemeldet.')
  return ziel.startsWith('http') ? ziel.replace(/\/$/, '') : `https://${ziel}`
}

function baueSkillPaket(url) {
  rmSync('.bau', { recursive: true, force: true })
  cpSync('skill-package', '.bau/skill-package', { recursive: true })
  const datei = '.bau/skill-package/skill.json'
  writeFileSync(datei, readFileSync(datei, 'utf8').replaceAll('__WORKER_URL__', url))
}

async function einrichten() {
  console.log('\n[1/3] Server bei Cloudflare')
  const url = veroeffentliche()
  const schluessel = lies(GEHEIM).schluessel || randomBytes(32).toString('hex')
  merke({ url, schluessel })
  setzeGeheimnisse({ MCP_SCHLUESSEL: schluessel })

  console.log('\n[2/3] Alexa-Skill')
  // Das Profil entsteht schon beim Anmelden; ohne vendor_id fehlt aber noch das Entwicklerkonto.
  const angemeldet = () => !!lies(join(homedir(), '.ask', 'cli_config')).profiles?.default?.vendor_id
  if (!angemeldet()) {
    console.log('Es öffnet sich der Browser. Nimm dasselbe Amazon-Konto wie auf deinem Echo Dot.')
    console.log('Auf die Frage nach einem AWS-Konto antworte mit "n".')
    los(ASK, ['configure'], { darfScheitern: true })
    if (!angemeldet()) {
      stopp('Dein Amazon-Konto ist noch kein Entwicklerkonto (kostenlos).\n' +
        '1. Öffne https://developer.amazon.com/alexa/console/ask und melde dich mit dem Amazon-Konto deines Echo an.\n' +
        '2. Fülle das Formular aus, bis du die leere Skill-Liste siehst.\n' +
        '3. Starte EINRICHTEN.bat noch einmal.')
    }
  }
  baueSkillPaket(url)
  los(ASK, ['deploy', '--ignore-hash'])
  const skill = lies('.ask/ask-states.json').profiles?.default?.skillId
  if (!skill) stopp('Der Skill wurde nicht angelegt.')

  console.log('\n[3/3] Server und Skill verbinden')
  const roh = los(ASK, ['smapi', 'get-skill-credentials', '-s', skill], { still: true }).aus
  const c = JSON.parse(roh.slice(roh.indexOf('{'))).skillMessagingCredentials
  if (!c?.clientId) stopp('Amazon hat keine Zugangsdaten für Benachrichtigungen geliefert.')
  setzeGeheimnisse({ ALEXA_SKILL_ID: skill, ALEXA_CLIENT_ID: c.clientId, ALEXA_CLIENT_SECRET: c.clientSecret })

  console.log(`
Fertig. Sag jetzt: "Alexa, öffne Claude Zentrale".

Noch zwei Handgriffe (genau beschrieben in README.md):
 1. Alexa-App: Skill "Claude Zentrale" öffnen (Mehr > Skills > Ihre Skills > Entwickler)
    und Benachrichtigungen erlauben.
 2. claude.ai > Einstellungen > Connectors > eigenen Connector hinzufügen
    Name:    Alexa
    Adresse: ${url}/mcp/${schluessel}

Die Adresse ist wie ein Passwort. Bitte nicht weitergeben.`)
}

async function stimme() {
  const [token, geraet] = await frage(['Voice-Monkey-Token', 'Geräte-Id des Echo Dot'])
  setzeGeheimnisse({ VOICEMONKEY_TOKEN: token, VOICEMONKEY_GERAET: geraet })
  console.log('Fertig. Der Echo spricht Meldungen jetzt laut aus, außer zwischen 22 und 8 Uhr.')
}

async function bote() {
  const [url, token] = await frage(['Fire-URL der geplanten Aufgabe', 'Token (sk-ant-oat01-...)'])
  if (!/^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/trig_\w+\/fire$/.test(url)) stopp('Das ist keine Fire-URL.')
  setzeGeheimnisse({ BOTE_URL: url, BOTE_TOKEN: token })
  console.log('Fertig. Gesprochene Antworten wecken jetzt sofort den richtigen Chat.')
}

if (!existsSync(WRANGLER) || !existsSync(ASK)) stopp('Bitte zuerst "npm install" ausführen.')
const befehl = { undefined: einrichten, stimme, bote }[process.argv[2]]
if (!befehl) stopp('Unbekannter Befehl. Möglich: nichts, stimme, bote.')
await befehl()
