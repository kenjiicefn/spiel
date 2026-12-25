// Läuft gegen den echten Worker in workerd. Alles außerhalb (Amazon, Voice Monkey, Claude) ist nachgestellt.
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createSign, randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Miniflare, Response } from 'miniflare'

const SKILL = 'amzn1.ask.skill.test'
const GEHEIM = 'test-schluessel'
let dir, bundle, ca, mf, rufe, kaputt

function zertifikate() {
  const p = f => join(dir, f)
  const ssl = (...a) => execFileSync('openssl', a, { stdio: 'pipe' })
  const machen = (name, san, tage) => {
    ssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', p(`${name}.key`), '-out', p(`${name}.csr`), '-subj', `/CN=${san}`)
    writeFileSync(p(`${name}.ext`), `subjectAltName=DNS:${san}`)
    ssl('x509', '-req', '-in', p(`${name}.csr`), '-CA', p('ca.pem'), '-CAkey', p('ca.key'), '-CAcreateserial', '-days', tage, '-extfile', p(`${name}.ext`), '-out', p(`${name}.pem`))
    return { key: readFileSync(p(`${name}.key`), 'utf8'), pem: readFileSync(p(`${name}.pem`), 'utf8') }
  }
  ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', p('ca.key'), '-out', p('ca.pem'), '-subj', '/CN=Test CA', '-days', '30')
  const caPem = readFileSync(p('ca.pem'), 'utf8')
  ssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', p('ca2.key'), '-out', p('ca2.pem'), '-subj', '/CN=Test CA', '-days', '30')
  const gut = machen('gut', 'echo-api.amazon.com', '30')
  const falsch = machen('falsch', 'boese.example', '30')
  return {
    gut: { key: gut.key, kette: gut.pem + caPem },
    name: { key: falsch.key, kette: falsch.pem + caPem },
    kette: { key: gut.key, kette: gut.pem + readFileSync(p('ca2.pem'), 'utf8') }
  }
}

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'alexa-'))
  ca = zertifikate()
  execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--dry-run', '--outdir', join(dir, 'aus')], { stdio: 'pipe' })
  bundle = readFileSync(join(dir, 'aus', 'index.js'), 'utf8')
})
after(async () => { await mf?.dispose(); rmSync(dir, { recursive: true, force: true }) })

async function starte(extra = {}) {
  await mf?.dispose()
  rufe = []
  kaputt = new Set()
  mf = new Miniflare({
    modules: [{ type: 'ESModule', path: 'index.js', contents: bundle }],
    compatibilityDate: '2026-08-01',
    compatibilityFlags: ['nodejs_compat'],
    durableObjects: { ZENTRALE: { className: 'Zentrale', useSQLite: true } },
    bindings: { MCP_SCHLUESSEL: GEHEIM, ALEXA_SKILL_ID: SKILL, ZEITZONE: 'Europe/Berlin', ...extra },
    outboundService: async req => {
      const u = new URL(req.url)
      if (u.hostname === 's3.amazonaws.com') return new Response(ca[u.pathname.split('/').pop().replace('.pem', '')].kette)
      rufe.push({ host: u.hostname, pfad: u.pathname, kopf: Object.fromEntries(req.headers), text: await req.text() })
      if (kaputt.has(u.hostname)) return new Response('kaputt', { status: 500 })
      if (u.hostname === 'api.amazon.com') return Response.json({ access_token: 'tok' })
      return Response.json({ ok: true })
    }
  })
}
beforeEach(() => starte())

const post = (pfad, body, headers = {}) => mf.dispatchFetch('http://x' + pfad, { method: 'POST', body, headers })

async function anfrage(request, attributes = {}, { zert = 'gut', url, skill = SKILL, alter = 0, faelsche } = {}) {
  let roh = JSON.stringify({
    version: '1.0',
    session: { application: { applicationId: skill }, attributes },
    context: { System: { application: { applicationId: skill } } },
    request: { requestId: randomUUID(), timestamp: new Date(Date.now() - alter).toISOString(), locale: 'de-DE', ...request }
  })
  const signatur = createSign('RSA-SHA256').update(roh).sign(ca[zert].key, 'base64')
  if (faelsche) roh = roh.replace('de-DE', 'en-US')
  return post('/alexa', roh, { 'signature-256': signatur, signaturecertchainurl: url || `https://s3.amazonaws.com/echo.api/${zert}.pem` })
}

