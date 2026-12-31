'use strict';
// Anbindung an den TikTok-Live-Chat (inoffizielles Paket tiktok-live-connector). Wandelt Ereignisse in einfache Aufrufe um.
function connectTikTok(cfg, handlers, log = console.log) {
  let lib;
  try { lib = require('tiktok-live-connector'); } catch (e) { log('tiktok-live-connector fehlt: npm install'); return null; }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;
  const opts = {};
  if (process.env.SIGN_API_KEY) opts.signApiKey = process.env.SIGN_API_KEY;
  const conn = new TikTokLiveConnection(cfg.tiktokUsername, opts);
  // Feldnamen unterscheiden sich je nach Version (v3: user.id / content / gift.name), deshalb beide Varianten lesen
  // Anzeigenamen lesbar machen: Zierschriften (𝓜𝓪𝔁, ＭＡＸ ...) -> normale Buchstaben, Steuer-/Unsichtbare Zeichen raus, nie leer
  const cleanName = raw => {
    let s = String(raw == null ? '' : raw);
    try { s = s.normalize('NFKC'); } catch (e) { /* ignorieren */ }
    s = s.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2064\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
    if (s.length > 28) s = s.slice(0, 27) + '…';
    return s || 'Gast';
  };
  const u = d => {
    const x = (d && d.user) || {};
    const nm = cleanName(x.nickname || x.displayId || x.uniqueId || d?.nickname || d?.uniqueId);
    const known = x.id || x.userId || x.secUid || x.displayId || x.uniqueId || d?.userId || (x.nickname ? String(x.nickname) : null);
    // Ohne erkennbare Nutzerkennung zaehlt jede Nachricht als eigener Zuschauer (statt alle als "Gast" zusammenzufassen)
    const anon = 'anon:' + (d?.common?.msgId || d?.msgId || (Date.now() + '-' + Math.random().toString(36).slice(2, 8)));
    return { id: String(known || anon), name: nm };
  };
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const likeSeen = {};

  const chatSeen = new Map();
  const onChat = d => {                                   // Doppelte (Event + Rohdaten) filtern
    const usr = u(d), txt = String(d.content ?? d.comment ?? ''), key = usr.id + '|' + txt, now = Date.now();
    if (now - (chatSeen.get(key) || 0) < 3000) return;
    chatSeen.set(key, now);
    if (chatSeen.size > 500) for (const [k, v] of chatSeen) if (now - v > 10000) chatSeen.delete(k);
    handlers.chat(usr, txt);
  };
  conn.on(WebcastEvent.CHAT, onChat);
  conn.on(ControlEvent.DECODED_DATA, (type, ev) => {
    if (handlers.seen) handlers.seen(String(type));
    if (type === 'WebcastChatMessage' && ev) onChat(ev);
  });
  conn.on(WebcastEvent.MEMBER, d => handlers.join(u(d)));
  conn.on(WebcastEvent.FOLLOW, d => handlers.follow(u(d)));
  conn.on(WebcastEvent.SHARE, d => handlers.share(u(d)));
  conn.on(WebcastEvent.LIKE, d => handlers.like(num(d.count ?? d.likeCount) || 1, num(d.total ?? d.totalLikeCount)));
  conn.on(WebcastEvent.ROOM_USER, d => handlers.viewers(num(d.viewerCount ?? d.totalUser ?? d.popularity ?? d.total)));
  conn.on(WebcastEvent.GIFT, d => {
    const g = d.gift || d.giftDetails || {};
    const type = g.type ?? g.giftType;
    const ended = d.repeatEnd === true || num(d.repeatEnd) > 0;
    if (type === 1 && !ended) return; // Serie laeuft noch, erst am Ende zaehlen
    const diamonds = num(g.diamondCount ?? d.diamondCount) || 1;
    handlers.gift(u(d), String(g.name || g.giftName || g.describe || d.giftName || 'Geschenk'), diamonds, num(d.repeatCount || d.comboCount || d.groupCount) || 1);
  });
  conn.on(ControlEvent.CONNECTED, () => log('TikTok: verbunden mit @' + cfg.tiktokUsername));
  conn.on(ControlEvent.DISCONNECTED, () => { log('TikTok: Verbindung getrennt, neuer Versuch in 15 s'); setTimeout(() => start(), 15000); });
  conn.on(ControlEvent.ERROR, e => log('TikTok-Fehler:', e && (e.info || e.message || e)));

  function start() {
    conn.connect().catch(err => { log('TikTok: Verbindung fehlgeschlagen (' + (err && err.message || err) + (err && err.exception ? ' / ' + (err.exception.message || err.exception) : '') + '). Ist der Live gestartet? Neuer Versuch in 20 s'); setTimeout(() => start(), 20000); });
  }
  start();
  return conn;
}
module.exports = { connectTikTok };
