"use strict";
// Verbindung zu TikTok LIVE (inoffizielle Bibliothek tiktok-live-connector, liest den Chat per Benutzername, ohne Login).
// Die Bibliothek kann ausfallen oder sich aendern: Wiederverbindung nach 15-20 s und klare Fehlermeldungen.
const E = require("./events");

function start(opts) {
  const { username, game, status, log = console.log, dedupe = new E.Dedupe() } = opts;
  let lib;
  try { lib = require("tiktok-live-connector"); } catch (e) { status.state = "error"; status.message = "Paket tiktok-live-connector fehlt: npm install ausfuehren"; return { stop() {} }; }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;
  let conn = null, stopped = false, timer = null;
  status.counts = { chat: 0, gift: 0, follow: 0, share: 0, like: 0, member: 0, room: 0 };

  const seen = key => dedupe.seen(key);
  const touch = k => { status.counts[k]++; status.lastEventAt = Date.now(); };

  function wire(c) {
    const on = (ev, fn) => { try { c.on(ev, (...a) => { try { fn(...a); } catch (e) { log("Fehler im Ereignis", String(ev), e.message); } }); } catch (e) { log("Ereignis nicht verfuegbar:", String(ev)); } };
    let chatEventSeen = false;
    const onChat = (d, fromRaw) => {
      const n = E.chat(d); if (!n.text) return;
      // Doppelte nur mit echter Nachrichten-ID filtern; ohne ID gar nicht (zwei Zuschauer koennen beide "A" schreiben)
      if (n.msgId && seen("msg|" + n.msgId)) return;
      touch("chat"); if (game.noteChat) game.noteChat(n.name, n.text);
      game.chat(n.userId, n.text, n.name);
    };
    on(WebcastEvent.CHAT, d => { chatEventSeen = true; onChat(d); });
    // zusaetzlich ueber die rohen, dekodierten Daten, aber nur solange das normale Chat-Ereignis nie ankommt (sonst wuerde alles doppelt zaehlen)
    on(ControlEvent.DECODED_DATA, (type, ev) => { if (!chatEventSeen && (type === "WebcastChatMessage" || type === "webcastChatMessage")) onChat(ev, true); });
    on(WebcastEvent.GIFT, d => {
      const n = E.gift(d); if (!n.final) return; touch("gift");
      game.gift(n.userId, n.name, n.gift, n.diamonds, n.repeat);
    });
    on(WebcastEvent.FOLLOW, d => { const n = E.social(d); if (seen("follow|" + n.userId)) return; touch("follow"); game.follow(n.userId, n.name); });
    on(WebcastEvent.SHARE, d => { const n = E.social(d); if (seen("share|" + n.userId)) return; touch("share"); game.share(n.userId, n.name); });
    on(WebcastEvent.LIKE, d => { const n = E.like(d); touch("like"); game.like(n.count, n.total); });
    on(WebcastEvent.MEMBER, d => { touch("member"); game.join(); });
    on(WebcastEvent.ROOM_USER, d => { touch("room"); const v = E.viewers(d); if (v) game.setViewers(v); });
    on(WebcastEvent.STREAM_END, () => { status.message = "Der Live wurde beendet."; });
    on(ControlEvent.DISCONNECTED, () => { if (!stopped) { status.state = "offline"; status.message = "Verbindung getrennt. Neuer Versuch gleich ..."; schedule(); } });
    on(ControlEvent.ERROR, e => { status.lastError = String((e && (e.message || e.info)) || e).slice(0, 200); });
  }

  async function connect() {
    if (stopped) return;
    status.state = "connecting"; status.message = `Verbinde mit @${username} ...`;
    try {
      const options = { processInitialData: false, enableExtendedGiftInfo: false };
      if (process.env.TIKTOK_SIGN_API_KEY) options.signApiKey = process.env.TIKTOK_SIGN_API_KEY;
      conn = new TikTokLiveConnection(username, options);
      wire(conn);
      const st = await conn.connect();
      status.state = "connected"; status.since = Date.now(); status.roomId = st && st.roomId; status.message = `Verbunden mit @${username}`;
      log(status.message);
    } catch (e) {
      const name = (e && e.constructor && e.constructor.name) || "Fehler", msg = String((e && e.message) || e);
      status.state = "error";
      status.message = /offline|not live|UserOffline|Room ?ID/i.test(name + msg) ? "Ist der Live gestartet? @" + username + " ist gerade nicht live oder der Name stimmt nicht (config/config.json)." : `${name}: ${msg}`.slice(0, 220);
      log(status.message); schedule();
    }
  }
  function schedule() {
    if (stopped || timer) return;
    const wait = 15000 + Math.floor(Math.random() * 5000);
    timer = setTimeout(async () => { timer = null; try { if (conn && conn.disconnect) conn.disconnect(); } catch (e) {} await connect(); }, wait);
  }
  connect();
  return { stop() { stopped = true; clearTimeout(timer); try { conn && conn.disconnect && conn.disconnect(); } catch (e) {} } };
}

module.exports = { start };