/** Ein Gespräch: merkt sich die Session-Attribute wie der Echo. */
function gespraech() {
  let attr = {}
  const senden = async request => {
    const r = await anfrage(request, attr)
    assert.equal(r.status, 200)
    const j = await r.json()
    attr = JSON.parse(JSON.stringify(j.sessionAttributes || {}))
    return { text: j.response.outputSpeech.ssml.replace(/<\/?speak>/g, ''), ende: j.response.shouldEndSession, frei: !!j.response.directives }
  }
  return {
    oeffne: () => senden({ type: 'LaunchRequest' }),
    sag: (name, slots = {}) => senden({
      type: 'IntentRequest',
      intent: { name, slots: Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, { name: k, value: v }])) }
    })
  }
}

let nr = 0
async function mcp(method, params, pfad = `/mcp/${GEHEIM}`, headers) {
  return post(pfad, JSON.stringify({ jsonrpc: '2.0', id: ++nr, method, params }), { 'content-type': 'application/json', ...headers })
}
async function tool(name, args = {}) {
  const { result } = await (await mcp('tools/call', { name, arguments: args })).json()
  return { fehler: !!result.isError, text: result.content[0].text }
}
const melde = (chat, stand, text, mehr = {}) => tool('alexa_melden', { chat, stand, text, ...mehr })

test('nur echte Anfragen von Amazon für diesen Skill kommen durch', async () => {
  const start = { type: 'LaunchRequest' }
  assert.equal((await anfrage(start)).status, 200)
  for (const [was, o] of Object.entries({
    'veränderter Text': { faelsche: true },
    'falscher Name im Zertifikat': { zert: 'name' },
    'falsche Kette': { zert: 'kette' },
    'fremde Adresse': { url: 'https://boese.example/echo.api/gut.pem' },
    'Pfad-Trick': { url: 'https://s3.amazonaws.com/echo.api/../boese/gut.pem' },
    'fremder Skill': { skill: 'amzn1.ask.skill.anders' },
    'zu alt': { alter: 200_000 }
  })) assert.equal((await anfrage(start, {}, o)).status, 400, was)
  assert.equal((await post('/alexa', '{}')).status, 400)
})

test('ohne hinterlegte Skill-Id wird alles abgelehnt', async () => {
  await starte({ ALEXA_SKILL_ID: '' })
  assert.equal((await anfrage({ type: 'LaunchRequest' }, {}, { skill: '' })).status, 400)
})

test('MCP: Zugang nur mit Schlüssel, in URL oder Kopfzeile', async () => {
  assert.equal((await mcp('ping')).status, 200)
  assert.equal((await mcp('ping', {}, '/mcp', { authorization: `Bearer ${GEHEIM}` })).status, 200)
  assert.equal((await mcp('ping', {}, '/mcp/falsch')).status, 404)
  assert.equal((await mcp('ping', {}, '/mcp')).status, 404)
  await starte({ MCP_SCHLUESSEL: '' })
  assert.equal((await mcp('ping', {}, '/mcp')).status, 404)
})

test('MCP: Handschlag und Werkzeugliste', async () => {
  const i = await (await mcp('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {} })).json()
  assert.equal(i.result.protocolVersion, '2025-06-18')
  const n = await post(`/mcp/${GEHEIM}`, JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }))
  assert.equal(n.status, 202)
  const l = await (await mcp('tools/list')).json()
  assert.deepEqual(l.result.tools.map(t => t.name), ['alexa_melden', 'alexa_antworten_holen', 'alexa_bote'])
  assert.equal((await mf.dispatchFetch(`http://x/mcp/${GEHEIM}`)).status, 405)
  assert.equal((await melde('', 'fertig', 'x')).fehler, true)
  assert.equal((await melde('A', 'quatsch', 'x')).fehler, true)
})

test('Frage stellen, per Sprache frei antworten, bestätigen, im Chat abholen', async () => {
  await starte({ BOTE_URL: 'https://api.anthropic.com/v1/claude_code/routines/trig_x/fire', BOTE_TOKEN: 'bt' })
  await melde('Kiezkaffee', 'braucht_dich', 'Soll ich die drei Änderungen übernehmen?', { session_id: 'session_1' })
  const g = gespraech()
  let r = await g.oeffne()
  assert.match(r.text, /Kiezkaffee fragt: Soll ich die drei Änderungen übernehmen\? Was soll ich antworten\?/)
  assert.ok(r.frei)
  r = await g.sag('AntwortIntent', { text: 'nur die erste und dann testen' })
  assert.match(r.text, /An Kiezkaffee schicke ich: nur die erste und dann testen\. Richtig\?/)
  assert.equal((await tool('alexa_antworten_holen', { chat: 'Kiezkaffee' })).text, 'Keine neue Antwort.')
  r = await g.sag('AMAZON.YesIntent')
  assert.match(r.text, /Ist unterwegs/)
  assert.equal(rufe.length, 1)
  assert.equal(rufe[0].kopf.authorization, 'Bearer bt')
  assert.doesNotMatch(rufe[0].text, /testen/)

  const bote = JSON.parse((await tool('alexa_bote')).text)
  assert.deepEqual(bote, { zustellen: [{ chat: 'Kiezkaffee', session_id: 'session_1' }], auftraege: [] })
  const a = JSON.parse((await tool('alexa_antworten_holen', { chat: 'kiezkaffee' })).text)
  assert.equal(a[0].gesagt, 'nur die erste und dann testen')
  assert.equal(a[0].frage, 'Soll ich die drei Änderungen übernehmen?')
  assert.equal((await tool('alexa_antworten_holen', { chat: 'Kiezkaffee' })).text, 'Keine neue Antwort.')
})

