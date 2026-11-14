'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { Game } = require('../game');
const cfg = require('../store').loadConfig();
const decisions = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions.json'), 'utf8'));
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
cfg.dankProEinheit = 0; // Tests: fester Bonus; Staffel siehe Test unten
const g = new Game(cfg, decisions, rng);
const says = []; g.on('say', e => says.push(e.category));
const U = (n) => ({ id: 'u' + n, name: 'User' + n });

// v1.13: Ein Geschenk loest NUR Dank aus (Satz, Animation) und einen kleinen FESTEN Spielgeld-Bonus (giftsGiveMoney). Kein Kurs, keine Rangliste.
const k00 = g.konto;
g.gift(U(1), 'Rose', 1, 3);
assert.strictEqual(Math.round((g.konto - k00) * 100) / 100, cfg.giftBonusEuro, 'fester Bonus, egal wie viele');
assert.ok(says.includes('rose'));
const k01 = g.konto; g.gift(U(2), 'Löwe', 29, 1); g.gift(U(2), 'Universum', 5000, 3);
assert.strictEqual(Math.round((g.konto - k01) * 100) / 100, 2 * cfg.giftBonusEuro, 'Wert des Geschenks aendert nichts');
assert.ok(says.includes('gift_small') && says.includes('gift_huge'));
assert.ok(!says.includes('mama_gift') && !says.includes('topdonor_new'), 'keine gesperrten Kategorien');
assert.ok(!g.topHelpers(3).length, 'Geschenke geben keine Punkte auf der Fan-Wand');
assert.ok(!g.feed.some(f => /Rose|Löwe|Universum|Geschenk/i.test(f.label)), 'Kontoauszug nennt kein Geschenk');
{ const gz = new Game(Object.assign({}, cfg, { giftsGiveMoney: false }), decisions, rng); const kz = gz.konto; gz.gift(U(1), 'Rose', 1, 1); assert.strictEqual(gz.konto, kz, 'giftsGiveMoney:false -> kein Bonus');
  const gm = new Game(Object.assign({}, cfg, { giftMessages: false }), decisions, rng); const sm = []; gm.on('say', e => sm.push(e.category)); const tm = []; gm.on('thanks', t => tm.push(t)); const km = gm.konto; gm.gift(U(1), 'Rose', 5, 1); assert.ok(!sm.length && !tm.length && gm.konto === km, 'giftMessages:false -> ignoriert'); }
const ev0 = []; g.on('dankfx', f => ev0.push(f)); g.gift(U(9), 'Rose', 1, 1); assert.ok(ev0[0] && !('gift' in ev0[0]) && !('amount' in ev0[0]) && !('diamonds' in ev0[0]), 'Dank-Effekt ohne Namen/Wert des Geschenks');
{ const gd = new Game(Object.assign({}, cfg, { startKonto: 100 }), decisions, rng); const t = []; gd.on('thanks', x => t.push(x)); gd.addMoney(500, 'x', null); gd.konto = 100; gd.boost = x => x * 5; gd.gift(U(3), 'Rose', 1, 1); assert.ok(gd.konto <= 100 + cfg.giftBonusEuro * 1, 'Doppel-Minute zaehlt nicht fuer Geschenke'); }
g.addMoney(30, 'x', null); assert.ok(says.some(s => /^buy_/.test(s)), 'Ziel gekauft');
assert.ok(g.bought.size >= 1);

// Follower, Teilen
const k0 = g.konto; g.follow(U(3)); assert.strictEqual(Math.round(g.konto - k0), cfg.followEuro);
g.share(U(3)); assert.ok(says.includes('share'));

