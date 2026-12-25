// Wege, auf denen sich der Echo bzw. der Chat von selbst rührt.
import { sprechbar, satz } from './text.js'

const FRIST = 5000
const zeitlimit = () => AbortSignal.timeout(FRIST)

export function istRuhe(env, jetzt = new Date()) {
  const von = Number(env.RUHE_VON), bis = Number(env.RUHE_BIS)
  if (!Number.isFinite(von) || !Number.isFinite(bis) || von === bis) return false
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: env.ZEITZONE || 'Europe/Berlin' }).format(jetzt))
  return von < bis ? h >= von && h < bis : h >= von || h < bis
}

/** Laut sprechen über Voice Monkey (freiwillig). */
async function durchsage(env, text) {
  const r = await fetch('https://api-v3.voicemonkey.io/announce', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.VOICEMONKEY_TOKEN}` },
    body: JSON.stringify({ token: env.VOICEMONKEY_TOKEN, device: env.VOICEMONKEY_GERAET, speech: text }),
    signal: zeitlimit()
  })
  if (!r.ok) throw new Error(`Voice Monkey ${r.status}`)
}

/** Gelbes Licht und Ton über Amazons Benachrichtigungen. Amazon gibt den Satz vor, frei ist nur der Absender. */
async function gelbesLicht(env, chat) {
  const t = await fetch('https://api.amazon.com/auth/O2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env.ALEXA_CLIENT_ID,
      client_secret: env.ALEXA_CLIENT_SECRET,
      scope: 'alexa::proactive_events'
    }),
    signal: zeitlimit()
  })
  if (!t.ok) throw new Error(`Amazon-Anmeldung ${t.status}`)
  const { access_token } = await t.json()
  const r = await fetch('https://api.eu.amazonalexa.com/v1/proactiveEvents/stages/development', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${access_token}` },
    body: JSON.stringify({
      timestamp: new Date().toISOString(),
      referenceId: crypto.randomUUID().replaceAll('-', ''),
      expiryTime: new Date(Date.now() + 23 * 3_600_000).toISOString(),
      event: {
        name: 'AMAZON.MessageAlert.Activated',
        payload: {
          state: { status: 'UNREAD', freshness: 'NEW' },
          messageGroup: { creator: { name: sprechbar(chat, 60) }, count: 1 }
        }
      },
      localizedAttributes: [],
      // Entwicklungsstufe: "alle" sind nur die Konten, die diesen privaten Skill aktiviert haben.
      relevantAudience: { type: 'Multicast', payload: {} }
    }),
    signal: zeitlimit()
  })
  if (!r.ok) throw new Error(`Benachrichtigung ${r.status}`)
}

/** Meldet sich beim Nutzer. Gibt zurück, was wirklich geklappt hat. */
export async function meldeDich(env, { chat, text, frage }) {
  const wege = []
  const stimme = env.VOICEMONKEY_TOKEN && env.VOICEMONKEY_GERAET
  const ruhe = !!stimme && istRuhe(env)
  if (stimme && !ruhe) {
    const ende = frage ? ' Zum Antworten sag: Alexa, öffne Claude Zentrale.' : ''
    const wort = frage ? 'braucht dich' : 'meldet'
    wege.push(['Durchsage', durchsage(env, `${sprechbar(chat, 60)} ${wort}: ${satz(sprechbar(text, 300))}${ende}`)])
  }
  if (env.ALEXA_CLIENT_ID && env.ALEXA_CLIENT_SECRET) wege.push(['gelbes Licht', gelbesLicht(env, chat)])
  const ergebnis = await Promise.allSettled(wege.map(w => w[1]))
  const geklappt = [], fehler = []
  ergebnis.forEach((e, i) => {
    if (e.status === 'fulfilled') geklappt.push(wege[i][0])
    else {
      console.warn(`${wege[i][0]}: ${e.reason?.message}`)
      fehler.push(`${wege[i][0]} (${e.reason?.message})`)
    }
  })
  return { geklappt, fehler, ruhe }
}

/** Weckt den Boten: eine geplante Aufgabe in Claude, die Antworten an den richtigen Chat weitergibt. */
export async function weckeBoten(env) {
  if (!env.BOTE_URL || !env.BOTE_TOKEN) return false
  try {
    const r = await fetch(env.BOTE_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.BOTE_TOKEN}`, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ text: 'In der Claude Zentrale liegt eine neue gesprochene Antwort bereit.' }),
      signal: AbortSignal.timeout(4000) // Alexa wartet insgesamt nur etwa 8 Sekunden
    })
    if (!r.ok) console.warn(`Bote: ${r.status}`)
    return r.ok
  } catch (e) {
    console.warn(`Bote: ${e.message}`)
    return false
  }
}
