// Heinzistan LIVE – Server
// Start:  node server.js          (echter TikTok-Live, Benutzer aus config.json)
//         node server.js --sim    (Simulator mit erfundenen Zuschauern)
//         node server.js --quiet  (kein Simulator, keine TikTok-Verbindung – nur /api/test)
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Game } from './lib/game.js';
import { Show } from './lib/show.js';
import { SpeechPlanner } from './lib/speech.js';
import { TikTokSource } from './lib/tiktok.js';
import { Simulator } from './lib/sim.js';
import { cleanText } from './lib/votes.js';
import { loadState, saveState } from './lib/store.js';
import { defaultSettings, sanitizeSettings, riskOf } from './lib/settings.js';
import { exec } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const VERSION = readJson('package.json').version;
const cfg = readJson('config.json');
const decisions = readJson('data/decisions.json');
const STATE_FILE = path.join(ROOT, 'data', 'village.json');
const SETTINGS_FILE = path.join(ROOT, 'data', 'settings.json');

const args = process.argv.slice(2);
const MODE = args.includes('--sim') ? 'simulator' : args.includes('--quiet') ? 'test' : 'live';
const userArg = args.find(a => a.startsWith('--user='));
const TIKTOK_USER = (userArg ? userArg.slice(7) : cfg.tiktokUser).replace(/^@/, '');
const PORT = Number(process.env.PORT || cfg.port || 3000);
// Nur dieser PC darf das Overlay und die Test-/Admin-Adressen aufrufen (nicht das ganze WLAN)
const HOST = process.env.HOST || cfg.host || '127.0.0.1';

// ---------- Sätze ----------
function loadLines() {
  const f = path.join(ROOT, 'public', 'voices', 'lines.json');
  const list = JSON.parse(fs.readFileSync(f, 'utf8')).filter(l => !l.off); // "off" = wegen TikTok-Regeln abgeschaltet
  for (const l of list) l.hasAudio = !!(l.file && fs.existsSync(path.join(ROOT, 'public', 'voices', l.file)));
  // Sobald es Aufnahmen gibt: Sätze ohne MP3 weglassen, damit die Ausweich-Kategorie (mit Ton) einspringt
  const withAudio = list.filter(l => l.hasAudio);
  return withAudio.length ? withAudio : list;
}
let lines = loadLines();

// ---------- Spiel ----------
const saved = MODE === 'test' && args.includes('--fresh') ? null : loadState(STATE_FILE);
const game = new Game(cfg, saved);
const show = new Show(game, decisions, cfg);
const speech = new SpeechPlanner(lines, cfg.sprache);

// ---------- Einstellungen aus dem Control Panel ----------
const SETTINGS_DEFAULT = defaultSettings(cfg);
let settings = SETTINGS_DEFAULT;
function applySettings(input, save = false) {
  settings = sanitizeSettings(input, SETTINGS_DEFAULT);
  Object.assign(cfg.ablauf, settings.ablauf);            // Show liest cfg.ablauf direkt
  show.votes.mode = settings.ablauf.stimmenModus;
  speech.cfg.dauerredenPauseSek = [settings.sprache.pauseMin, settings.sprache.pauseMax];
  cfg.laufband = settings.laufband; cfg.laufbandWechselSek = settings.laufbandWechselSek;
  cfg.geschenk = { ...cfg.geschenk, ...settings.geschenk };
  if (save) { try { fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true }); fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 1)); } catch (e) { console.error('Einstellungen nicht gespeichert:', e.message); } }
}
try { if (!args.includes('--fresh') && fs.existsSync(SETTINGS_FILE)) applySettings(JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))); } catch (e) { console.error('⚠ settings.json unlesbar – Standardwerte:', e.message); }

const recentVotes = []; // letzte Stimmen fürs Overlay ("Lena → A")
const stats = { start: Date.now(), events: {}, lastChat: null, lastEvent: null, viewers: 0, chatVotes: 0, chatChecked: 0, saidLines: 0 };
const bump = t => { stats.events[t] = (stats.events[t] || 0) + 1; stats.lastEvent = { t: Date.now(), type: t }; };
let source = { state: 'aus', stateText: '' };

// ---------- Web ----------
const app = express();
app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use(express.static(path.join(ROOT, 'public')));
app.get('/', (req, res) => res.redirect('/overlay.html'));
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const broadcast = msg => { const s = JSON.stringify(msg); for (const ws of wss.clients) if (ws.readyState === 1) ws.send(s); };