// Likes-Event
g.like(10, 1000); assert.ok(says.includes('like_milestone')); assert.ok(says.includes('likes_ms'), 'Max reagiert auf Like-Marken (100/250/500 ...)');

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
  const { Game: G } = require('../game.js'); const cfg2 = require('../store').loadConfig(); const dec2 = require('../decisions.json');
  const g2 = new G(cfg2, dec2); g2.phase = 'pause'; g2.decision = null;
  assert.ok(g2.vote({ id: 'p1', name: 'P1' }, 'B'));
  g2.startDecision();
  assert.strictEqual(g2.snapshot().decision.votesB, 1);
  for (const [t, r] of [['A', 'A'], ['b', 'B'], ['B!', 'B'], ['Option a', 'A'], ['ich wähle b', 'B'], ['🅰️', 'A'], ['1', 'A'], ['2', 'B'], ['AAA', 'A'], ['\u0410', 'A'], ['\u0412', 'B'], ['@Mia A', 'A'], ['ich sage a', 'A'], ['Team B 🔥', 'B'], ['A!!!', 'A'], ['b b b', 'B'], ['Ⓐ', 'A'], ['𝗕', 'B'], ['ich nehme B', 'B'], ['A und B', null], ['𝓐', 'A'], ['𝔹', 'B'], ['ᴀ', 'A'], ['ʙ', 'B'], ['ᗩ', 'A'], ['ᗷ', 'B'], ['A̷̢', 'A'], ['B̶', 'B'], ['🇦', 'A'], ['🇧', 'B'], ['ⓐ', 'A'], ['ᴬ', 'A'], ['Ａ', 'A'], ['𝕭', 'B'], ['𝙰', 'A'], ['A 🔥', 'A'], ['a\u200b', 'A'], ['ａ', 'A'], ['B bitte', 'B'], ['Option 2', 'B'], ['hallo', null], ['a b', null], ['A oder B', null], ['ich mag a nicht so gern wirklich', 'A'], ['also ich finde B ist die bessere Wahl für Max heute', 'B'], ['A oder B? Ich weiß nicht', null], ['Was ist die Lösung hier genau?', null]]) assert.strictEqual(g2.parseVote(t), r, t);
}
console.log('Pausen-Stimmen und Chat-Formen: ok');

// neue Ansagen: wenige Stimmen / knapp / letzte Sekunden / klarer Sieger
{
  const { Game: G } = require('../game.js'); const cfg3 = require('../store').loadConfig(); const dec3 = require('../decisions.json');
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
  const { Game: G } = require('../game.js'); const c5 = JSON.parse(JSON.stringify(require('../store').loadConfig())); c5.startKonto = 1000000;
  const g5 = new G(c5, require('../decisions.json')); g5.on('say', () => {});
  assert.strictEqual(g5.konto, 1000000); assert.strictEqual(g5.goal.name, c5.goals[c5.goals.length - 1].name);
  g5.addMoney(100, 'x', null); assert.strictEqual(g5.konto, 1000100, 'keine Abbuchung der Ziele');
}
console.log('Kontostand setzen: ok');

// ================= v1.11: Ziele, Wunschliste, Aufforderungen, Verlauf, Steuer-Panel =================
const os = require('os');
const store = require('../store');
const { Speech } = require('../speech');
const panel = require('../panel');
const freshCfg = () => store.loadConfig();
const newGame = (cfgMod, clockFn) => { const c = freshCfg(); if (cfgMod) cfgMod(c); const gm = new Game(c, decisions, rng, clockFn); gm.said = []; gm.on('say', e => gm.said.push(e.category)); gm.thx = []; gm.on('thanks', t => gm.thx.push(t)); gm.buys = []; gm.on('buy', b => gm.buys.push(b.goal.id)); return gm; };
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'clips', 'lines.json'), 'utf8'));