test('klares Ja und Nein gehen direkt raus, danach kommt die nächste Frage', async () => {
  await melde('Affenland', 'braucht_dich', 'Soll ich rendern?')
  await melde('Tintenzug', 'braucht_dich', 'Soll ich veröffentlichen?')
  const g = gespraech()
  assert.match((await g.oeffne()).text, /2 Fragen offen\. Affenland fragt/)
  assert.match((await g.sag('AMAZON.YesIntent')).text, /Gespeichert.*Tintenzug fragt/)
  assert.match((await g.sag('AntwortIntent', { text: 'nein' })).text, /Sonst noch etwas/)
  assert.equal(JSON.parse((await tool('alexa_antworten_holen', { chat: 'Affenland' })).text)[0].gesagt, 'Ja')
  assert.equal(JSON.parse((await tool('alexa_antworten_holen', { chat: 'Tintenzug' })).text)[0].gesagt, 'Nein')
  assert.ok((await g.sag('AMAZON.NoIntent')).ende)
})

test('Verhörtes lässt sich verwerfen oder neu sagen', async () => {
  await melde('A-Team', 'braucht_dich', 'Welche Farbe?')
  const g = gespraech()
  await g.oeffne()
  await g.sag('AntwortIntent', { text: 'grau' })
  assert.match((await g.sag('AMAZON.NoIntent')).text, /noch einmal/)
  await g.sag('AntwortIntent', { text: 'grün' })
  assert.match((await g.sag('AntwortIntent', { text: 'dunkelgrün' })).text, /dunkelgrün\. Richtig/)
  await g.sag('AMAZON.YesIntent')
  const a = JSON.parse((await tool('alexa_antworten_holen', { chat: 'A-Team' })).text)
  assert.deepEqual(a.map(x => x.gesagt), ['dunkelgrün'])
})

test('später lässt die Frage offen, auch wenn Alexa es als freien Text hört', async () => {
  await melde('Eins', 'braucht_dich', 'Frage eins?')
  await melde('Zwei', 'braucht_dich', 'Frage zwei?')
  const g = gespraech()
  await g.oeffne()
  assert.match((await g.sag('AntwortIntent', { text: 'später' })).text, /bleibt offen.*Zwei fragt/)
  await g.sag('AMAZON.NextIntent')
  assert.match((await gespraech().oeffne()).text, /2 Fragen offen/)
})

test('eine im Chat erledigte Frage nimmt keine Antwort mehr an', async () => {
  await melde('Eins', 'braucht_dich', 'Löschen?')
  const g = gespraech()
  await g.oeffne()
  await melde('Eins', 'arbeitet', 'Hat sich erledigt')
  assert.match((await g.sag('AMAZON.YesIntent')).text, /inzwischen erledigt/)
  assert.equal((await tool('alexa_antworten_holen', { chat: 'Eins' })).text, 'Keine neue Antwort.')
})

test('direkte Antwort ohne Vorlauf: eindeutig nur bei genau einer offenen Frage', async () => {
  await melde('Eins', 'braucht_dich', 'A?')
  assert.match((await gespraech().sag('AntwortIntent', { text: 'ja' })).text, /An Eins schicke ich: ja/)
  await melde('Zwei', 'braucht_dich', 'B?')
  assert.match((await gespraech().sag('AntwortIntent', { text: 'ja' })).text, /einzeln durch.*Eins fragt/)
  assert.equal((await tool('alexa_antworten_holen', { chat: 'Eins' })).text, 'Keine neue Antwort.')
})

