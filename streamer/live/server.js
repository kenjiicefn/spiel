"use strict";
// Streamer oder Obdachlos LIVE. Start: node server.js   (Test ohne TikTok: node server.js --test)
const fs = require("fs");
const path = require("path");
const http = require("http");
const express = require("express");
const { WebSocketServer } = require("ws");
const pkg = require("./package.json");
const { Bank, Speaker } = require("./lib/sayings");
const { Game } = require("./lib/game");
const { History } = require("./lib/history");
const { isGiftAsk, isGiftMoneyClip, recat } = require("./lib/safe");
const store = require("./lib/store");
const { createPanelRouter, localOnly, isLocalRequest } = require("./lib/panel");

const VERSION = pkg.version;
const TEST = process.argv.includes("--test");
const ROOT = __dirname;
const readJson = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const config = readJson("config/config.json");
store.loadSettings(config, ROOT);                                    // vom Panel gespeicherte Werte (data/settings.json)
const goals = store.loadGoals(ROOT);
if (goals.length < 2) { console.error("config/goals.json ist leer oder ungueltig (mindestens 2 Ziele noetig)."); process.exit(1); }
const decisions = readJson("config/decisions.json").decisions;
if (process.env.PORT) config.port = Number(process.env.PORT);

// Clips, die einen bestimmten Spielwert voraussetzen, nur nutzen, wenn der Wert stimmt
const exclude = [];
if (config.values.follow !== 1) exclude.push("max_follow_0", "max_follow_3", "max_follow_n5");
if (config.values.rose !== 100) exclude.push("max_rose_n5");
const history = new History(path.join(ROOT, "data/history.json"));
const bank = Bank.load(path.join(ROOT, "public/audio"), exclude, { history, blockHours: config.repeatBlockHours });
recat(bank.clips);
bank.reject = clip => (config.safeMode !== false && isGiftAsk(clip)) || (config.giftsGiveMoney === false && isGiftMoneyClip(clip));          // TikTok-sicherer Modus (Panel: an/aus)
const speaker = new Speaker(bank, { gapMs: config.speech.gapMs });
const game = new Game({ config, goals, decisions, speaker, history });

const STATE_FILE = path.join(ROOT, "data/state.json");
if (!process.argv.includes("--fresh")) { try { game.load(JSON.parse(fs.readFileSync(STATE_FILE, "utf8"))); } catch (e) { /* erste Runde */ } }
const save = () => { history.flush(); try { fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(game.dump())); } catch (e) {} };

const status = { state: TEST ? "test" : "offline", message: TEST ? "Testmodus: Simulator laeuft, keine TikTok-Verbindung" : "Starte ...", since: null, lastEventAt: null, counts: {} };
const app = express();
app.use(express.static(path.join(ROOT, "public"), { etag: false, maxAge: 0 }));
app.get("/api/status", (req, res) => { const local = isLocalRequest(req); res.json({ version: VERSION, status, phase: game.phase, round: game.round, konto: game.konto, risk: game.risk, votes: game.counts(), stats: game.stats, lastChats: local ? (game.lastChats || []) : undefined, pending: Object.keys(game.pending).length, clips: bank.clips.length, uptimeSec: Math.round(process.uptime()) }); });

// Testlinks: /api/test?type=A&u=Name  (B, gift, follow, share, like, join, chat, decision, rent, gameover, reset, konto, risk)
app.use("/api/panel", createPanelRouter({ game, bank, cfg: config, log: console.log, persist: { goals: () => store.saveGoals(game.goals, ROOT), settings: () => store.saveSettings(config, ROOT) }, after: () => broadcast() }));
app.get("/api/test", localOnly, (req, res) => {
  const q = req.query, u = String(q.u || "Tester"), id = "test_" + u, type = String(q.type || "").toLowerCase();
  switch (type) {
    case "a": game.chat(id, "A"); break;
    case "b": game.chat(id, "B"); break;
    case "chat": game.chat(id, String(q.text || "hallo")); break;
    case "gift": game.gift(id, u, String(q.gift || "Rose"), Number(q.diamonds || 1), Number(q.repeat || 1)); break;
    case "follow": game.follow(id, u); break;
    case "share": game.share(id, u); break;
    case "like": game.like(Number(q.count || 100)); break;
    case "join": game.join(); break;
    case "decision": game.phase === "pause" || game.phase === "result" ? game.startDecision() : null; break;
    case "rent": game.rent.nextAt = Date.now(); break;
    case "gameover": game.gameOver(); break;
    case "reset": game.newRound(); break;
    case "konto": game.setKonto(Number(q.v || 0)); break;
    case "event": game.startEvent(); break;
    case "rush": game.startRush(); break;
    case "alarm": game.startAlarm(); break;
    case "wheel": game.maybeWheel(u, true); break;
    case "risk": game.addRisk(Number(q.v || 0) - game.risk); break;
    default: return res.status(400).json({ error: "type unbekannt", erlaubt: "A,B,chat,gift,follow,share,like,join,decision,rent,gameover,reset,konto,risk,event,rush,alarm,wheel" });
  }
  broadcast(); res.json({ ok: true, type, votes: game.counts(), konto: game.konto, risk: game.risk });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
function payload(debug) { return JSON.stringify({ version: VERSION, status: { state: status.state, message: status.message }, state: game.snapshot(debug) }); }
function broadcast() { for (const c of wss.clients) if (c.readyState === 1) c.send(payload(c.debug)); }
wss.on("connection", (ws, req) => { ws.debug = /debug/.test(req.url || "") && isLocalRequest(req); ws.send(payload(ws.debug)); });

setInterval(() => { try { game.tick(); } catch (e) { console.error("tick-Fehler:", e); } broadcast(); }, 1000);
setInterval(save, 10000);
process.on("SIGINT", () => { save(); process.exit(0); });
process.on("uncaughtException", e => console.error("Unerwarteter Fehler:", e));

server.on("error", e => {
  if (e.code === "EADDRINUSE") console.error(`\nPort ${config.port} ist belegt. Ein altes Programm laeuft noch. START-LIVE.bat beendet alte Laeufe automatisch.`);
  else console.error(e); process.exit(1);
});
server.listen(config.port, () => {
  console.log(`\n=== Streamer oder Obdachlos LIVE v${VERSION} ===`);
  console.log(`Overlay:  http://localhost:${config.port}/overlay.html   (Debug: ?debug)`);
  console.log(`Steuerung: http://localhost:${config.port}/panel.html   (nur auf diesem Rechner)`);
  console.log(`Status:   http://localhost:${config.port}/api/status`);
  console.log(`Clips:    ${bank.clips.length}, Entscheidungen: ${decisions.length}, Ziele: ${goals.length}`);
  if (TEST) { require("./lib/simulator").start(game, { speed: process.argv.includes("--fast") ? 4 : 1 }); console.log("TESTMODUS: Simulator laeuft (zufaellige Zuschauer)."); }
  else require("./lib/tiktok").start({ username: config.tiktokUsername, game, status });
});