// Zieldatei: gueltig, aufsteigend, Symbole vorhanden, je Ziel ein Kauf-Satz
{
  const goals = freshCfg().goals;
  assert.ok(goals.length >= 15, 'viele Ziele');
  assert.strictEqual(new Set(goals.map(x => x.id)).size, goals.length, 'IDs eindeutig');
  for (let i = 1; i < goals.length; i++) assert.ok(goals[i].cost >= goals[i - 1].cost, 'Preise aufsteigend: ' + goals[i].name);
  assert.ok(goals[0].cost <= 30 && goals[goals.length - 2].cost >= 100000 && goals[goals.length - 1].cost === 1500000 && goals[goals.length - 1].final);
  const iconsJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'icons.js'), 'utf8');
  for (const k of store.ICON_KEYS) assert.ok(new RegExp('\\b' + k + ': \\[').test(iconsJs), 'Symbol gezeichnet: ' + k);
  for (const x of goals) { assert.ok(store.ICON_KEYS.includes(x.icon), 'Symbol ' + x.id); if (!x.final) assert.ok((bank['buy_' + x.id] || []).length >= 1 || (bank.goal_next || []).length >= 1, 'Kauf-Satz oder Rueckfall goal_next fehlt: ' + x.id); }
  assert.ok(goals.length >= 36, 'mindestens 16 neue Wunschobjekte (20 + 16)');
  for (const c of ['cta_like', 'cta_follow', 'cta_share', 'cta_vote', 'greet_morning', 'greet_day', 'greet_evening', 'greet_night', 'mood_gut', 'mood_muede', 'mood_hungrig', 'mood_nervoes', 'quiet', 'wish_start', 'wish_result', 'milestone_100', 'milestone_1000', 'event_start', 'event_end', 'goal_next', 'regal_hint', 'live_30']) assert.ok((bank[c] || []).length >= 1, 'Kategorie fehlt: ' + c);
}

// Kauf: Abbuchung, Rauswurf, Event, Satz; mehrere Ziele nacheinander; Endziel wird nie gekauft
{
  const g1 = newGame(); const r0 = g1.rauswurf;
  g1.addMoney(20, 'x', null);
  assert.deepStrictEqual(g1.buys, ['kaffee']); assert.ok(g1.said.includes('buy_kaffee'));
  assert.ok(Math.abs(g1.konto - 3.47) < 0.01, 'Preis abgebucht'); assert.strictEqual(g1.rauswurf, r0 - 1);
  assert.strictEqual(g1.goal.id, 'schlafsack');
  const g2 = newGame(c => { c.startKonto = 3000000; });
  assert.ok(g2.goal.final && g2.bought.size === g2.goals.length - 1, 'Start-Konto: Ziele uebersprungen');
  g2.addMoney(5, 'x', null); assert.strictEqual(g2.buys.length, 0);
}

// Wunschliste: A/B zwischen zwei Zielen, Gewinner wird naechstes Ziel
{
  const g = newGame(c => { c.wishEvery = 2; });
  for (let i = 0; i < 2; i++) { g.phase = 'pause'; g.startDecision(); assert.strictEqual(g.decision.kind, 'normal'); g.decision = null; }
  g.phase = 'pause'; g.startDecision();
  assert.strictEqual(g.decision.kind, 'wish'); assert.ok(g.said.includes('wish_start'));
  const A = g.decision.a.goalId, B = g.decision.b.goalId; assert.notStrictEqual(A, B);
  g.phase = 'vote'; g.vote(U(31), 'B'); g.vote(U(32), 'B'); g.vote(U(33), 'A');
  g.resolveDecision();
  assert.strictEqual(g.decision.result.wish, true); assert.strictEqual(g.targetId, B); assert.strictEqual(g.goal.id, B);
  assert.ok(g.said.includes('wish_result')); assert.ok(!g.said.includes('outcome_good') && !g.said.includes('outcome_bad'));
  assert.strictEqual(g.konto, 3.47, 'Wunschliste kostet nichts');
  assert.strictEqual(g.snapshot().decision.kind, 'wish');
  // naechste normale Entscheidung danach
  g.decision = null; g.phase = 'pause'; g.startDecision(); assert.strictEqual(g.decision.kind, 'normal');
}