function snapshot(now = Date.now()) {
  return {
    type: 'state', version: VERSION, mode: MODE, now, lautstaerke: settings.sprache.lautstaerke, letzteStimmen: recentVotes,
    conn: { state: source.state, text: source.stateText, user: TIKTOK_USER },
    game: game.snapshot(), show: show.snapshot(now),
    houses: game.houses(), tents: game.tents(),
    speaking: speech.current ? { id: speech.current.line.id, until: speech.current.until } : null,
    debug: { events: stats.events, lastChat: stats.lastChat, viewers: stats.viewers, chatVotes: stats.chatVotes, chatChecked: stats.chatChecked, lines: lines.length, linesWithAudio: lines.filter(l => l.hasAudio).length },
  };
}

wss.on('connection', ws => {
  send(ws, snapshot());
  send(ws, { type: 'lines', lines });
});

// ---------- Effekte verteilen ----------
function handleFx(fx) {
  if (!fx || !fx.length) return;
  const visual = [];
  for (const f of fx) {
    if (f.type === 'say') {
      if (f.clear) speech.clearBelow(85);
      speech.request(f.cat, { name: f.name });
    } else { if (f.type === 'phase' && f.phase === 'abstimmung') recentVotes.length = 0; visual.push(f); }
  }
  if (visual.length) { broadcast({ type: 'fx', fx: visual }); stateSoon(); }
}
// nach sichtbaren Ereignissen den Zustand sofort (gedrosselt) schicken, damit das Haus ohne Verzögerung erscheint
let soonTimer = null;
function stateSoon() { if (!soonTimer) soonTimer = setTimeout(() => { soonTimer = null; broadcast(snapshot()); }, 120); }

// ---------- Ereignis-Eingang (TikTok, Simulator, /api/test) ----------
const KEYWORDS = Object.entries(cfg.stichwoerter || {}).map(([k, cat]) => [cleanText(k), cat]);
function onEvent(type, e) {
  bump(type);
  const u = e.user;
  switch (type) {
    case 'chat': {
      // JEDE Chat-Nachricht wird auf eine Stimme geprüft
      stats.chatChecked++;
      const isVote = show.chat(u?.id, e.text);
      if (isVote) stats.chatVotes++;
      stats.lastChat = { user: u?.name, text: String(e.text).slice(0, 80), t: Date.now(), stimme: isVote };
      if (isVote && show.votes.active) { recentVotes.push({ name: u?.name || '?', key: 'ABCD'[show.votes.lastVote?.idx ?? 0] }); if (recentVotes.length > 4) recentVotes.shift(); }
      handleFx(game.seen(u, 'chat'));
      handleFx(game.chatWish(u, e.text)); // "wo ist mein Haus?" / "ich will ein Militärhaus"
      if (!isVote) {
        const t = cleanText(e.text);
        const hit = KEYWORDS.find(([k]) => k && (` ${t} `).includes(` ${k} `));
        if (hit) speech.request(hit[1], { name: u?.name });
      }
      break;
    }
    case 'join': handleFx(game.seen(u, 'join')); break;
    case 'follow': handleFx(game.follow(u)); break;
    case 'share': handleFx(game.share(u)); break;
    case 'like': handleFx(game.like(u, e.count)); break;
    case 'gift': handleFx(game.gift(u, e.name)); break;
    case 'viewers': stats.viewers = e.count; break;
  }
}

function attach(src) {
  for (const t of ['chat', 'join', 'follow', 'share', 'like', 'gift', 'viewers']) src.on(t, e => {
    try { onEvent(t, e); } catch (err) { console.error(`Fehler bei Ereignis "${t}":`, err?.message || err); }
  });
  src.on('status', s => { source.state = s.state; source.stateText = s.text; console.log(`[${new Date().toLocaleTimeString('de-DE')}] ${s.text}`); });
  src.on('log', m => console.log(m));
}

// ---------- Test-API ----------
app.get('/api/status', (req, res) => {
  const s = snapshot();
  res.json({ version: VERSION, mode: MODE, tiktokUser: TIKTOK_USER, verbindung: s.conn, ereignisse: stats.events, zuschauer: stats.viewers,
    phase: s.show.phase, restSek: s.show.restSek, entscheidung: s.show.decision?.titel ?? null, stimmen: s.show.counts, gemerkteStimmen: s.show.gemerkt, chatGeprueft: stats.chatChecked, chatAlsStimme: stats.chatVotes, letzteNachricht: stats.lastChat, tiktokRohzaehler: source.counts || null,
    kasse: s.game.kasse, einwohner: s.game.einwohner, tag: s.game.tag, haeuser: s.houses.gesamt, saetze: s.debug.lines, saetzeMitTon: s.debug.linesWithAudio });
});

