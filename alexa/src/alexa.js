// Das Gespräch mit Alexa. Der Gesprächsstand steckt in den Session-Attributen.
//   phase 'antwort'     -> wartet auf eine Antwort zu Frage frageId
//   phase 'nachricht'   -> wartet auf den Text einer Nachricht an chat
//   phase 'bestaetigen' -> hat ziel und text, wartet auf Ja oder Nein
//   phase 'mehr'        -> wartet auf den nächsten Wunsch
import { sprechbar, satz, ssml, vorWieLange, findeChat } from './text.js'
import { weckeBoten } from './melden.js'

const HILFE =
  'Du kannst fragen: Wie läuft es? Was gibt es Neues? Oder: Wer braucht mich? ' +
  'Mit: Nachricht an, und dem Namen, schreibst du einem Chat. Mit: Neuer Auftrag, gibst du etwas Neues in Arbeit. Was möchtest du?'

const ELICIT = {
  type: 'Dialog.ElicitSlot',
  slotToElicit: 'text',
  updatedIntent: { name: 'AntwortIntent', confirmationStatus: 'NONE', slots: { text: { name: 'text', confirmationStatus: 'NONE' } } }
}

function rede(text, { attribute = {}, nachfrage, freiText = false, ende = false, letzte } = {}) {
  const response = { outputSpeech: { type: 'SSML', ssml: ssml(text) }, shouldEndSession: ende }
  if (!ende) response.reprompt = { outputSpeech: { type: 'SSML', ssml: ssml(nachfrage || 'Was möchtest du?') } }
  if (freiText) response.directives = [ELICIT]
  // Für "wiederhole das"
  return { version: '1.0', sessionAttributes: ende ? {} : { ...attribute, letzte: letzte || { text, nachfrage, freiText } }, response }
}

const tschuess = text => rede(text, { ende: true })
const mehr = (vor, a) => rede(`${vor} Sonst noch etwas?`, { attribute: { phase: 'mehr', spaeter: a.spaeter }, nachfrage: 'Sonst noch etwas?' })

/** Liest die nächste offene Frage vor und wartet auf eine freie Antwort. */
function naechsteFrage(z, a, vor = '', sonst = 'Gerade braucht dich niemand.') {
  const offen = z.fragen(a.spaeter)
  if (!offen.length) return mehr([vor, sonst].filter(Boolean).join(' '), a)
  const f = offen[0]
  const rest = offen.length > 1 ? `Es sind ${offen.length} Fragen offen. ` : ''
  return rede(`${vor} ${rest}${satz(`${sprechbar(f.chat, 80)} fragt: ${sprechbar(f.text)}`)} Was soll ich antworten?`.trim(), {
    attribute: { phase: 'antwort', frageId: f.id, spaeter: a.spaeter },
    nachfrage: 'Was soll ich antworten? Du kannst auch später sagen.',
    freiText: true
  })
}

function neuigkeiten(z, max = 3) {
  const { anzahl, liste } = z.neuigkeiten(max)
  if (!anzahl) return ''
  z.gehoert(liste.map(m => m.id))
  const texte = liste.map(m => satz(`${sprechbar(m.chat, 80)}, ${vorWieLange(m.am)}: ${sprechbar(m.text, 300)}`))
  const uebrig = anzahl - liste.length
  if (uebrig > 0) texte.push(uebrig === 1 ? 'Eine ältere Meldung ist noch ungelesen.' : `${uebrig} ältere Meldungen sind noch ungelesen.`)
  return texte.join(' ')
}

const WORT = { arbeitet: 'arbeitet', fertig: 'ist fertig', braucht_dich: 'braucht dich' }

function ueberblick(z) {
  const chats = z.chats()
  if (!chats.length) return 'In den letzten zwei Tagen hat sich kein Chat gemeldet.'
  const texte = chats.slice(0, 5).map(c => satz(`${sprechbar(c.name, 80)} ${WORT[c.stand]}, ${vorWieLange(c.am)}: ${sprechbar(c.text, 180)}`))
  if (chats.length > 5) texte.push(`Dazu ${chats.length - 5} weitere.`)
  return texte.join(' ')
}

function bestaetige(ziel, text, a) {
  const an = ziel.art === 'auftrag' ? 'Als neuen Auftrag gebe ich weiter' : `An ${sprechbar(ziel.chat, 80)} schicke ich`
  return rede(`${an}: ${satz(sprechbar(text))} Richtig?`, {
    attribute: { phase: 'bestaetigen', ziel, text, spaeter: a.spaeter },
    nachfrage: 'Soll ich das so abschicken? Ja oder nein?'
  })
}