// Danke-Meldungen, Geld je Like, Meilensteine, Top-Spender-Wechsel
{
  const g = newGame();
  g.gift(U(41), 'Rose', 1, 2); g.follow(U(42)); g.share(U(43));
  assert.deepStrictEqual(g.thx.map(t => t.kind), ['dank', 'follow', 'share']); assert.strictEqual(g.thx[0].amount, 0, 'Dank ohne Betrag'); assert.strictEqual(g.thx[0].name, 'User41'); assert.ok(!/Rose|Geschenk/i.test(g.thx[0].text), 'Dank nennt kein Geschenk');
  const gl = newGame(); const k = gl.konto; gl.like(7, 7); assert.strictEqual(Math.round(gl.konto - k), 7 * freshCfg().likeEuro / freshCfg().likePer);
  const g2 = newGame(c => { c.likeEuro = 1; c.likePer = 10; }); const k2 = g2.konto; g2.like(25, 25); assert.strictEqual(Math.round(g2.konto - k2), 2); g2.like(5, 30); assert.strictEqual(Math.round(g2.konto - k2), 3, 'Rest wird mitgezaehlt');
  const g3 = newGame(); g3.addMoney(150, 'x', null); assert.ok(g3.said.includes('milestone_100')); assert.ok(!g3.said.includes('milestone_1000'));
  g3.addMoney(5000, 'x', null); assert.ok(g3.said.includes('milestone_1000'));
  const n = g3.said.filter(x => x === 'milestone_100').length; g3.addMoney(10, 'x', null); assert.strictEqual(g3.said.filter(x => x === 'milestone_100').length, n, 'Meilenstein nur einmal');
  // Fan-Wand: Punkte fuers Mitmachen, nie fuer Geschenke
  const g4 = newGame(); g4.gift(U(51), 'Rose', 1, 3); g4.follow(U(52)); g4.share(U(52)); g4.phase = 'vote'; g4.startDecision(); g4.phase = 'vote'; g4.vote(U(53), 'A'); g4.vote(U(53), 'B');
  const th = g4.topHelpers(3); assert.deepStrictEqual(th.map(x => [x.name, x.pts]), [['User52', 6], ['User53', 1]], 'Folgen 3 + Teilen 3, Abstimmen einmal je Entscheidung');
  assert.ok(!g4.said.includes('topdonor_new'));
}

// Stille und Mini-Event (mit eigener Uhr)
{
  let t = 1000000; const clock = () => t;
  const g = newGame(c => { c.quietSec = 100; c.miniEvent = { enabled: true, firstSec: 50, everySec: [200, 200], durSec: 30, mult: 3 }; }, clock);
  g.phaseEndsAt = t + 1e9;
  t += 49000; g.tick(t); assert.ok(!g.said.includes('quiet') && !g.event);
  t += 2000; g.tick(t); assert.ok(g.event && g.said.includes('event_start'), 'Doppel-Minute startet');
  const k = g.konto; g.follow(U(61)); assert.strictEqual(Math.round(g.konto - k), 3 * g.cfg.followEuro, 'Geld zaehlt mehrfach');
  assert.strictEqual(g.snapshot().help.mult, 3);
  t += 31000; g.tick(t); assert.ok(!g.event && g.said.includes('event_end'));
  const k2 = g.konto; g.follow(U(62)); assert.strictEqual(Math.round(g.konto - k2), g.cfg.followEuro);
  t += 101000; g.tick(t); assert.ok(g.said.includes('quiet'), 'lange Stille wird angesprochen');
  const q = g.said.filter(x => x === 'quiet').length; t += 1000; g.tick(t); assert.strictEqual(g.said.filter(x => x === 'quiet').length, q, 'nicht sofort nochmal');
}

