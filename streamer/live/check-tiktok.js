"use strict";
// 60 Sekunden Diagnose: verbindet sich mit dem Live und zaehlt, was ankommt.
const fs = require("fs"), path = require("path");
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config/config.json"), "utf8"));
const { TikTokLiveConnection, WebcastEvent } = require("tiktok-live-connector");
const user = process.argv[2] || cfg.tiktokUsername;
const opt = process.env.TIKTOK_SIGN_API_KEY ? { signApiKey: process.env.TIKTOK_SIGN_API_KEY } : {};
const c = new TikTokLiveConnection(user, opt);
const n = {}; const ex = {};
const bump = (k, d) => { n[k] = (n[k] || 0) + 1; if (!ex[k]) ex[k] = d; };
for (const k of ["CHAT", "GIFT", "FOLLOW", "SHARE", "LIKE", "MEMBER", "ROOM_USER", "STREAM_END"]) c.on(WebcastEvent[k], d => bump(k.toLowerCase(), d));
console.log("Verbinde mit @" + user + " ...");
c.connect().then(s => {
  console.log("VERBUNDEN. Raum-ID:", s.roomId, "- 60 Sekunden lang mitlesen. Schreibe jetzt im Chat 'A' und gib ein Like/Follow.");
  setTimeout(() => {
    console.log("\nErgebnis nach 60 s:", JSON.stringify(n));
    for (const k of Object.keys(ex)) console.log("\nBeispiel", k + ":", JSON.stringify(ex[k]).slice(0, 600));
    if (!n.chat) console.log("\nKEINE Chat-Nachrichten empfangen. Hast du etwas geschrieben? Sonst Foto vom Fenster schicken.");
    c.disconnect(); process.exit(0);
  }, 60000);
}).catch(e => {
  console.log("\nFEHLER:", e && e.message || e);
  console.log("Ist der Live gestartet? Stimmt der Name in config/config.json? Bei Sign-Fehlern ggf. TIKTOK_SIGN_API_KEY setzen (siehe README).");
  process.exit(1);
});
