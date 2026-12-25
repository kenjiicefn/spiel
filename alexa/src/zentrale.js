import { DurableObject } from 'cloudflare:workers'
import { alexaAntwort } from './alexa.js'
import { mcpAntwort } from './mcp.js'

const TAG = 86_400_000

/** Das gemeinsame Gedächtnis: Stand der Chats, Meldungen, Fragen und gesprochene Antworten. */
export class Zentrale extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        name TEXT PRIMARY KEY COLLATE NOCASE, sitzung TEXT, stand TEXT NOT NULL, text TEXT NOT NULL, am INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS meldungen (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat TEXT NOT NULL COLLATE NOCASE, art TEXT NOT NULL, text TEXT NOT NULL,
        am INTEGER NOT NULL, erledigt INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS antworten (
        id INTEGER PRIMARY KEY AUTOINCREMENT, art TEXT NOT NULL, chat TEXT COLLATE NOCASE, sitzung TEXT, frage TEXT,
        text TEXT NOT NULL, am INTEGER NOT NULL, abgeholt INTEGER);
    `)
  }

  alexa(paket) { return alexaAntwort(this, this.env, paket) }
  mcp(nachricht) { return mcpAntwort(this, this.env, nachricht) }

  alle(sql, ...werte) { return this.sql.exec(sql, ...werte).toArray() }

  // --- Chats -> Zentrale ---

  setzeStand({ chat, sitzung, stand, text }) {
    const jetzt = Date.now()
    this.ctx.storage.transactionSync(() => {
      this.alle(
        `INSERT INTO chats (name, sitzung, stand, text, am) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET sitzung = coalesce(excluded.sitzung, sitzung), stand = excluded.stand, text = excluded.text, am = excluded.am`,
        chat, sitzung ?? null, stand, text, jetzt)
      // Ein neuer Stand heißt: alte Fragen dieses Chats sind überholt (z.B. im Chat selbst beantwortet).
      this.alle(`UPDATE meldungen SET erledigt = 1 WHERE chat = ? AND art = 'frage' AND erledigt = 0`, chat)
      if (stand === 'braucht_dich') this.alle(`INSERT INTO meldungen (chat, art, text, am) VALUES (?, 'frage', ?, ?)`, chat, text, jetzt)
      if (stand === 'fertig') this.alle(`INSERT INTO meldungen (chat, art, text, am) VALUES (?, 'info', ?, ?)`, chat, text, jetzt)
      this.alle(`DELETE FROM meldungen WHERE erledigt = 1 AND am < ?`, jetzt - 30 * TAG)
      this.alle(`DELETE FROM antworten WHERE abgeholt < ?`, jetzt - 30 * TAG)
    })
  }

  // --- Lesen ---

  chats(maxAlter = 2 * TAG) {
    return this.alle(`SELECT * FROM chats WHERE am > ? ORDER BY am DESC`, Date.now() - maxAlter)
  }
  chatNamen() { return this.alle(`SELECT name FROM chats ORDER BY am DESC LIMIT 100`).map(c => c.name) }
  chat(name) { return this.alle(`SELECT * FROM chats WHERE name = ?`, name)[0] }
  fragen(ohne = []) {
    return this.alle(`SELECT * FROM meldungen WHERE art = 'frage' AND erledigt = 0 ORDER BY id`).filter(f => !ohne.includes(f.id))
  }
  frage(id) { return this.alle(`SELECT * FROM meldungen WHERE id = ? AND art = 'frage' AND erledigt = 0`, id)[0] }
  neuigkeiten(max) {
    const anzahl = this.alle(`SELECT count(*) AS n FROM meldungen WHERE art = 'info' AND erledigt = 0`)[0].n
    return { anzahl, liste: this.alle(`SELECT * FROM meldungen WHERE art = 'info' AND erledigt = 0 ORDER BY id DESC LIMIT ?`, max) }
  }
  gehoert(ids) { for (const id of ids) this.alle(`UPDATE meldungen SET erledigt = 1 WHERE id = ?`, id) }

  // --- Nutzer -> Chats ---

  /** Speichert eine gesprochene Antwort. false, wenn die Frage inzwischen erledigt ist. */
  speichere({ art, chat = null, frageId = null, text }) {
    return this.ctx.storage.transactionSync(() => {
      let frage = null
      if (art === 'antwort') {
        frage = this.frage(frageId)
        if (!frage) return false
        this.gehoert([frageId])
      }
      const c = chat ? this.chat(chat) : null
      this.alle(`INSERT INTO antworten (art, chat, sitzung, frage, text, am) VALUES (?, ?, ?, ?, ?, ?)`,
        art, chat, c?.sitzung ?? null, frage?.text ?? null, text, Date.now())
      return true
    })
  }

  /** Antworten für einen Chat. Beim Abholen werden sie als abgeholt markiert, außer mit nurAnsehen. */
  hole({ chat = null, art = null, nurAnsehen = false }) {
    const zeilen = this.alle(
      `SELECT * FROM antworten WHERE abgeholt IS NULL AND (?1 IS NULL OR chat = ?1) AND (?2 IS NULL OR art = ?2) ORDER BY id`, chat, art)
    if (!nurAnsehen) for (const z of zeilen) this.alle(`UPDATE antworten SET abgeholt = ? WHERE id = ?`, Date.now(), z.id)
    return zeilen
  }
}