// Sprech-Planer: Wiederholungssperre ueber Neustarts, Tagesform, Aufforderungen, Begruessung
{
  const hp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-')), 'history.json');
  let t = Date.parse('2026-11-13T09:00:00'); const clock = () => t;
  const out = []; const main = freshCfg();
  const mk = () => new Speech({ maxQueue: 5, main }, m => out.push(m), rng, { historyPath: hp, clock });
  const s1 = mk(); const seenFiles = new Set();
  const nIdle = bank.idle.filter(x => !x.off).length;
  for (let i = 0; i < nIdle; i++) { const c = s1.pick('idle'); assert.ok(!seenFiles.has(c.file), 'keine Wiederholung vor Ende der Runde'); seenFiles.add(c.file); s1.markPlayed(c.file); t += 1000; }
  s1.saveHistory(); fs.writeFileSync(hp, JSON.stringify(s1.history));
  const s2 = mk();                               // Neustart: Verlauf bleibt
  const c2 = s2.pick('idle'); assert.ok(s1.history.clips[c2.file].n >= 1);
  const items = bank.idle.filter(x => !x.off); const played = items.filter(x => s2.history.clips[x.file]);
  assert.ok(played.length === items.length, 'alle aktiven gespielt'); t += 13 * 3600000;   // 13 h spaeter: Sperre vorbei
  assert.ok(items.map(x => x.file).includes(s2.pick('idle').file));
  const solo = s2.pick('dq1'); assert.ok(solo && solo.file, 'Einzelsaetze funktionieren');
  // Tagesform wechselt gegenueber dem letzten Live
  const s3 = mk(); assert.ok(['gut', 'muede', 'hungrig', 'nervoes'].includes(s3.mood));
  for (let i = 0; i < 20; i++) { const prev = s3.history.lastMood, m = s3.chooseMood(); assert.notStrictEqual(m, prev, 'Tagesform wechselt'); }
  // Begruessung nach Tageszeit
  out.length = 0; t = Date.parse('2026-11-13T07:30:00'); const s4 = mk(); s4.greet(); s4.busyUntil = 0; s4.pump(); s4.busyUntil = 0; s4.pump();
  assert.ok(out.some(m => /greet_morning/.test(m.category)) || s4.queue.some(q => q.category === 'greet_morning'), 'Guten-Morgen-Satz');
  for (const [hh, cat] of [['14:00', 'greet_day'], ['19:00', 'greet_evening'], ['23:30', 'greet_night']]) { t = Date.parse('2026-11-13T' + hh + ':00'); const s5 = mk(); s5.greet(); assert.ok([...s5.queue.map(q => q.category), ...out.map(m => m.category)].includes(cat), cat); }
  // Aufforderungen: alle Arten, nie zweimal hintereinander, Abstimmen nicht waehrend der Abstimmung
  const s6 = mk(); const kinds = []; for (let i = 0; i < 30; i++) kinds.push(s6.nextCta());
  assert.deepStrictEqual([...new Set(kinds)].sort(), ['cta_follow', 'cta_like', 'cta_share', 'cta_vote'], 'nur Folgen/Liken/Teilen/Abstimmen (cta_chat erst mit Clips), nie Geschenke');
  for (let i = 1; i < kinds.length; i++) assert.notStrictEqual(kinds[i], kinds[i - 1]);
  s6.phase = 'vote'; for (let i = 0; i < 30; i++) assert.notStrictEqual(s6.nextCta(), 'cta_vote');
  // Dauerreden-Modus aus: nichts von allein
  const s7 = mk(); main.idleMode = 'aus'; out.length = 0; t += 1e8; s7.nextIdleAt = 0; s7.nextCtaAt = 0; s7.busyUntil = 0; s7.tick(t); assert.strictEqual(out.length + s7.queue.length, 0); main.idleMode = 'normal';
  s7.tick(t); assert.ok(out.length + s7.queue.length >= 1, 'normal: spricht wieder');
}

