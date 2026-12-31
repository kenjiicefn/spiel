'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { Game } = require('../game');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));
const decisions = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions.json'), 'utf8'));
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const g = new Game(cfg, decisions, rng);
const says = []; g.on('say', e => says.push(e.category));
const U = (n) => ({ id: 'u' + n, name: 'User' + n });

// Geschenke -> Spielgeld, Top-Spender, Ziel
g.gift(U(1), 'Rose', 1, 3);                       // 3 x 100 €
assert.strictEqual(Math.round(g.konto), 303);
assert.ok(says.includes('rose'));
g.gift(U(2), 'Löwe', 29, 1);                      // 2.900 € -> Ziel 500 erreicht, Rest bleibt
assert.ok(says.includes('goal_reached'), 'Ziel erreicht');
assert.strictEqual(g.goalIndex >= 1, true);
assert.strictEqual(g.topDonors(1).length, 0, 'Geschenke zaehlen nicht in der Fan-Wand');
assert.ok(!g.feed.some(f => /Rose|Löwe/.test(f.label)), 'Geschenke stehen nicht im Kontoauszug');

// Follower, Teilen
const k0 = g.konto; g.follow(U(3)); assert.strictEqual(Math.round(g.konto - k0), cfg.followEuro);
g.share(U(3)); assert.strictEqual(g.topDonors(1)[0].total, 7); assert.ok(says.includes('share'));

// Likes-Event
g.like(10, 1000); assert.ok(says.includes('like_milestone'));

// Abstimmung A/B: Parser, eine Stimme je Nutzer (letzte zaehlt)
assert.strictEqual(g.parseVote('a'), 'A'); assert.strictEqual(g.parseVote('Option B'), 'B'); assert.strictEqual(g.parseVote('b)'), 'B');
assert.strictEqual(g.parseVote('ich waehle A weil'), 'A');   // kurzer Satz mit genau einer Wahl zaehlt
g.startDecision(); g.phase = 'vote';
assert.ok(g.vote(U(5), 'A')); assert.ok(g.vote(U(6), 'B')); assert.ok(g.vote(U(7), 'B')); g.vote(U(5), 'B');
const snap = g.snapshot(); assert.strictEqual(snap.decision.votesA, 0); assert.strictEqual(snap.decision.votesB, 3);
g.resolveDecision();
assert.strictEqual(g.decision.result.pick, 'B');
assert.ok(says.some(s => /^dr\d+B$/.test(s)), 'ergebnisspezifischer Satz');
assert.ok(says.some(s => /^dq\d+$/.test(s)), 'Frage wird vorgelesen');
assert.ok(says.includes('vote_first'), 'erste Stimme');

// keine Stimmen -> Zufall
g.phase = 'pause'; g.startDecision(); g.phase = 'vote'; g.resolveDecision();
assert.ok(says.includes('result_novotes'));

// Rauswurf 100 % -> Game over -> neue Runde
g.rauswurf = 99; g.startDecision(); g.phase = 'vote';
g.decision.a = g.decision.b = { label: 'x', gain: 0, loss: 0, rauswurf: 50, chance: 0 };
g.resolveDecision();
assert.strictEqual(g.phase, 'gameover'); assert.ok(says.includes('gameover'));
g.phaseEndsAt = 0; g.tick(Date.now()); assert.strictEqual(g.round, 2); assert.strictEqual(g.rauswurf, cfg.startRauswurf);

// Zustandsmaschine: pause -> announce -> vote -> result -> pause
const h = new Game(cfg, decisions, rng); h.phaseEndsAt = 0;
const seen = []; for (let i = 0; i < 6; i++) { h.phaseEndsAt = 0; h.tick(Date.now()); seen.push(h.phase); }
assert.deepStrictEqual(seen.slice(0, 5), ['announce', 'vote', 'result', 'pause', 'announce']);
console.log('Spiellogik: alle Tests bestanden');