async function schicke(z, env, ziel, text, a) {
  if (!z.speichere({ ...ziel, text })) return naechsteFrage(z, a, 'Diese Frage hat sich inzwischen erledigt, ich habe nichts geschickt.', '')
  const geweckt = await weckeBoten(env)
  const vor = geweckt ? 'Ist unterwegs.'
    : ziel.art === 'auftrag' ? 'Gespeichert, aber der Bote ist nicht erreichbar. Der Auftrag startet noch nicht.'
      : 'Gespeichert. Der Chat holt es ab, sobald er wieder nachsieht.'
  return z.fragen(a.spaeter).length ? naechsteFrage(z, a, vor) : mehr(vor, a)
}

function sucheChat(z, gesprochen, a, dann) {
  const name = findeChat(gesprochen, z.chatNamen())
  if (name) return dann(name)
  const bekannt = z.chatNamen().slice(0, 4).map(n => sprechbar(n, 80))
  return rede(
    `Ich weiß nicht, welchen Chat du mit ${sprechbar(gesprochen || 'dem Namen', 80)} meinst. ` +
    (bekannt.length ? `Ich kenne zum Beispiel ${bekannt.join(', ')}. Sag es bitte noch einmal.` : 'Bisher hat sich noch kein Chat gemeldet.'),
    { attribute: { phase: 'mehr', spaeter: a.spaeter } })
}

/** Freier Text: was er bedeutet, hängt davon ab, worauf wir gerade warten. */
function freierText(z, env, text, a) {
  const knapp = text.toLowerCase().replace(/[.!?]/g, '').trim()
  if (/^(später|überspringen|weiter|nächste frage|keine ahnung)$/.test(knapp)) return ueberspringe(z, a)
  if (/^(nichts|gar nichts|stopp?|abbrechen)$/.test(knapp)) return tschuess('Okay. Offene Fragen bleiben liegen.')
  if (a.phase === 'bestaetigen') {
    if (/^(ja|genau|richtig|passt|jawohl)$/.test(knapp)) return schicke(z, env, a.ziel, a.text, a)
    return bestaetige(a.ziel, text, a) // neu formuliert
  }
  if (a.phase === 'nachricht') return bestaetige({ art: 'nachricht', chat: a.chat }, text, a)
  // "Alexa, sag Claude Zentrale antworte ja": ohne Vorlauf nur eindeutig, wenn genau eine Frage offen ist.
  const offen = z.fragen()
  const f = a.phase === 'antwort' ? z.frage(a.frageId) : offen.length === 1 ? offen[0] : null
  if (!f) {
    if (a.phase === 'antwort') return naechsteFrage(z, a, 'Diese Frage hat sich inzwischen erledigt.', '')
    return naechsteFrage(z, a, offen.length ? 'Ich gehe die Fragen einzeln durch.' : '', 'Es ist keine Frage offen.')
  }
  const ziel = { art: 'antwort', chat: f.chat, frageId: f.id }
  // Ein klares Ja oder Nein auf eine eben vorgelesene Frage braucht keine zweite Rückfrage.
  if (a.phase === 'antwort' && /^(ja|nein)$/.test(knapp)) return schicke(z, env, ziel, knapp === 'ja' ? 'Ja' : 'Nein', a)
  return bestaetige(ziel, text, a)
}

function ueberspringe(z, a) {
  if (a.phase !== 'antwort' && a.ziel?.art !== 'antwort') return mehr('Okay.', a)
  const id = a.frageId ?? a.ziel.frageId
  return naechsteFrage(z, { spaeter: [...(a.spaeter || []), id] }, 'Okay, bleibt offen.', '')
}

