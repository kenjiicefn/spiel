'use strict';
// Max LIVE: Server fuer Overlay (OBS-Browserquelle), TikTok-Live-Anbindung (oder Simulator), Spiellogik und Sprechplaner.
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');
const { Game } = require('./game');
const { Speech } = require('./speech');

const store = require('./store');
const { createPanelRouter, isLocalRequest } = require('./panel');
const cfg = store.loadConfig();
const decisions = JSON.parse(fs.readFileSync(path.join(__dirname, 'decisions.json'), 'utf8'));
const SIM = process.argv.includes('--sim');
const IDLE = process.argv.includes('--idle');      // weder TikTok noch Simulator (nur zum Ausprobieren per /api/test und Panel)
const log = (...a) => console.log(new Date().toLocaleTimeString('de-DE'), ...a);

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(msg) {
  const s = JSON.stringify(msg);
  for (const c of wss.clients) if (c.readyState === 1) c.send(s);
}

const VERSION = require('./package.json').version;
const game = new Game(cfg, decisions, Math.random, Date.now, { audiencePath: path.join(__dirname, 'data', 'audience.json') });
const speech = new Speech({ maxQueue: 5, main: cfg }, broadcast, Math.random, { historyPath: path.join(__dirname, 'data', 'history.json') });

game.on('state', st => broadcast({ type: 'state', state: st }));
{ const _snap = game.snapshot.bind(game); game.snapshot = () => Object.assign(_snap(), { ver: VERSION, mood: speech.mood, moodLabel: speech.moodLabel() }); }
game.on('thanks', t => broadcast(Object.assign({ type: 'thanks' }, t)));
game.on('buy', b => broadcast(Object.assign({ type: 'buy' }, b)));
game.on('dankfx', f => broadcast(Object.assign({ type: 'dankfx' }, f)));
game.on('goals-changed', gl => { try { store.saveGoals(gl); } catch (e) { log('goals.json konnte nicht gespeichert werden:', e.message); } });
app.use('/api/panel', createPanelRouter({ game, speech, cfg, log, persist: { goals: () => {}, settings: () => { try { store.saveSettings(cfg); } catch (e) { log('Einstellungen nicht gespeichert:', e.message); } } } }));
game.on('say', ev => speech.enqueue(ev));
let greeted = false;
wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'state', state: game.snapshot() }));
  if (!greeted) { greeted = true; setTimeout(() => speech.greet(), 1200); }
});

const handlers = {
  chat(user, text) {
    const r = game.chat(user, text);
    log('Chat:', user.name + ':', String(text).slice(0, 60), r.game ? '-> Mini-Spiel' : r.vote ? '-> Stimme ' + r.vote : '');
    if (r.vote || r.game) return;
    speech.chat(user, text);
    broadcast({ type: 'chat', user: user.name, text: String(text).slice(0, 80) });
  },
  join: u => game.join(u),
  follow: u => game.follow(u),
  share: u => game.share(u),
  gift: (u, name, diamonds, repeat) => { log('Dank-Ereignis von', u.name, 'x' + repeat); game.gift(u, name, diamonds, repeat); },
  like: (n, total) => game.like(n, total),
  viewers: n => { game.viewers = n; },
  // v1.12: Auslöser fuer Test, Simulator und Panel
  event: id => game.dir.startEvent(id, { manual: true }),
  challenge: id => game.dir.startChallenge(id, { manual: true }),
  minigame: id => game.dir.startMini(id, { manual: true }),
  snapshot: () => game.snapshot(),
  seen: type => { game.conn = 'live'; game.ev[type] = (game.ev[type] || 0) + 1; }
};

