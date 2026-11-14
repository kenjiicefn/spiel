// TikTok-Anbindung (tiktok-live-connector 2.5.0, inoffiziell).
// Feldnamen geprüft in node_modules/tiktok-live-proto/dist/node/v3.d.ts:
//   Chat:   content (alt: comment), user.id (alt: userId), user.nickname, user.displayId (alt: uniqueId)
// ACHTUNG: enableExtendedGiftInfo bleibt AUS. Die Geschenkliste wird über einen Bezahl-Endpunkt von Euler Stream signiert
//   (Fehler "requires a Business plan"). Das Programm braucht den Wert der Geschenke nicht.
//   Gift:   gift.name / gift.diamondCount (alt: giftDetails.giftName/diamondCount, extendedGiftInfo),
//           gift.type === 1 → Serie; zählen erst bei repeatEnd, Anzahl = repeatCount
//   Like:   count (alt: likeCount), total (alt: totalLikeCount)
//   Zuschauer: WebcastRoomUserSeqMessage.totalUser / viewerCount
// Wir lesen immer BEIDE Schreibweisen.
import { EventEmitter } from 'node:events';

export function normUser(u) {
  if (!u) return null;
  // Erste BRAUCHBARE Kennung nehmen. Wichtig: TikTok liefert manchmal id "" oder "0" –
  // dann muss der Benutzername (displayId) einspringen, sonst geht die Nachricht (und die Stimme) verloren.
  const ok = v => v != null && String(v) !== '' && String(v) !== '0';
  const id = [u.id, u.userId, u.uid, u.idStr, u.secUid, u.displayId, u.uniqueId, u.nickname && 'n:' + u.nickname].find(ok);
  if (!ok(id)) return null;
  const avatar = u.avatarThumb?.urlList?.[0] ?? u.profilePicture?.urls?.[0] ?? u.profilePictureUrl ?? null;
  return { id: String(id), name: u.nickname || u.displayId || u.uniqueId || 'Einwohner', handle: u.displayId || u.uniqueId || '', avatar };
}

export function chatText(d) { return d?.content ?? d?.comment ?? ''; }

export function giftInfo(d) {
  const g = d?.gift || d?.giftDetails || d?.extendedGiftInfo || {};
  const name = g.name ?? g.giftName ?? d?.extendedGiftInfo?.name ?? 'Geschenk';
  const diamonds = Number(g.diamondCount ?? g.diamond_count ?? d?.extendedGiftInfo?.diamond_count ?? 0);
  const type = Number(g.type ?? g.giftType ?? 0);
  const repeat = Math.max(1, Number(d?.repeatCount ?? 1));
  const repeatEnd = d?.repeatEnd === true || Number(d?.repeatEnd) === 1;
  // Serien-Geschenk: erst am Ende der Serie zählen
  const countNow = type !== 1 || repeatEnd;
  return { name, diamonds, repeat, countNow, coins: diamonds * repeat, streak: type === 1 };
}

export function likeInfo(d) {
  return { count: Number(d?.count ?? d?.likeCount ?? 1), total: Number(d?.total ?? d?.totalLikeCount ?? 0) };
}

/** Wartezeit bis zum nächsten Verbindungsversuch: wächst mit jedem Fehlschlag, richtet sich nach "retry-after" des Signatur-Dienstes */
export function retryDelaySec(base, fails, retryAfterMs = 0) {
  const grow = Math.min(300, base * 2 ** Math.max(0, fails - 1));
  return Math.round(Math.max(base, grow, retryAfterMs ? retryAfterMs / 1000 + 2 : 0));
}

