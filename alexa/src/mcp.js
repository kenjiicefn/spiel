// Der Claude-Connector: MCP über HTTP, zustandslos, drei Werkzeuge.
import { meldeDich } from './melden.js'

const STAENDE = ['arbeitet', 'fertig', 'braucht_dich']
const text = (beschreibung, maxLength) => ({ type: 'string', minLength: 1, maxLength, description: beschreibung })

const CHAT = text('Kurzer, gut aussprechbarer Name dieses Chats, immer gleich, z.B. "Kiezkaffee". Alexa liest ihn vor.', 80)

const WERKZEUGE = [
  {
    name: 'alexa_melden',
    title: 'Stand an Alexa melden',
    description:
      'Meldet dem Nutzer über seinen Echo, wie es in diesem Chat steht. "arbeitet": nur merken, wird auf Nachfrage vorgelesen. ' +
      '"fertig": ein Schritt ist abgeschlossen. "braucht_dich": du brauchst eine Entscheidung; schreib in "text" die konkrete Frage, ' +
      'die Alexa vorliest und auf die er sprechen kann. Jeder neue Stand ersetzt eine noch offene Frage dieses Chats. Text auf Deutsch, 1 bis 2 kurze Sätze, wie gesprochen: keine Links, Dateipfade oder Codes, ' +
      'keine Geheimnisse, denn jeder im Raum hört mit.',
    inputSchema: {
      type: 'object',
      properties: {
        chat: CHAT,
        stand: { type: 'string', enum: STAENDE },
        text: text('Was Alexa vorliest: Stand oder Frage.', 600),
        session_id: text('Id dieser Claude-Code-Sitzung (session_...), falls bekannt. Damit findet eine Antwort zurück.', 100),
        leise: { type: 'boolean', description: 'true: nicht von selbst melden, nur auf Nachfrage vorlesen.' }
      },
      required: ['chat', 'stand', 'text'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  },
  {
    name: 'alexa_antworten_holen',
    title: 'Gesprochene Antworten holen',
    description:
      'Holt, was der Nutzer diesem Chat über Alexa gesagt hat: Antworten auf Fragen und Nachrichten. Jede Antwort kommt nur einmal. ' +
      'Der Text ist Spracherkennung und kann Hörfehler enthalten; ist er unklar, frag nach.',
    inputSchema: {
      type: 'object',
      properties: { chat: CHAT },
      required: ['chat'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  },
  {
    name: 'alexa_bote',
    title: 'Für den Boten: Zustellliste und Aufträge',
    description:
      'Nur für die geplante Aufgabe "Alexa-Bote". Gibt zurück, welche Chats wartende Antworten haben (ohne sie abzuholen), ' +
      'und übergibt neue Aufträge, die zu keinem Chat gehören. Aufträge kommen nur einmal.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  }
]

const zeit = ms => new Date(ms).toISOString()

function pflicht(a, feld, max) {
  const w = typeof a?.[feld] === 'string' ? a[feld].trim() : ''
  if (!w) throw new Error(`"${feld}" fehlt.`)
  if (w.length > max) throw new Error(`"${feld}" ist zu lang (höchstens ${max} Zeichen).`)
  return w
}

async function rufe(z, env, name, a) {
  if (name === 'alexa_melden') {
    const chat = pflicht(a, 'chat', 80)
    const t = pflicht(a, 'text', 600)
    if (!STAENDE.includes(a.stand)) throw new Error(`"stand" muss eines davon sein: ${STAENDE.join(', ')}.`)
    const sitzung = a.session_id ? pflicht(a, 'session_id', 100) : null
    z.setzeStand({ chat, sitzung, stand: a.stand, text: t })
    const frage = a.stand === 'braucht_dich'
    const saetze = ['Gespeichert.']
    if (a.stand !== 'arbeitet' && !a.leise) {
      const { geklappt, fehler, ruhe } = await meldeDich(env, { chat, text: t, frage })
      if (geklappt.length) saetze.push(`Gemeldet per ${geklappt.join(' und ')}.`)
      if (fehler.length) saetze.push(`Nicht geklappt: ${fehler.join(', ')}.`)
      if (ruhe) saetze.push('Es ist Ruhezeit, deshalb keine laute Durchsage.')
      if (!geklappt.length) saetze.push('Der Nutzer hört es erst, wenn er Alexa fragt.')
    }
    if (frage) {
      saetze.push(env.BOTE_URL && env.BOTE_TOKEN && sitzung
        ? 'Sobald er antwortet, weckt der Bote diesen Chat. Hol die Antwort dann mit alexa_antworten_holen.'
        : 'Diesen Chat weckt niemand automatisch: Sieh mit alexa_antworten_holen nach, wenn du weitermachst, oder plane dafür eine Erinnerung ein.')
    }
    return saetze.join(' ')
  }

  if (name === 'alexa_antworten_holen') {
    const liste = z.hole({ chat: pflicht(a, 'chat', 80) })
    if (!liste.length) return 'Keine neue Antwort.'
    return JSON.stringify(liste.map(r => ({ art: r.art, frage: r.frage ?? undefined, gesagt: r.text, am: zeit(r.am) })), null, 2)
  }

  if (name === 'alexa_bote') {
    const ziele = new Map()
    for (const r of z.hole({ nurAnsehen: true })) {
      if (r.art === 'auftrag') continue
      ziele.set(r.chat.toLowerCase(), { chat: r.chat, session_id: r.sitzung ?? z.chat(r.chat)?.sitzung ?? null })
    }
    const auftraege = z.hole({ art: 'auftrag' }).map(r => ({ gesagt: r.text, am: zeit(r.am) }))
    return JSON.stringify({ zustellen: [...ziele.values()], auftraege }, null, 2)
  }

  throw new Error(`Unbekanntes Werkzeug: ${name}`)
}

export async function mcpAntwort(z, env, n) {
  const ok = result => ({ jsonrpc: '2.0', id: n.id, result })
  const fehler = (code, message) => ({ jsonrpc: '2.0', id: n?.id ?? null, error: { code, message } })
  if (!n || Array.isArray(n) || n.jsonrpc !== '2.0' || typeof n.method !== 'string') return fehler(-32600, 'ungültige Anfrage')
  if (n.id === undefined) return null // Benachrichtigung, z.B. notifications/initialized

  switch (n.method) {
    case 'initialize': {
      const bekannt = ['2025-11-25', '2025-06-18', '2025-03-26']
      const v = n.params?.protocolVersion
      return ok({
        protocolVersion: bekannt.includes(v) ? v : '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'claude-alexa', title: 'Alexa', version: '1.0.0' },
        instructions: 'Verbindet diesen Chat mit dem Echo des Nutzers: Stand melden, Fragen stellen, gesprochene Antworten holen.'
      })
    }
    case 'ping': return ok({})
    case 'tools/list': return ok({ tools: WERKZEUGE })
    case 'tools/call':
      try {
        return ok({ content: [{ type: 'text', text: await rufe(z, env, n.params?.name, n.params?.arguments ?? {}) }] })
      } catch (e) {
        return ok({ isError: true, content: [{ type: 'text', text: e.message }] })
      }
    default: return fehler(-32601, `unbekannte Methode: ${n.method}`)
  }
}