app.get('/api/test', (req, res) => {
  const type = String(req.query.type || '').toLowerCase();
  const name = String(req.query.u || 'Testperson');
  const user = { id: 'test-' + name, name };
  const n = Number(req.query.n || req.query.coins || 0);
  switch (type) {
    case 'a': case 'b': case 'c': onEvent('chat', { user, text: type.toUpperCase() }); break;
    case 'chat': onEvent('chat', { user, text: String(req.query.text || 'hallo') }); break;
    case 'gift': onEvent('gift', { user, name: String(req.query.name || 'Rose') }); break;
    case 'follow': onEvent('follow', { user }); break;
    case 'share': onEvent('share', { user }); break;
    case 'like': onEvent('like', { user, count: n || 50 }); break;
    case 'join': onEvent('join', { user }); break;
    case 'decision': handleFx(show.forceDecision(Date.now(), req.query.id || null)); break;
    case 'next': show.phaseEnd = Date.now(); break;
    case 'gameover': handleFx(game.gameOver(String(req.query.reason || 'don'))); break;
    case 'lucky': handleFx(game.luckyEvent()); break;
    case 'say': speech.request(String(req.query.cat || 'idle'), { name, prio: 99 }); break;
    case 'votes': { // Last-Test Abstimmung: n Zuschauer stimmen ab (verschiedene Schreibweisen)
      const forms = ['a', 'B', 'ich nehme a', 'b!!', 'Option B', '🅰️', 'definitiv b', '1', '2', 'aaa'];
      for (let i = 0; i < (n || 100); i++) onEvent('chat', { user: { id: 'voter' + i, name: 'Wähler' + i }, text: forms[i % forms.length] });
      break;
    }
    case 'burst': { // Last-Test: n Follower + n/10 Geschenke
      const k = n || 100;
      for (let i = 0; i < k; i++) onEvent('follow', { user: { id: 'burst' + Date.now() + i, name: 'Bürger' + i } });
      for (let i = 0; i < k / 10; i++) onEvent('gift', { user: { id: 'burstg' + i, name: 'Gast' + i } });
      break;
    }
    default: return res.status(400).json({ ok: false, error: 'type = A | B | chat | gift | follow | share | like | join | decision | next | gameover | lucky | say | votes | burst' });
  }
  res.json({ ok: true, type, user: name });
});

app.get('/api/admin/hide', (req, res) => { const ok = game.hideUser(String(req.query.u || '')); res.json({ ok }); });
app.get('/api/admin/reload-lines', (req, res) => { lines = loadLines(); speech.setLines(lines); broadcast({ type: 'lines', lines }); res.json({ ok: true, lines: lines.length }); });

// ---------- Control Panel ----------
app.use(express.json({ limit: '100kb' }));
function panelState() {
  const s = snapshot();
  return { version: VERSION, mode: MODE, tiktokUser: TIKTOK_USER, conn: s.conn, keyGesetzt: !!(cfg.tiktok?.signApiKey || process.env.SIGN_API_KEY), zuschauer: stats.viewers, ereignisse: stats.events,
    show: { phase: s.show.phase, restSek: s.show.restSek, titel: s.show.decision?.titel ?? null, optionen: s.show.decision?.optionen.map(o => o.label) ?? [], counts: s.show.counts, gemerkt: s.show.gemerkt },
    chat: { geprueft: stats.chatChecked, stimmen: stats.chatVotes, letzte: stats.lastChat },
    spiel: { tag: s.game.tag, kasse: s.game.kasse, einwohner: s.game.einwohner, haeuser: s.houses.gesamt, meters: s.game.meters },
    entscheidungen: decisions.map(d => ({ id: d.id, titel: d.titel })),
    settings, standard: SETTINGS_DEFAULT, risiko: riskOf(settings) };
}
app.get('/api/panel/state', (req, res) => res.json(panelState()));
app.post('/api/panel/settings', (req, res) => { applySettings(req.body, true); stateSoon(); res.json({ ok: true, settings, risiko: riskOf(settings) }); });
app.post('/api/panel/action', (req, res) => {
  const b = req.body || {}, now = Date.now();
  const tester = n => ({ id: 'test-' + n, name: n });
  switch (String(b.action)) {
    case 'decision': handleFx(show.forceDecision(now, b.id || null)); break;
    case 'next': show.phaseEnd = now; break;
    case 'say': speech.request(String(b.cat || 'idle'), { prio: 99 }); break;
    case 'hide': return res.json({ ok: game.hideUser(String(b.u || '')) });
    case 'hint': lastHintAt = 0; giftHint(now, true); break;
    case 'reconnect': if (typeof source.reconnect === 'function') source.reconnect(); else return res.json({ ok: false }); break;
    case 'reset': applySettings(SETTINGS_DEFAULT, true); break;
    case 'test': {
      const t = String(b.type);
      if (t === 'votes') { const f = ['a', 'B', 'ich nehme a', 'b!!']; for (let i = 0; i < 40; i++) onEvent('chat', { user: tester('Wähler' + i), text: f[i % f.length] }); }
      else if (t === 'follow') onEvent('follow', { user: tester('Test' + (now % 1000)) });
      else if (t === 'gift') onEvent('gift', { user: tester('Test' + (now % 1000)), name: 'Rose' });
      else if (t === 'stil') { const who = tester('Testperson'); onEvent('follow', { user: who }); const k = ['militärhaus', 'bauernhof', 'dönerladen', 'ritterburg', 'piratenhaus', 'iglu'][now % 6]; onEvent('chat', { user: who, text: 'ich will ein ' + k }); }
      else if (t === 'wo') onEvent('chat', { user: tester('Testperson'), text: 'wo ist mein haus?' });
      else if (t === 'like') onEvent('like', { user: tester('Testperson'), count: 100 });
      else return res.status(400).json({ ok: false });
      break;
    }
    default: return res.status(400).json({ ok: false, error: 'unbekannte Aktion' });
  }
  stateSoon();
  res.json({ ok: true });
});