// Steuer-Panel: Befehle, Pruefung der Eingaben, Speichern
{
  const saved = { goals: 0, settings: 0 };
  const cfgP = freshCfg(); const gm = new Game(cfgP, decisions, rng); gm.on('say', () => {});
  const sp = new Speech({ maxQueue: 5, main: cfgP }, () => {}, rng, {});
  gm.on('goals-changed', () => { saved.goals++; });
  const ctx = { game: gm, speech: sp, cfg: cfgP, persist: { goals() {}, settings() { saved.settings++; } } };
  const run = b => panel.runAction(ctx, b);
  const n0 = gm.goals.length;
  assert.ok(run({ a: 'goal.add', name: 'Test <b>Ziel</b>', cost: 77, icon: 'stern', rauswurfDelta: -3 }).ok);
  assert.strictEqual(gm.goals.length, n0 + 1); const ng = gm.goals[gm.goals.length - 2]; assert.strictEqual(ng.name, 'Test bZiel/b', 'HTML-Zeichen entfernt'); assert.ok(gm.goals[gm.goals.length - 1].final, 'neues Ziel steht vor dem Endziel');
  assert.ok(saved.goals >= 1, 'Zielliste wird gespeichert');
  for (const bad of [{ name: '', cost: 5, icon: 'stern' }, { name: 'x', cost: -5, icon: 'stern' }, { name: 'x', cost: 'abc', icon: 'stern' }, { name: 'x', cost: 5, icon: '../evil' }, { name: 'x', cost: 5, icon: 'stern', rauswurfDelta: 999 }, { name: 'x', cost: 1e12, icon: 'stern' }, { name: 'x', cost: {}, icon: 'stern' }]) assert.ok(!run(Object.assign({ a: 'goal.add' }, bad)).ok, JSON.stringify(bad));
  assert.ok(run({ a: 'goal.add', name: 'x'.repeat(500), cost: 5, icon: 'stern' }).ok); assert.ok(gm.goals[gm.goals.length - 2].name.length <= 28, 'Name gekuerzt');
  assert.ok(run({ a: 'goal.update', id: ng.id, cost: 90000000 }).ok && ng.cost === 90000000); assert.ok(!run({ a: 'goal.update', id: 'nix', cost: 5 }).ok);
  assert.ok(run({ a: 'goal.move', id: gm.goals[1].id, dir: -1 }).ok && gm.goals[0].id === 'schlafsack');
  assert.ok(run({ a: 'goal.target', id: 'webcam' }).ok && gm.goal.id === 'webcam');
  assert.ok(run({ a: 'goal.buy' }).ok && gm.bought.has('webcam') && gm.konto === 3.47, 'sofort erreichen ohne Abbuchung');
  assert.ok(run({ a: 'goal.skip' }).ok); assert.ok(run({ a: 'goal.reset' }).ok && gm.bought.size === 0);
  assert.ok(run({ a: 'goal.delete', id: ng.id }).ok && !gm.goalById(ng.id));
  assert.ok(run({ a: 'konto.set', v: 5000 }).ok && gm.konto === 5000); assert.ok(run({ a: 'konto.add', v: 1000 }).ok && gm.konto >= 6000 - 20000);
  assert.ok(!run({ a: 'konto.set', v: -1 }).ok && !run({ a: 'konto.set', v: 'x' }).ok && !run({ a: 'konto.set', v: 1e12 }).ok);
  assert.ok(run({ a: 'rauswurf.set', v: 55 }).ok && gm.rauswurf === 55); assert.ok(!run({ a: 'rauswurf.set', v: 101 }).ok);
  assert.ok(run({ a: 'setting.set', key: 'voteSec', v: 50 }).ok && cfgP.decision.voteSec === 50 && saved.settings === 1);
  assert.ok(run({ a: 'setting.set', key: 'followEuro', v: 5 }).ok && cfgP.followEuro === 5);
  assert.ok(run({ a: 'setting.set', key: 'idleMode', v: 'viel' }).ok && cfgP.idleMode === 'viel');
  for (const [k, v] of [['voteSec', 1], ['voteSec', 'abc'], ['idleMode', 'laut'], ['helpPanel', 'ja'], ['port', 1], ['__proto__', 1], ['followEuro', -1], ['likePer', 0]]) assert.ok(!run({ a: 'setting.set', key: k, v }).ok, k);
  assert.ok(run({ a: 'setting.set', key: 'helpPanel', v: false }).ok && gm.snapshot().help.enabled === false);
  assert.ok(run({ a: 'mood.set', v: 'muede' }).ok && sp.mood === 'muede'); assert.ok(!run({ a: 'mood.set', v: 'wuetend' }).ok);
  assert.ok(run({ a: 'say', category: 'cta_follow' }).ok); assert.ok(!run({ a: 'say', category: 'dq1' }).ok); assert.ok(!run({ a: 'say', category: '../x' }).ok);
  gm.phase = 'pause'; assert.ok(run({ a: 'decision.start' }).ok && gm.phase === 'announce'); assert.ok(run({ a: 'decision.skip' }).ok && gm.decision === null);
  assert.ok(run({ a: 'event.start' }).ok && gm.event && !run({ a: 'event.start' }).ok);
  assert.ok(run({ a: 'round.gameover' }).ok && gm.phase === 'gameover'); const rd = gm.round; assert.ok(run({ a: 'round.new' }).ok && gm.round === rd + 1);
  assert.ok(!run({ a: 'tu.was' }).ok && !run(null).ok && !run({}).ok);
  assert.strictEqual(panel.panelState(ctx).goals.length, gm.goals.length);
  // Einstellungen: Datei-Rundlauf mit Pruefung
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-s-')); fs.copyFileSync(path.join(__dirname, '..', 'config.json'), path.join(dir, 'config.json')); fs.copyFileSync(path.join(__dirname, '..', 'goals.json'), path.join(dir, 'goals.json'));
  const c1 = store.loadConfig(dir); c1.shareEuro = 25; c1.decision.voteSec = 44; store.saveSettings(c1, dir); const c2 = store.loadConfig(dir); assert.strictEqual(c2.shareEuro, 25); assert.strictEqual(c2.decision.voteSec, 44);
  fs.writeFileSync(path.join(dir, 'data', 'settings.json'), JSON.stringify({ shareEuro: 'boese', voteSec: 99999, followEuro: 7 })); const c3 = store.loadConfig(dir); assert.strictEqual(c3.shareEuro, 10); assert.strictEqual(c3.followEuro, 7); assert.strictEqual(c3.decision.voteSec, 35, 'kaputte Werte werden ignoriert');
  store.saveGoals(c3.goals.slice(0, 3), dir); assert.strictEqual(store.loadConfig(dir).goals.length, 3);
}