function intent(z, env, i, a) {
  const slot = n => (i.slots?.[n]?.value || '').trim()
  switch (i.name) {
    case 'StandIntent': {
      const braucht = z.fragen(a.spaeter).length
      const text = ueberblick(z)
      return braucht ? rede(`${text} Willst du ${braucht === 1 ? 'die offene Frage' : 'die offenen Fragen'} jetzt beantworten?`, {
        attribute: { phase: 'fragen', spaeter: a.spaeter }, nachfrage: 'Willst du jetzt antworten?'
      }) : mehr(text, a)
    }
    case 'NeuigkeitenIntent': {
      const neu = neuigkeiten(z)
      return naechsteFrage(z, a, neu || 'Es gibt keine neuen Meldungen.', '')
    }
    case 'FragenIntent': return naechsteFrage(z, {})
    case 'ChatStandIntent':
      return sucheChat(z, slot('chat'), a, name => {
        const c = z.chat(name)
        return mehr(satz(`${sprechbar(c.name, 80)} ${WORT[c.stand]}, ${vorWieLange(c.am)}: ${sprechbar(c.text)}`), a)
      })
    case 'NachrichtIntent':
      return sucheChat(z, slot('chat'), a, name => rede(`Was soll ich ${sprechbar(name, 80)} schreiben?`, {
        attribute: { phase: 'nachricht', chat: name, spaeter: a.spaeter }, nachfrage: 'Was soll ich schreiben?', freiText: true
      }))
    case 'AuftragIntent':
      return slot('text') ? bestaetige({ art: 'auftrag' }, slot('text'), a) : mehr('Sag: Neuer Auftrag, und dann direkt, was zu tun ist.', a)
    case 'AntwortIntent':
      return slot('text') ? freierText(z, env, slot('text'), a) : naechsteFrage(z, a)
    case 'AMAZON.YesIntent':
      if (a.phase === 'bestaetigen') return schicke(z, env, a.ziel, a.text, a)
      if (a.phase === 'antwort' || a.phase === 'nachricht') return freierText(z, env, 'ja', a)
      if (a.phase === 'fragen') return naechsteFrage(z, a)
      return rede(HILFE, { attribute: { phase: 'mehr', spaeter: a.spaeter } })
    case 'AMAZON.NoIntent':
      if (a.phase === 'bestaetigen') {
        if (a.ziel.art === 'auftrag') return mehr('Okay, verworfen. Sag noch einmal: Neuer Auftrag, und was zu tun ist.', a)
        const zurueck = a.ziel.art === 'antwort' ? { phase: 'antwort', frageId: a.ziel.frageId } : { phase: 'nachricht', chat: a.ziel.chat }
        return rede('Okay, dann sag es noch einmal.', { attribute: { ...zurueck, spaeter: a.spaeter }, nachfrage: 'Was soll ich schicken?', freiText: true })
      }
      if (a.phase === 'antwort' || a.phase === 'nachricht') return freierText(z, env, 'nein', a)
      return tschuess('Alles klar.')
    case 'AMAZON.NextIntent': return ueberspringe(z, a)
    case 'AMAZON.RepeatIntent': {
      const l = a.letzte
      return l ? rede(l.text, { attribute: a, nachfrage: l.nachfrage, freiText: l.freiText }) : rede(HILFE)
    }
    case 'AMAZON.HelpIntent': return rede(HILFE, { attribute: { phase: 'mehr', spaeter: a.spaeter } })
    case 'AMAZON.StopIntent':
    case 'AMAZON.CancelIntent':
    case 'AMAZON.NavigateHomeIntent': return tschuess('Bis später.')
    default: {
      // Nicht verstanden: Gesprächsstand behalten und nachfragen.
      const wartet = a.phase === 'antwort' || a.phase === 'nachricht'
      const nachfrage = wartet ? 'Was soll ich schicken?' : a.phase === 'bestaetigen' ? 'Soll ich es abschicken, ja oder nein?' : 'Was möchtest du?'
      return rede(`Das habe ich nicht verstanden. ${nachfrage}`, { attribute: a, nachfrage, freiText: wartet, letzte: a.letzte })
    }
  }
}

export async function alexaAntwort(z, env, paket) {
  const r = paket.request
  const a = paket.session?.attributes || {}
  try {
    if (r.type === 'LaunchRequest') {
      const neu = neuigkeiten(z)
      if (neu || z.fragen().length) return naechsteFrage(z, {}, `Hallo. ${neu}`.trim(), '')
      return mehr(`Hallo. Nichts Neues. ${ueberblick(z)}`, {})
    }
    if (r.type === 'IntentRequest') return await intent(z, env, r.intent, a)
  } catch (e) {
    console.error('Alexa-Gespräch:', e.stack)
    return tschuess('Da ist bei mir etwas schiefgegangen. Versuch es bitte gleich noch einmal.')
  }
  return { version: '1.0', response: {} } // SessionEndedRequest, Skill-Ereignisse
}