// Geschenk-Hinweis: nur wenn im Panel eingeschaltet, nur in der Pause, frühestens alle 3 Minuten
let lastHintAt = Date.now();
function giftHint(now, force = false) {
  const g = settings.geschenk;
  if (!force) {
    if (!(g.hinweisAlleMin > 0) || show.phase !== 'pause') return;
    if (now - lastHintAt < g.hinweisAlleMin * 60000) return;
    if (g.hinweisNurBeiChat && !(stats.lastChat && now - stats.lastChat.t < 120000)) return;
  }
  lastHintAt = now;
  broadcast({ type: 'fx', fx: [{ type: 'hint', text: g.hinweisText, sub: g.hinweisUnterzeile }] });
}

// ---------- Zeitablauf ----------
let sec = 0;
setInterval(() => {
  const now = Date.now();
  sec++;
  handleFx(show.tick(now));
  handleFx(game.tickMeters(sec));
  speech.idleEnabled = show.phase === 'pause' && settings.sprache.dauerreden;
  giftHint(now);
  broadcast(snapshot(now));
  if (game.dirty && sec % 10 === 0) { game.dirty = false; saveState(STATE_FILE, game.serialize()); }
}, 1000);

setInterval(() => {
  const now = Date.now();
  const cur = speech.tick(now);
  if (cur) {
    stats.saidLines++;
    const l = cur.line;
    broadcast({ type: 'say', line: { id: l.id, text: l.text, speaker: l.speaker, cat: l.cat, duration: l.duration, file: l.hasAudio ? 'voices/' + l.file : null }, names: cur.names, reqCat: cur.cat });
  }
}, 150);

function shutdown() { try { saveState(STATE_FILE, game.serialize()); } catch { } process.exit(0); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`\n❌ Port ${PORT} ist belegt – läuft noch ein altes Programm? Schließe das alte schwarze Fenster (oder START-LIVE.bat räumt das auf).\n`);
  else console.error(e);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`\n  HEINZISTAN LIVE  v${VERSION}   Modus: ${MODE}`);
  console.log(`  Overlay:  http://localhost:${PORT}/overlay.html   (Debug: ?debug)`);
  console.log(`  Panel:    http://localhost:${PORT}/panel.html   (Steuerung + Einstellungen)`);
  console.log(`  Status:   http://localhost:${PORT}/api/status`);
  console.log(`  Sätze:    ${lines.length} (davon mit Ton: ${lines.filter(l => l.hasAudio).length})\n`);
  handleFx(show.start(Date.now()));
  if (MODE === 'live') { const src = new TikTokSource(TIKTOK_USER, cfg.tiktok); source = src; attach(src); src.start(); }
  else if (MODE === 'simulator') { const sim = new Simulator(); source = { state: 'simulator', stateText: 'Simulator' }; attach(sim); sim.start(Number(process.env.SIM_RATE || 1.5)); }
  else source = { state: 'test', stateText: 'Testmodus (nur /api/test)' };
  if (args.includes('--open') && process.platform === 'win32') exec(`start "" "http://localhost:${PORT}/overlay.html${args.includes('--debug') ? '?debug' : ''}"`, { shell: 'cmd.exe' });
});