test('Stand, Neuigkeiten und einzelner Chat', async () => {
  assert.match((await gespraech().sag('StandIntent')).text, /kein Chat gemeldet/)
  await melde('FC Grätsche', 'fertig', 'Tag **sechs** ist <fertig> & liegt unter https://x.de/abc 🎉')
  await melde('Kiezkaffee Übernahme', 'arbeitet', 'Baue die Stadt um')
  const g = gespraech()
  assert.match((await g.sag('StandIntent')).text, /Kiezkaffee Übernahme arbeitet, gerade eben: Baue die Stadt um.*FC Grätsche ist fertig/)
  let r = await g.sag('NeuigkeitenIntent')
  assert.match(r.text, /Tag sechs ist &lt;fertig &amp; liegt unter Link/)
  assert.match((await g.sag('NeuigkeitenIntent')).text, /keine neuen Meldungen/)
  assert.match((await g.sag('ChatStandIntent', { chat: 'kiez kaffee' })).text, /Baue die Stadt um/)
  assert.match((await g.sag('ChatStandIntent', { chat: 'bundeskanzler' })).text, /weiß nicht, welchen Chat/)
})

test('Nachricht an einen Chat und neuer Auftrag', async () => {
  await melde('Kiezkaffee', 'arbeitet', 'Baue', { session_id: 'session_9' })
  const g = gespraech()
  const r = await g.sag('NachrichtIntent', { chat: 'kiezkaffee' })
  assert.match(r.text, /Was soll ich Kiezkaffee schreiben/)
  assert.ok(r.frei)
  await g.sag('AntwortIntent', { text: 'mach die Tische größer' })
  await g.sag('AMAZON.YesIntent')
  await g.sag('AuftragIntent', { text: 'schreib mir einen Wochenplan' })
  assert.match((await g.sag('AMAZON.YesIntent')).text, /startet noch nicht/)
  const b = JSON.parse((await tool('alexa_bote')).text)
  assert.deepEqual(b.zustellen, [{ chat: 'Kiezkaffee', session_id: 'session_9' }])
  assert.equal(b.auftraege[0].gesagt, 'schreib mir einen Wochenplan')
  assert.deepEqual(JSON.parse((await tool('alexa_bote')).text).auftraege, [])
  assert.equal(JSON.parse((await tool('alexa_antworten_holen', { chat: 'Kiezkaffee' })).text)[0].art, 'nachricht')
})

test('Echo meldet sich von selbst: Durchsage und gelbes Licht', async () => {
  const alles = { VOICEMONKEY_TOKEN: 'vm', VOICEMONKEY_GERAET: 'echo', ALEXA_CLIENT_ID: 'c', ALEXA_CLIENT_SECRET: 's' }
  await starte(alles)
  assert.match((await melde('Kiezkaffee', 'braucht_dich', 'Übernehmen?')).text, /per Durchsage und gelbes Licht/)
  const monkey = rufe.find(r => r.host === 'api-v3.voicemonkey.io')
  assert.match(JSON.parse(monkey.text).speech, /Kiezkaffee braucht dich: Übernehmen\?/)
  const licht = rufe.find(r => r.pfad.startsWith('/v1/proactiveEvents'))
  assert.equal(licht.host, 'api.eu.amazonalexa.com')
  assert.equal(licht.kopf.authorization, 'Bearer tok')
  assert.match(JSON.parse(licht.text).referenceId, /^[a-z0-9]{32}$/)

  rufe.length = 0
  await melde('Kiezkaffee', 'arbeitet', 'x')
  await melde('Kiezkaffee', 'fertig', 'x', { leise: true })
  assert.equal(rufe.length, 0)

  kaputt.add('api-v3.voicemonkey.io')
  assert.match((await melde('Kiezkaffee', 'fertig', 'x')).text, /per gelbes Licht.*Nicht geklappt: Durchsage \(Voice Monkey 500\)/)

  await starte({ ...alles, RUHE_VON: '0', RUHE_BIS: '24' })
  assert.match((await melde('Kiezkaffee', 'fertig', 'x')).text, /Ruhezeit/)
  assert.ok(!rufe.some(r => r.host === 'api-v3.voicemonkey.io'))
})

test('wiederholen, Hilfe, Unverstandenes behalten den Gesprächsstand', async () => {
  await melde('Eins', 'braucht_dich', 'Blau oder rot?')
  const g = gespraech()
  const erst = await g.oeffne()
  assert.ok((await g.sag('AMAZON.FallbackIntent')).frei)
  assert.match((await g.sag('AMAZON.RepeatIntent')).text, /Eins fragt: Blau oder rot/)
  assert.match((await g.sag('AntwortIntent', { text: 'blau' })).text, /An Eins schicke ich: blau/)
  assert.ok(erst.frei)
  assert.match((await g.sag('AMAZON.HelpIntent')).text, /Wie läuft es/)
  const r = await (await anfrage({ type: 'SessionEndedRequest' })).json()
  assert.deepEqual(r.response, {})
})