// Stimmen in der Pause zaehlen fuer die naechste Entscheidung; Chat-Formen
{
  const { Game: G } = require('../game.js'); const cfg2 = require('../config.json'); const dec2 = require('../decisions.json');
  const g2 = new G(cfg2, dec2); g2.phase = 'pause'; g2.decision = null;
  assert.ok(g2.vote({ id: 'p1', name: 'P1' }, 'B'));
  g2.startDecision();
  assert.strictEqual(g2.snapshot().decision.votesB, 1);
  for (const [t, r] of [['A', 'A'], ['b', 'B'], ['B!', 'B'], ['Option a', 'A'], ['ich wähle b', 'B'], ['🅰️', 'A'], ['1', 'A'], ['2', 'B'], ['AAA', 'A'], ['\u0410', 'A'], ['\u0412', 'B'], ['@Mia A', 'A'], ['ich sage a', 'A'], ['Team B 🔥', 'B'], ['A!!!', 'A'], ['b b b', 'B'], ['Ⓐ', 'A'], ['𝗕', 'B'], ['ich nehme B', 'B'], ['A und B', null], ['𝓐', 'A'], ['𝔹', 'B'], ['ᴀ', 'A'], ['ʙ', 'B'], ['ᗩ', 'A'], ['ᗷ', 'B'], ['A̷̢', 'A'], ['B̶', 'B'], ['🇦', 'A'], ['🇧', 'B'], ['ⓐ', 'A'], ['ᴬ', 'A'], ['Ａ', 'A'], ['𝕭', 'B'], ['𝙰', 'A'], ['A 🔥', 'A'], ['a\u200b', 'A'], ['ａ', 'A'], ['B bitte', 'B'], ['Option 2', 'B'], ['hallo', null], ['a b', null], ['A oder B', null], ['ich mag a nicht so gern wirklich', 'A'], ['also ich finde B ist die bessere Wahl für Max heute', 'B'], ['A oder B? Ich weiß nicht', null], ['Was ist die Lösung hier genau?', null]]) assert.strictEqual(g2.parseVote(t), r, t);
}
console.log('Pausen-Stimmen und Chat-Formen: ok');

// neue Ansagen: wenige Stimmen / knapp / letzte Sekunden / klarer Sieger
{
  const { Game: G } = require('../game.js'); const cfg3 = require('../config.json'); const dec3 = require('../decisions.json');
  const g3 = new G(cfg3, dec3); const sy = []; g3.on('say', e => sy.push(e.category));
  g3.startDecision(); g3.phase = 'vote'; g3.phaseEndsAt = Date.now() + 15000; g3.halfSaid = false; g3.lastSaid = false;
  g3.maybeHalf(Date.now()); assert.ok(sy.includes('vote_low'));
  g3.phaseEndsAt = Date.now() + 4000; g3.maybeHalf(Date.now()); assert.ok(sy.includes('vote_last'));
  for (let i = 0; i < 6; i++) g3.vote({ id: 'a' + i, name: 'a' + i }, 'A'); g3.vote({ id: 'b0', name: 'b0' }, 'B');
  g3.phaseEndsAt = 0; g3.tick(Date.now()); assert.ok(sy.includes('vote_clear'));
  const g4 = new G(cfg3, dec3); const s4 = []; g4.on('say', e => s4.push(e.category));
  g4.startDecision(); g4.phase = 'vote'; for (let i = 0; i < 3; i++) g4.vote({ id: 'x' + i, name: 'x' }, 'A'); for (let i = 0; i < 2; i++) g4.vote({ id: 'y' + i, name: 'y' }, 'B');
  g4.phaseEndsAt = Date.now() + 10000; g4.halfSaid = false; g4.maybeHalf(Date.now()); assert.ok(s4.includes('vote_close'));
}
console.log('Neue Abstimmungs-Ansagen: ok');

// Kontostand setzen: Ziele darunter ohne Abbuchung ueberspringen
{
  const { Game: G } = require('../game.js'); const c5 = JSON.parse(JSON.stringify(require('../config.json'))); c5.startKonto = 1000000;
  const g5 = new G(c5, require('../decisions.json')); g5.on('say', () => {});
  assert.strictEqual(g5.konto, 1000000); assert.strictEqual(g5.goal.name, c5.goals[c5.goals.length - 1].name);
  g5.addMoney(100, 'x', null); assert.strictEqual(g5.konto, 1000100, 'keine Abbuchung der Ziele');
}
console.log('Kontostand setzen: ok');

// Classic 1.10.6: keine Geschenk-Aufforderung im Bild oder in Saetzen, abgeschaltete Entscheidungen kommen nie, keine Wiederholung
{
  const bank = require('../public/clips/lines.json');
  const all = Object.values(bank).flat();
  for (const x of all) {
    assert.ok(fs.existsSync(path.join(__dirname, '../public/clips', x.file)), x.file);
    assert.ok(!/top-spender|hundert euro spielgeld|jedes geschenk|glücks-event/i.test(x.text), x.text);
  }
  const scr = ['overlay.html', 'overlay.js'].map(f => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8')).join('');
  assert.ok(!/\brosen?\b|\bspende|geschenk/i.test(scr), 'Bild ohne Geschenk-Text');
  const z = new Game(cfg, decisions); const seen = new Set(); const n = decisions.filter(d => !d.off).length;
  for (let i = 0; i < n; i++) { z.startDecision(); const k = z.decision.idx; assert.ok(!decisions[k].off && !seen.has(k)); assert.ok(bank['dq' + (k + 1)] && bank['dr' + (k + 1) + 'A'] && bank['dr' + (k + 1) + 'B'], 'Stimme fehlt ' + k); seen.add(k); z.phase = 'vote'; z.resolveDecision(); }
  console.log('Classic: ' + n + ' Entscheidungen, ' + all.length + ' Saetze ok');
}