// kleine Testsprache fuer manuelle Auslöser: /api/test?type=gift|follow|share|A|B|decision
app.get('/api/test', (req, res) => {
  const t = String(req.query.type || '');
  const u = { id: 'test_' + (req.query.u || 'tester'), name: String(req.query.u || 'Tester') };
  if (t === 'gift') handlers.gift(u, String(req.query.name || 'Rose'), Number(req.query.d || 1), Number(req.query.n || 1));
  else if (t === 'follow') handlers.follow(u);
  else if (t === 'share') handlers.share(u);
  else if (t === 'A' || t === 'B') game.vote(u, t);
  else if (t === 'decision') { game.phaseEndsAt = 0; game.tick(Date.now()); }
  else if (t === 'event' || t === 'challenge' || t === 'minigame' || t === 'rush' || t === 'chat' || t === 'like' || t === 'help' || t === 'wish' || t === 'join') {
    // neue Test-Auslöser: nur vom eigenen Rechner. /api/test?type=event|challenge|minigame[&id=...], type=chat&u=Name&text=..., type=like&n=100
    if (!isLocalRequest(req)) return res.status(403).json({ ok: false, error: 'Nur vom eigenen Rechner (localhost) erlaubt' });
    let r = { ok: true };
    const id = req.query.id ? String(req.query.id) : null;
    if (t === 'event') r = handlers.event(id);
    else if (t === 'challenge') r = handlers.challenge(id);
    else if (t === 'minigame') r = handlers.minigame(id);
    else if (t === 'rush') r = game.dir.startRush({ manual: true });
    else if (t === 'chat') handlers.chat(u, String(req.query.text || '').slice(0, 200));
    else if (t === 'help') game.maybeHelp(Date.now(), true);                                   // "So kannst du mitmachen" jetzt zeigen
    else if (t === 'wish') { game.sinceWish = 999; game.phaseEndsAt = 0; game.phase = 'pause'; game.tick(Date.now()); }   // Wunschlisten-Abstimmung jetzt
    else if (t === 'join') handlers.join(u);
    else handlers.like(Math.max(1, Math.min(10000, Number(req.query.n) || 1)), game.likes + (Number(req.query.n) || 1));
    return res.status(r.ok ? 200 : 400).json(r);
  }
  else if (t === 'konto') {   // Kontostand direkt setzen, z. B. /api/test?type=konto&v=1000000
    const v = Number(req.query.v);
    if (Number.isFinite(v) && v >= 0) { game.konto = v; if (v > game.record) game.record = v; game.skipGoals(); game.emitState(); log('Kontostand per Link gesetzt:', v); }
  }
  res.json({ ok: true });
});

const startedAt = Date.now();
app.get('/api/status', (req, res) => {
  const sn = game.snapshot();
  res.json({ version: VERSION, laeuftSeit_s: Math.round((Date.now() - startedAt) / 1000), modus: SIM ? 'TEST' : 'LIVE', verbindung: game.conn,
    ereignisseGesamt: sn.evTotal, ereignisTypen: game.ev, chatNachrichten: game.chatCount, entscheidung: sn.decision ? { nr: sn.decision.no, A: sn.decision.votesA, B: sn.decision.votesB } : null, phase: game.phase });
});

setInterval(() => { speech.phase = game.phase; speech.boughtCount = game.bought.size; speech.chatActive = game.chatActive(); game.tick(); speech.tick(); broadcast({ type: 'state', state: game.snapshot() }); }, 1000);

const port = process.env.PORT || cfg.port;
server.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('\nFEHLER: Port ' + port + ' ist belegt. Ein altes Max-LIVE-Fenster läuft noch. Alle schwarzen Fenster schließen und neu starten.\n'); process.exit(1); } throw e; });
server.listen(port, () => {
  log(`Max LIVE v${VERSION} läuft: Overlay http://localhost:${port}/overlay.html  (OBS: Browserquelle 1080x1920)`);
  if (IDLE) { game.conn = 'sim'; log('LEERLAUF (--idle): kein TikTok, kein Simulator'); }
  else if (SIM) { game.conn = 'sim'; log('SIMULATOR aktiv (gefälschte Zuschauer, kein TikTok)'); require('./sim').startSim(handlers); }
  else require('./tiktok').connectTikTok(cfg, handlers, (...a) => { log(...a); const m = a.join(' '); if (/verbunden mit/.test(m)) game.conn = 'live'; else if (/getrennt|fehlgeschlagen/.test(m)) game.conn = 'wait'; });
});
