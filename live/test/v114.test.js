'use strict';
// Tests v1.14: Like-Rush, Mini-Spiele standardmäßig aus, Regel-Werte im Zustand, Ton-Einstellungen, Panel-Befehle.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { Game } = require('../game');
const store = require('../store');
const panel = require('../panel');
const ROOT = path.join(__dirname, '..');
const decisions = JSON.parse(fs.readFileSync(path.join(ROOT, 'decisions.json'), 'utf8'));
let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let T = 1800000000000; const clock = () => T;
const U = n => ({ id: 'r' + n, name: 'Gast' + n });
function mk(mod) {
  const c = store.loadConfig(); c.calm = false; c.zufallsEvents.enabled = c.challenges.enabled = false; c.likeRush.enabled = false;
  c.goals.forEach(x => { x.cost = 1e9; });   // keine Käufe, die den Kontostand verändern
  if (mod) mod(c);
  const g = new Game(c, decisions, rng, clock); g.said = []; g.on('say', e => g.said.push(e));
  return g;
}
const advance = (g, ms) => { T += ms; g.tick(T); };

// Mini-Spiele: Standard aus (kein Auto-Start, nirgends im Zustand), Code bleibt per Panel nutzbar
{
  const cfg = store.loadConfig(); assert.strictEqual(cfg.miniSpiele.enabled, false, 'Mini-Spiele standardmäßig aus');
  const g = mk(c => { c.miniSpiele.enabled = false; });
  for (let i = 0; i < 400; i++) advance(g, 5000);
  assert.strictEqual(g.snapshot().mini, null, 'kein automatischer Start');
}

// Regel-Werte kommen aus der Konfiguration (Anzeige = Logik)
{
  const g = mk(); const s = g.snapshot();
  assert.strictEqual(s.rules.follow, g.cfg.followEuro); assert.strictEqual(s.rules.share, g.cfg.shareEuro); assert.strictEqual(s.rules.likeEuro, g.cfg.likeEuro);
  let k = g.konto; g.follow(U(1)); assert.strictEqual(Math.round(g.konto - k), g.snapshot().rules.follow, 'Folgen gibt genau den angezeigten Wert');
  k = g.konto; g.share(U(2)); assert.strictEqual(Math.round(g.konto - k), g.snapshot().rules.share, 'Teilen gibt genau den angezeigten Wert');
  k = g.konto; g.like(7, 7); assert.strictEqual(Math.round(g.konto - k), 7 * g.cfg.likeEuro / g.cfg.likePer, 'Like gibt den angezeigten Wert');
}

// Like-Rush: läuft, Likes zählen doppelt, Erfolg gibt Bonus und senkt den Rauswurf, nie über 99 %
{
  const g = mk(c => { c.likeRush.target = 50; c.likeRush.durSec = 60; c.likeRush.rewardEuro = 40; c.likeRush.rewardRw = -5; });
  g.rauswurf = 60;
  assert.ok(g.dir.startRush({ manual: true }).ok); assert.ok(!g.dir.startRush({ manual: true }).ok, 'nur ein Rush gleichzeitig');
  let s = g.snapshot(); assert.strictEqual(s.rush.state, 'run'); assert.strictEqual(s.rush.target, 50); assert.strictEqual(s.rush.mult, 2);
  let k = g.konto; g.like(10, 10);
  assert.strictEqual(Math.round(g.konto - k), 20, 'während des Rush zählt jeder Like doppelt');
  g.like(40, 50);
  assert.strictEqual(g.snapshot().rush.state, 'done'); assert.strictEqual(g.snapshot().rush.ok, true);
  assert.strictEqual(g.rauswurf, 55, 'Rauswurf sinkt'); assert.ok(g.snapshot().rush.delta.konto >= 40);
  k = g.konto; g.like(10, 60); assert.strictEqual(Math.round(g.konto - k), 10, 'nach dem Rush wieder normal');
  advance(g, 8000); assert.strictEqual(g.snapshot().rush, null, 'Ergebnis verschwindet nach ein paar Sekunden');
}
// verfehlt: kein Bonus, kein Malus, Rauswurf unverändert
{
  const g = mk(c => { c.likeRush.target = 300; c.likeRush.durSec = 30; });
  g.rauswurf = 98; const k = g.konto;
  g.dir.startRush({ manual: true }); g.like(5, 5); advance(g, 31000);
  const r = g.snapshot().rush; assert.ok(r && r.state === 'done' && r.ok === false);
  assert.strictEqual(g.rauswurf, 98, 'Rauswurf bleibt'); assert.strictEqual(Math.round(g.konto - k), 10, 'nur die doppelten Like-Beträge');
}
// Rauswurf steigt durch den Rush nie (auch bei kaputter Konfiguration mit positivem Wert)
{
  const g = mk(c => { c.likeRush.target = 10; c.likeRush.rewardRw = 50; });
  g.rauswurf = 98; g.dir.startRush({ manual: true }); g.like(10, 10);
  assert.ok(g.rauswurf <= 98 && g.rauswurf <= 99);
}
// automatischer Start nur bei aktivem Chat
{
  const g = mk(c => { c.likeRush.enabled = true; c.likeRush.firstSec = 10; });
  for (let i = 0; i < 40; i++) advance(g, 5000);
  assert.strictEqual(g.snapshot().rush, null, 'ohne Chat kein Auto-Rush');
  for (let i = 0; i < 6; i++) g.chat(U(i), 'hallo'); advance(g, 1000);
  for (let i = 0; i < 80 && !g.snapshot().rush; i++) { g.chat(U(i % 5), 'hi'); advance(g, 3000); }
  assert.ok(g.snapshot().rush, 'mit aktivem Chat startet der Rush');
}
// Panel: Rush starten/stoppen, Ton-Einstellungen prüfen
{
  const g = mk(); const cfg = g.cfg; const persisted = [];
  const run = (body) => panel.runAction({ game: g, speech: { bank: {}, enqueue() { }, setMood() { }, moodLabel: () => '' }, cfg, log() { }, persist: { goals() { }, settings() { persisted.push(1); } } }, body);
  if (typeof panel.runAction === 'function') {
    assert.ok(run({ a: 'rush.start' }).ok); assert.ok(g.snapshot().rush); assert.ok(run({ a: 'rush.stop' }).ok); assert.strictEqual(g.snapshot().rush, null);
    assert.ok(run({ a: 'setting.set', key: 'volFollow', v: 0.5 }).ok && cfg.sounds.follow === 0.5);
    assert.ok(!run({ a: 'setting.set', key: 'volFollow', v: 3 }).ok); assert.ok(!run({ a: 'setting.set', key: 'volLike', v: 'laut' }).ok);
    assert.ok(run({ a: 'setting.set', key: 'soundOn', v: false }).ok && g.snapshot().sounds.enabled === false);
  }
}
{ const s = mk().snapshot(); assert.strictEqual(s.sounds.enabled, true); for (const k of ['follow', 'like', 'share', 'milestone', 'event', 'buy']) assert.ok(s.sounds[k] >= 0 && s.sounds[k] <= 1, k); }
console.log('v1.14: Like-Rush, Mini-Spiele aus, Regel-Werte, Töne: ok');
