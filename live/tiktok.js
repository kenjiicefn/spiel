'use strict';
// Anbindung an den TikTok-Live-Chat (inoffizielles Paket tiktok-live-connector). Wandelt Ereignisse in einfache Aufrufe um.
function connectTikTok(cfg, handlers, log = console.log) {
  let lib;
  try { lib = require('tiktok-live-connector'); } catch (e) { log('tiktok-live-connector fehlt: npm install'); return null; }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;
  const opts = {};
  if (process.env.SIGN_API_KEY) opts.signApiKey = process.env.SIGN_API_KEY;
  const conn = new TikTokLiveConnection(cfg.tiktokUsername, opts);
  const u = d => ({ id: String(d?.user?.userId || d?.user?.uniqueId || d?.userId || d?.uniqueId || 'x'), name: String(d?.user?.nickname || d?.user?.uniqueId || d?.nickname || d?.uniqueId || 'Gast') });
  const likeSeen = {};

  const chatSeen = new Map();
  const onChat = d => {                                   // Doppelte (Event + Rohdaten) filtern
    const usr = u(d), txt = String(d.comment || ''), key = usr.id + '|' + txt, now = Date.now();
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
  conn.on(WebcastEvent.LIKE, d => handlers.like(Number(d.likeCount || 1), Number(d.totalLikeCount || 0)));
  conn.on(WebcastEvent.ROOM_USER, d => handlers.viewers(Number(d.viewerCount || 0)));
  conn.on(WebcastEvent.GIFT, d => {
    const type = d.giftDetails?.giftType;
    if (type === 1 && !d.repeatEnd) return; // Serie laeuft noch, erst am Ende zaehlen
    const diamonds = Number(d.giftDetails?.diamondCount ?? d.diamondCount ?? 1);
    handlers.gift(u(d), String(d.giftDetails?.giftName || d.giftName || 'Geschenk'), diamonds, Number(d.repeatCount || 1));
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