// Zugriffsschutz: nur localhost
{
  const req = (addr, headers) => ({ socket: { remoteAddress: addr }, headers: Object.assign({ host: 'localhost:3002' }, headers || {}) });
  assert.ok(panel.isLocalRequest(req('127.0.0.1'))); assert.ok(panel.isLocalRequest(req('::1', { host: '[::1]:3002' }))); assert.ok(panel.isLocalRequest(req('::ffff:127.0.0.1', { host: '127.0.0.1:3002', origin: 'http://localhost:3002' })));
  assert.ok(!panel.isLocalRequest(req('192.168.1.20')), 'fremde Adresse'); assert.ok(!panel.isLocalRequest(req('10.0.0.5', { host: 'localhost:3002' })));
  assert.ok(!panel.isLocalRequest(req('127.0.0.1', { host: 'evil.example.com' })), 'DNS-Rebinding'); assert.ok(!panel.isLocalRequest(req('127.0.0.1', { origin: 'https://evil.example.com' })), 'fremde Webseite');
  assert.ok(!panel.isLocalRequest(req('127.0.0.1', { 'x-forwarded-for': '8.8.8.8' })), 'Proxy'); assert.ok(!panel.isLocalRequest(req('127.0.0.1', { origin: 'null' })));
  assert.ok(!panel.isLocalRequest({ socket: {}, headers: {} }));
}
console.log('v1.11: Ziele, Wunschliste, Aufforderungen, Verlauf, Panel, Zugriffsschutz: ok');

{ const gr = new Game(Object.assign({}, cfg, { dankProEinheit: 100, dankMax: 1000 }), decisions, rng); const adds = []; const orig = gr.addMoney.bind(gr); gr.addMoney = (a, l, u) => { adds.push([a, l]); return orig(a, l, u); };
  gr.gift(U(5), 'Rose', 1, 1); assert.strictEqual(adds[0][0], 100, '1 Einheit = 100 Spiel-EUR (still)'); assert.strictEqual(adds[0][1], null, 'nicht im Kontoauszug');
  gr.gift(U(6), 'x', 5000, 1); assert.strictEqual(adds[1][0], 1000, 'Deckel dankMax'); }