/** Fehlermeldung beim Verbinden in verständliches Deutsch + Art (offline | limit | netz | sonst) */
export function explainConnectError(e) {
  const msg = String(e?.message || e || '').replace(/\s+/g, ' ').trim();
  if (/offline|not live|UserOffline|LIVE has ended|isn't online/i.test(msg)) return { kind: 'offline', hint: 'Ist der Live gestartet? TikTok meldet: nicht live.' };
  if (e?.name === 'SignatureRateLimitError' || /rate.?limit|429|too many requests/i.test(msg)) return { kind: 'limit', hint: 'Der kostenlose Signatur-Dienst (Euler Stream) hat sein Limit erreicht. Das Programm wartet automatisch länger. Dauerhaft hilft ein eigener Schlüssel (README, Abschnitt „Signatur-Limit“).' };
  if (/Business plan|requires a .{0,20}plan|Premium Feature|Purchase one/i.test(msg)) return { kind: 'premium', hint: 'Eine Zusatzfunktion der Bibliothek braucht einen Bezahl-Tarif bei Euler Stream. Bitte Foto der Meldung schicken.' };
  if (/ENOTFOUND|ECONN|network|timeout|ETIMEDOUT|EAI_AGAIN/i.test(msg)) return { kind: 'netz', hint: 'Keine Internetverbindung zu TikTok.' };
  return { kind: 'sonst', hint: msg.slice(0, 160) || 'Unbekannter Fehler' };
}

/** Doppelte Chat-Nachrichten filtern (gleicher Nutzer + gleicher Text in X Sek. oder gleiche msgId) */
export class Dedupe {
  constructor(windowSec = 4) { this.win = windowSec * 1000; this.seen = new Map(); }
  isDup(userId, text, msgId, now = Date.now()) {
    if (this.seen.size > 2000) for (const [k, t] of this.seen) if (now - t > this.win * 3) this.seen.delete(k);
    const k = 'u:' + userId + ':' + text;
    const t = this.seen.get(k);
    this.seen.set(k, now);
    if (msgId && String(msgId) !== '0') {
      // Mit Nachrichten-Nummer ist es eindeutig: nur exakt dieselbe Nachricht ist doppelt.
      // (Vorher wurde "a" → "b" → "a" innerhalb von 4 s verschluckt, weil der Text schon einmal da war.)
      const mk = 'm:' + msgId;
      if (this.seen.has(mk)) return true;
      this.seen.set(mk, now);
      return false;
    }
    return t != null && now - t < this.win;
  }
}

/**
 * Emittiert normierte Ereignisse:
 *  chat {user,text} · follow {user} · share {user} · like {user,count,total} · gift {user,name,coins}
 *  join {user} · viewers {count} · status {state,text}
 */
export class TikTokSource extends EventEmitter {
  constructor(username, cfg = {}) {
    super();
    this.username = username;
    this.cfg = { wiederverbindenSek: 18, doppeltFensterSek: 4, signApiKey: '', ...cfg };
    this.fails = 0;
    this.dedupe = new Dedupe(this.cfg.doppeltFensterSek);
    this.state = 'aus';
    this.stateText = '';
    this.conn = null;
    this.stopped = false;
    this.counts = {};
    this.lastRaw = null;
  }

  setState(state, text) { this.state = state; this.stateText = text; this.emit('status', { state, text }); }
  count(type) { this.counts[type] = (this.counts[type] || 0) + 1; }

  async start() {
    this.stopped = false;
    let mod;
    try { mod = await import('tiktok-live-connector'); }
    catch (e) { this.setState('fehler', 'Paket tiktok-live-connector fehlt – START-LIVE.bat einmal laufen lassen (npm install).'); return; }
    const { TikTokLiveConnection, WebcastEvent, ControlEvent } = mod;
    const connect = async () => {
      if (this.stopped) return;
      const old = this.conn; this.conn = null; // alte Verbindung sauber beenden, ihre Ereignisse zählen nicht mehr
      try { Promise.resolve(old?.disconnect?.()).catch(() => { }); } catch { }
      this.setState('verbinde', `Verbinde mit @${this.username} …`);
      const key = String(this.cfg.signApiKey || process.env.SIGN_API_KEY || '').trim();
      const c = new TikTokLiveConnection(this.username, { processInitialData: false, enableExtendedGiftInfo: false, fetchRoomInfoOnConnect: true, ...(key ? { signApiKey: key } : {}) });
      this.conn = c;
      this.wire(c, WebcastEvent || {}, ControlEvent || {});
      try {
        const st = await c.connect();
        this.fails = 0;
        this.setState('verbunden', `Verbunden mit @${this.username} (Raum ${st?.roomId ?? '?'})`);
      } catch (e) {
        this.fails++;
        const { kind, hint } = explainConnectError(e);
        const wait = retryDelaySec(this.cfg.wiederverbindenSek, this.fails, e?.retryAfter);
        this.emit('log', `TikTok-Verbindung fehlgeschlagen (${kind}, Versuch ${this.fails}): ${String(e?.message || e).replace(/\s+/g, ' ').slice(0, 300)}`);
        this.setState('fehler', `${hint}  →  neuer Versuch in ${wait} s`);
        this.retry(connect, wait);
      }
    };
    await connect();
  }

  retry(fn, sec = this.cfg.wiederverbindenSek) {
    if (this.stopped) return;
    clearTimeout(this._t);
    this._t = setTimeout(fn, sec * 1000);
  }

  /** Sofort neu verbinden (Knopf im Panel). Zu oft gedrückt verschärft ein Limit eher. */
  async reconnect() { clearTimeout(this._t); this.stopped = false; this.fails = 0; await this.start(); }

  wire(c, E, C) {
    // Jeder Empfänger ist abgesichert: Ein Fehler bei EINER Nachricht darf nicht den Rest des
    // Nachrichten-Pakets verschlucken (die Bibliothek bricht sonst das ganze Paket ab).
    // Ereignisse einer alten, schon ersetzten Verbindung werden ignoriert (sonst zählt alles doppelt).
    const on = (name, fallback, fn) => c.on(name || fallback, (...a) => {
      if (c !== this.conn) return;
      try { fn(...a); } catch (e) { this.emit('log', `Fehler bei TikTok-Ereignis "${name || fallback}": ${e?.message || e}`); }
    });
    on(E.CHAT, 'chat', d => this.onChat(d, 'chat'));
    on(C.DECODED_DATA, 'decodedData', (method, dec) => {
      // Rohdaten-Strom: Chat zusätzlich abfangen (Duplikate werden gefiltert)
      const type = dec?.type || method;
      if (type === 'WebcastChatMessage') this.onChat(dec.data ?? dec, 'raw');
    });
    on(E.FOLLOW, 'follow', d => { this.count('follow'); const user = normUser(d.user); if (user) this.emit('follow', { user }); });
    on(E.SHARE, 'share', d => { this.count('share'); const user = normUser(d.user); if (user) this.emit('share', { user }); });
    on(E.LIKE, 'like', d => { this.count('like'); const user = normUser(d.user); const l = likeInfo(d); this.emit('like', { user, ...l }); });
    on(E.MEMBER, 'member', d => { this.count('join'); const user = normUser(d.user); if (user) this.emit('join', { user }); });
    on(E.ROOM_USER, 'roomUser', d => { this.count('viewers'); this.emit('viewers', { count: Number(d.totalUser ?? d.viewerCount ?? d.total ?? 0) }); });
    on(E.GIFT, 'gift', d => {
      this.count('gift');
      this.lastRaw = { type: 'gift', d: safeJson(d) };
      const user = normUser(d.user);
      const g = giftInfo(d);
      if (user && g.countNow) this.emit('gift', { user, name: g.name, coins: g.coins });
    });
    on(E.STREAM_END, 'streamEnd', () => { this.setState('fehler', 'Live beendet. Warte auf neuen Live …'); this.retry(() => this.start()); });
    on(C.DISCONNECTED, 'disconnected', () => {
      if (this.stopped) return;
      this.setState('fehler', `Verbindung getrennt → neuer Versuch in ${this.cfg.wiederverbindenSek} s`);
      this.retry(() => this.start());
    });
    on(C.ERROR, 'error', e => { this.emit('log', 'TikTok-Fehler: ' + (e?.info || '') + ' ' + (e?.exception?.message || '')); });
  }

  onChat(d, via) {
    const user = normUser(d?.user);
    const text = chatText(d);
    if (!text) return;
    if (!user) { this.count('chat(ohne Absender)'); return; }
    if (this.dedupe.isDup(user.id, text, d?.common?.msgId ?? d?.msgId ?? d?.event?.msgId)) return;
    this.count(via === 'raw' ? 'chat(roh)' : 'chat');
    this.lastRaw = { type: 'chat', text, user: user.name };
    this.emit('chat', { user, text });
  }

  stop() { this.stopped = true; clearTimeout(this._t); try { this.conn?.disconnect(); } catch { } this.setState('aus', 'gestoppt'); }
}

function safeJson(o) { try { return JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'bigint' ? String(v) : v))); } catch { return null; } }
