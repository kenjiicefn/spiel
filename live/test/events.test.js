'use strict';
// Tests fuer v1.12: Zufalls-Events, Challenges, Mini-Spiele, Geschenk-Stufen, Pause bei Abstimmung, Panel.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Game } = require('../game');
const store = require('../store');
const panel = require('../panel');
const ex = require('../events');
const rules = require('../rules');
const decisions = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions.json'), 'utf8'));
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'clips', 'lines.json'), 'utf8'));
let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const U = n => ({ id: 'u' + n, name: 'User' + n });

let T = 1700000000000;
const clock = () => T;
function mk(mod) {
  const c = store.loadConfig(); c.calm = false; c.zufallsEvents.enabled = c.challenges.enabled = c.miniSpiele.enabled = c.giftFx.enabled = true; c.giftFx.scale = 1;   // unabhaengig von data/settings.json
  if (mod) mod(c);
  const g = new Game(c, decisions, rng, clock);
  g.said = []; g.on('say', e => g.said.push(e));
  g.fx = []; g.on('dankfx', f => g.fx.push(f));
  return g;
}
const cats = g => g.said.map(s => s.category);
const advance = (g, ms) => { T += ms; g.tick(T); };

// ---------- Definitionen ----------
{
  const c = store.loadConfig();
  assert.ok(c.eventDefs.length >= 27, 'mindestens 27 Events (17 + 10 neue)');
  assert.ok(c.challengeDefs.length >= 14 && c.minigameDefs.length >= 6, 'mehr Challenges und Mini-Spiele');
  for (const t of ['riddle', 'poll', 'guess']) assert.ok(c.minigameDefs.some(m => m.type === t), 'Mini-Spiel-Art ' + t);
  assert.ok(c.challengeDefs.every(d => ['likes', 'chat', 'chatters', 'follows', 'shares'].includes(d.type)), 'Challenges nur Likes, Chat, Follower, Teilen, Chatter');
  for (const d of c.eventDefs) {
    assert.ok(d.title && d.text && d.icon && d.durSec >= 3 && d.weight >= 0, d.id);
    assert.ok(ex.ANIMS.includes(d.anim) && ex.SOUNDS.includes(d.sound), 'Animation/Ton ' + d.id);
    const chain = ['ev_' + d.id, d.say.category, d.say.fallback].filter(Boolean);
    assert.ok(chain.some(k => (bank[k] || []).some(x => x.voice === d.say.who)), 'vorhandener Sprachclip fuer ' + d.id);
    assert.ok(!rules.find(d.title + ' ' + d.text) && !rules.findGamble(d.title + ' ' + d.text), 'keine verbotenen Woerter ' + d.id);
  }
  for (const d of [...c.challengeDefs, ...c.minigameDefs]) { const t = [d.title, d.hint, d.prompt, ...(d.words || []), ...(d.items || []).flatMap(x => [x.q, x.a])].join(' | '); assert.ok(!rules.find(t) && !rules.findGamble(t), 'keine verbotenen Woerter ' + d.id); }
  for (const k of ['events.json', 'challenges.json', 'minigames.json']) {
    const ids = JSON.parse(fs.readFileSync(path.join(__dirname, '..', k), 'utf8')).map(x => x.id);
    assert.strictEqual(new Set(ids).size, ids.length, 'IDs eindeutig in ' + k);
  }
  // Pruefung verwirft Kaputtes und Aufrufe zu Geschenken
  assert.ok(typeof ex.checkEvent({ id: 'x', title: 'Schenkt Max was', text: 'bla' }) === 'string', 'Geschenk-Wort im Event');
  assert.ok(typeof ex.checkChallenge({ id: 'x', type: 'likes', title: '100 Rosen schicken', target: 100 }) === 'string', 'Rosen-Aufruf');
  assert.ok(typeof ex.checkChallenge({ id: 'x', type: 'gifts', title: 'Geld', target: 1 }) === 'string', 'Art "gifts" gibt es nicht');
  assert.ok(typeof ex.checkChallenge({ id: 'x', type: 'likes', title: '100 Likes', hint: 'Sendet ein Geschenk!', target: 100 }) === 'string');
  assert.ok(typeof ex.checkMini({ id: 'x', type: 'word', title: 'Wort', words: ['GESCHENK'] }) === 'string', 'Wort-Spiel mit Geschenk-Wort');
  assert.ok(typeof ex.checkMini({ id: 'BAD ID', type: 'coin', title: 'x' }) === 'string');
  assert.ok(typeof ex.checkEvent({ id: 'x', title: '', text: 'x' }) === 'string');
  const e1 = ex.checkEvent({ id: 'ok-1', title: 'A<b>', text: 'T', durSec: 999, weight: -5, anim: 'xx', sound: 'xx', effect: { rauswurf: 500, konto: 'abc' } });
  assert.ok(e1.ok && e1.def.durSec === 20 && e1.def.weight === 0 && e1.def.anim === 'sparkle' && !/[<>]/.test(e1.def.title) && e1.def.effect.rauswurf === 100);
  // kaputte Datei
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-e-'));
  fs.writeFileSync(path.join(dir, 'events.json'), '{kaputt'); fs.writeFileSync(path.join(dir, 'challenges.json'), JSON.stringify([{ id: 'a', type: 'likes', title: 'T', target: 5 }, { id: 'a', type: 'likes', title: 'T', target: 5 }, { id: 'b', type: 'nix', title: 'x' }]));
  const warns = []; const d = ex.loadDefs(dir, m => warns.push(m));
  assert.strictEqual(d.events.length, 0); assert.strictEqual(d.challenges.length, 1); assert.ok(warns.length >= 3);
}

// ---------- Zufalls-Events ----------
{
  const g = mk(); g.setKonto(1000); g.rauswurf = 40;
  const r = g.dir.startEvent('fund-gebuesch', { manual: true });
  assert.ok(r.ok && g.konto > 1000, 'Fund: Geld');
  const s = g.snapshot(); assert.strictEqual(s.zevent.id, 'fund-gebuesch'); assert.ok(s.zevent.delta.konto >= 25);
  assert.ok(cats(g).includes('ev_fund-gebuesch') && g.said.at(-1).fallback.includes('outcome_good'), 'Sprachclip mit Rueckfall-Kategorien');
  assert.ok(!g.dir.startEvent('polizei', { manual: true }).ok, 'nur ein Event gleichzeitig');
  advance(g, 8000); assert.strictEqual(g.snapshot().zevent, null, 'Event endet');
  g.dir.startEvent('polizei', { manual: true }); assert.strictEqual(g.rauswurf, 48); advance(g, 9000);
  g.rauswurf = 97; g.dir.startEvent('polizei', { manual: true }); assert.strictEqual(g.rauswurf, 99, 'Event loest nie Game Over aus'); assert.notStrictEqual(g.phase, 'gameover'); advance(g, 9000);
  g.rauswurf = 1; g.dir.startEvent('musiker', { manual: true }); assert.strictEqual(g.rauswurf, 0); advance(g, 9000);
  g.setKonto(3); g.dir.startEvent('taube', { manual: true }); assert.ok(g.konto >= 0 && g.konto < 3.5, 'Verlust nie unter 0'); advance(g, 9000);
  g.setKonto(500); const k0 = g.konto; g.dir.startEvent('ordnungsamt', { manual: true }); assert.ok(g.konto < k0 && g.konto >= k0 - 100); advance(g, 9000);
  assert.ok(!g.dir.startEvent('gibtsnicht', { manual: true }).ok);
  // Mama-Event spricht mit Mama-Stimme
  g.dir.startEvent('mama-anruf', { manual: true }); assert.strictEqual(g.said.at(-1).who, 'mama'); advance(g, 9000);
  // Gewichtung: Auswahl ohne ID nimmt nur Events mit Gewicht, wiederholt nicht dasselbe direkt
  const picks = []; for (let i = 0; i < 12; i++) { const rr = g.dir.startEvent(null, { manual: true }); assert.ok(rr.ok); picks.push(rr.id); advance(g, 9000); }
  assert.ok(new Set(picks).size >= 6, 'Abwechslung'); for (let i = 1; i < picks.length; i++) assert.notStrictEqual(picks[i], picks[i - 1]);
  // Ruhiger Modus: manuell gesperrt
  const gc = mk(c => { c.calm = true }); assert.ok(!gc.dir.startEvent('regen', { manual: true }).ok && !gc.dir.startChallenge(null, { manual: true }).ok && !gc.dir.startMini(null, { manual: true }).ok);
}

// ---------- Zeitplan: Events nur in Pause/Ergebnis, Abstand 3-6 Minuten, an/aus ----------
{
  const g = mk(c => { c.zufallsEvents.firstSec = 60; c.zufallsEvents.minMin = 3; c.zufallsEvents.maxMin = 6; c.challenges.enabled = false; c.miniSpiele.enabled = false; });
  const starts = [];
  g.on('state', () => { const e = g.dir.ev; if (e && !starts.includes(e.seq)) starts.push(e.seq); });
  let t0 = T, ticks = 0, times = [];
  g.phase = 'pause'; g.phaseEndsAt = Infinity;
  for (let i = 0; i < 3600; i++) { T += 1000; g.tick(T); if (g.dir.ev && !times.includes(g.dir.ev.seq)) times.push(g.dir.ev.seq, ...[]); g.phaseEndsAt = Infinity; }
  assert.ok(g.dir.seq >= 8 && g.dir.seq <= 14, 'in einer Stunde 8-14 Events, waren: ' + g.dir.seq);
  // waehrend Abstimmung kein automatischer Start
  const g2 = mk(c => { c.zufallsEvents.firstSec = 10; c.challenges.enabled = false; c.miniSpiele.enabled = false; });
  g2.phase = 'vote'; g2.phaseEndsAt = Infinity; for (let i = 0; i < 60; i++) { T += 1000; g2.tick(T); }
  assert.strictEqual(g2.dir.seq, 0, 'kein Event waehrend der Abstimmung'); g2.phase = 'pause'; T += 1000; g2.tick(T); T += 1000; g2.tick(T); assert.strictEqual(g2.dir.seq, 1, 'danach schon');
  // Aus: nichts, wieder an: kommt (neu geplant)
  const g3 = mk(c => { c.zufallsEvents.firstSec = 10; c.zufallsEvents.enabled = false; c.challenges.enabled = false; c.miniSpiele.enabled = false; });
  g3.phase = 'pause'; g3.phaseEndsAt = Infinity; for (let i = 0; i < 600; i++) { T += 1000; g3.tick(T); } assert.strictEqual(g3.dir.seq, 0);
  g3.cfg.zufallsEvents.enabled = true; for (let i = 0; i < 30; i++) { T += 1000; g3.tick(T); } assert.ok(g3.dir.seq >= 1);
  // Ruhiger Modus: gar nichts automatisch
  const g4 = mk(c => { c.calm = true; c.zufallsEvents.firstSec = 5; c.challenges.firstSec = 5; c.miniSpiele.firstSec = 5; });
  g4.phase = 'pause'; g4.phaseEndsAt = Infinity; for (let i = 0; i < 900; i++) { T += 1000; g4.tick(T); } assert.strictEqual(g4.dir.seq, 0);
  // Naechste Abstimmung wartet, bis ein grosses Event vorbei ist (hoechstens 20 s)
  const g5 = mk(); g5.phase = 'pause'; g5.phaseEndsAt = T + 1000; g5.dir.startEvent('regen', { manual: true });
  advance(g5, 2000); assert.strictEqual(g5.phase, 'pause', 'Abstimmung wartet'); advance(g5, 8000); advance(g5, 2000); assert.strictEqual(g5.phase, 'announce', 'danach geht es weiter');
}

// ---------- Challenges ----------
{
  const g = mk(); g.setKonto(100000); g.rauswurf = 50;
  assert.ok(g.dir.startChallenge('likes300', { manual: true }).ok);
  assert.ok(!g.dir.startChallenge('likes150', { manual: true }).ok && !g.dir.startMini(null, { manual: true }).ok, 'eine Aktivitaet gleichzeitig');
  g.like(100, 100); assert.strictEqual(g.snapshot().challenge.progress, 100); advance(g, 1000);
  g.like(200, 300); let c = g.snapshot().challenge;
  assert.strictEqual(c.state, 'done'); assert.strictEqual(c.ok, true); assert.ok(g.konto > 100000 + 300 + 40 && g.rauswurf === 47, 'Belohnung: Geld und weniger Rauswurf'); assert.ok(cats(g).includes('challenge_ok') && g.said.find(x => x.category === 'challenge_ok').fallback === 'outcome_good', 'neue Kategorie mit Rueckfall auf vorhandene');
  assert.ok(g.feed.some(f => /Challenge geschafft/.test(f.label)));
  advance(g, 8000); assert.strictEqual(g.snapshot().challenge, null, 'Anzeige verschwindet');
  // Misserfolg: kleine Strafe
  g.setKonto(100000); g.rauswurf = 50; g.dir.startChallenge('likes300', { manual: true }); g.like(10, 310); advance(g, 91000);
  c = g.snapshot().challenge; assert.strictEqual(c.state, 'done'); assert.strictEqual(c.ok, false); assert.ok(g.konto < 100010 && g.konto >= 100010 - 100 && g.rauswurf === 52, 'Strafe klein'); assert.ok(cats(g).includes('challenge_fail'));
  advance(g, 8000);
  // Chat: eine Nachricht je Person alle 2 s, auch A/B-Stimmen zaehlen als Chat
  g.dir.startChallenge('chat20', { manual: true });
  for (let i = 0; i < 5; i++) g.chat(U(1), 'hallo'); assert.strictEqual(g.snapshot().challenge.progress, 1, 'Spam zaehlt nicht');
  for (let i = 2; i <= 6; i++) g.chat(U(i), i % 2 ? 'A' : 'hi'); assert.strictEqual(g.snapshot().challenge.progress, 6);
  advance(g, 3000); g.chat(U(1), 'nochmal'); assert.strictEqual(g.snapshot().challenge.progress, 7);
  for (let i = 10; i < 30; i++) g.chat(U(i), 'x'); assert.strictEqual(g.snapshot().challenge.ok, true);
  advance(g, 8000);
  // verschiedene Leute
  g.dir.startChallenge('leute10', { manual: true });
  for (let r = 0; r < 3; r++) { for (let i = 1; i <= 4; i++) g.chat(U(i), 'a1'); advance(g, 2500); } assert.strictEqual(g.snapshot().challenge.progress, 4, 'jede Person nur einmal');
  for (let i = 5; i <= 10; i++) g.chat(U(i), 'hi'); assert.strictEqual(g.snapshot().challenge.ok, true); advance(g, 8000);
  // Follower, Teilen; Likes zaehlen nicht fuer andere Arten
  g.dir.startChallenge('follow5', { manual: true }); g.like(500, 800); g.share(U(1)); for (let i = 0; i < 4; i++) g.follow(U(i)); assert.strictEqual(g.snapshot().challenge.progress, 4); g.follow(U(9)); assert.strictEqual(g.snapshot().challenge.ok, true); advance(g, 8000);
  g.dir.startChallenge('teilen3', { manual: true }); for (let i = 0; i < 3; i++) g.share(U(i)); assert.strictEqual(g.snapshot().challenge.ok, true); advance(g, 8000);
  // Geschenke zaehlen nie fuer eine Challenge
  g.dir.startChallenge('likes150', { manual: true }); g.gift(U(1), 'Rose', 1, 1000); assert.strictEqual(g.snapshot().challenge.progress, 0); g.dir.stopChallenge();
  // Belohnung kauft Ziele wie normales Geld
  const g2 = mk(); g2.setKonto(3.47); g2.dir.startChallenge('likes150', { manual: true }); g2.like(150, 150); assert.ok(g2.konto > 0);
}

// ---------- Mini-Spiele ----------
{
  // Muenzwurf
  const g = mk(); g.phase = 'pause'; g.phaseEndsAt = Infinity; g.setKonto(1000);
  assert.ok(g.dir.startMini('muenzwurf', { manual: true }).ok);
  assert.deepStrictEqual(g.chat(U(1), 'Kopf'), { game: true, vote: null }); g.chat(U(2), 'zahl!'); g.chat(U(3), 'KOPF'); g.chat(U(2), 'kopf');   // zweiter Tipp zaehlt nicht
  const r0 = g.chat(U(4), 'hallo Max'); assert.strictEqual(r0.game, false);
  let m = g.snapshot().mini; assert.strictEqual(m.players, 3); assert.deepStrictEqual(m.counts, { KOPF: 2, ZAHL: 1 }); assert.strictEqual(m.result, null);
  assert.ok(!JSON.stringify(m).includes('secret'));
  advance(g, 31000); m = g.snapshot().mini; assert.strictEqual(m.state, 'result');
  assert.ok(m.result.winner && ['User1', 'User2', 'User3'].includes(m.result.winner.name) && /Es fiel (KOPF|ZAHL)/.test(m.result.info));
  assert.ok(g.konto > 1000, 'Gewinner bekommt Spielgeld'); assert.strictEqual(g.snapshot().honor.wins, 1); assert.ok(g.feed.some(f => /Mini-Spiel: User/.test(f.label)));
  assert.ok(g.topHelpers(3).length && g.topHelpers(3)[0].pts >= 5, 'Mini-Spiel-Sieg gibt Punkte auf der Fan-Wand (5 + 1 fuers Mitmachen)');
  advance(g, 10000); assert.strictEqual(g.snapshot().mini, null);
  // Zahlenraten: "1" und "2" sind hier Tipps, keine A/B-Stimmen
  g.dir.startMini('zahlenraten', { manual: true });
  assert.deepStrictEqual(g.chat(U(1), '1'), { game: true, vote: null }); g.chat(U(2), '2'); g.chat(U(3), '10!'); g.chat(U(4), '11'); g.chat(U(5), 'A');
  assert.strictEqual(g.snapshot().mini.players, 3); assert.strictEqual(Object.keys(g.pending).length, 1, 'nur das echte A zaehlt als Stimme');
  g.dir.mini.secret = 3; advance(g, 36000); m = g.snapshot().mini;
  assert.strictEqual(m.result.winner.name, 'User2', 'naechste Zahl gewinnt'); assert.ok(/Gesucht war die 3/.test(m.result.info));
  advance(g, 10000);
  g.dir.startMini('zahlenraten', { manual: true }); g.chat(U(7), '4'); g.dir.mini.secret = 4; advance(g, 36000); assert.strictEqual(g.snapshot().mini.result.winner.name, 'User7'); advance(g, 10000);
  // Schnelltipp: erster mit dem richtigen Wort gewinnt sofort, Name wird bereinigt, Chattext bleibt aus dem Zustand
  g.dir.startMini('schnelltipp', { manual: true }); const w = g.dir.mini.word; assert.ok(w.length >= 3);
  assert.ok(!g.chat(U(1), 'falsch').game); g.chat({ id: 'n1', name: '<b>Evil"Name\u0007</b> mit sehr sehr sehr langem Namen' }, ' ' + w.toLowerCase() + '! ');
  m = g.snapshot().mini; assert.strictEqual(m.state, 'result'); assert.ok(!/[<>"\u0007]/.test(m.result.winner.name) && m.result.winner.name.length <= 28, 'Name bereinigt: ' + m.result.winner.name);
  assert.ok(!JSON.stringify(g.snapshot()).includes('falsch'), 'kein Chattext im Zustand'); advance(g, 10000);
  // niemand macht mit / niemand richtig
  g.dir.startMini('schnelltipp', { manual: true }); advance(g, 31000); assert.strictEqual(g.snapshot().mini.result.winner, null); assert.ok(cats(g).includes('quiet')); advance(g, 10000);
}

// ---------- Mini-Spiele pausieren bei Abstimmung, A/B-Erkennung bleibt ----------
{
  const g = mk(); g.phase = 'pause'; g.phaseEndsAt = T + 100000; g.dir.startMini('zahlenraten', { manual: true });
  const end0 = g.dir.mini.endsAt;
  advance(g, 10000); assert.strictEqual(g.dir.mini.endsAt, end0, 'ohne Abstimmung laeuft die Uhr');
  g.startDecision(); g.phase = 'vote'; g.phaseEndsAt = T + 100000;
  advance(g, 1000); assert.strictEqual(g.snapshot().mini.paused, true);
  const left = g.snapshot().mini.left; advance(g, 30000); assert.strictEqual(g.snapshot().mini.state, 'open', 'laeuft nicht ab'); assert.ok(Math.abs(g.snapshot().mini.left - left) <= 1000, 'Restzeit steht still');
  // in der Abstimmung ist "1" eine Stimme fuer A und kein Tipp
  assert.deepStrictEqual(g.chat(U(1), '1'), { game: false, vote: 'A' }); assert.deepStrictEqual(g.chat(U(2), 'B'), { game: false, vote: 'B' });
  assert.strictEqual(g.snapshot().mini.players, 0); assert.strictEqual(g.snapshot().decision.votesA, 1); assert.strictEqual(g.snapshot().decision.votesB, 1);
  // nach der Abstimmung geht es weiter
  g.phase = 'pause'; advance(g, 1000); assert.strictEqual(g.snapshot().mini.paused, false); assert.deepStrictEqual(g.chat(U(3), '5'), { game: true, vote: null }); advance(g, 40000); assert.strictEqual(g.snapshot().mini.state, 'result');
  // Mini-Spiele starten nicht von selbst waehrend der Abstimmung
  const g2 = mk(c => { c.miniSpiele.firstSec = 5; c.zufallsEvents.enabled = false; c.challenges.enabled = false; }); g2.phase = 'vote'; g2.phaseEndsAt = Infinity;
  for (let i = 0; i < 120; i++) { T += 1000; g2.tick(T); } assert.strictEqual(g2.dir.seq, 0); g2.phase = 'pause'; T += 1000; g2.tick(T); T += 1000; g2.tick(T); assert.ok(!g2.dir.mini, 'nicht in der kurzen Pause vor der naechsten Abstimmung'); g2.phase = 'result'; g2.phaseEndsAt = Infinity; T += 1000; g2.tick(T); assert.ok(g2.dir.mini, 'nach der Abstimmung (Ergebnis-Phase)');
  // Abstimmungen anhalten (Panel): die Pause bleibt, bis fortgesetzt wird
  const g6 = mk(c => { c.zufallsEvents.enabled = false; c.challenges.enabled = false; c.miniSpiele.enabled = false; }); g6.holdDecision(true); g6.phase = 'pause'; for (let i = 0; i < 30; i++) { advance(g6, 1000); } assert.strictEqual(g6.phase, 'pause'); assert.strictEqual(g6.snapshot().holdDecisions, true); g6.holdDecision(false); advance(g6, 2000); assert.strictEqual(g6.phase, 'announce');
  // Abstimmung laeuft unveraendert: normale A/B-Entscheidung mit gleichzeitiger Challenge
  const g3 = mk(); g3.dir.startChallenge('chat20', { manual: true }); g3.startDecision(); g3.phase = 'vote';
  g3.chat(U(1), 'A'); g3.chat(U(2), 'Option b'); g3.chat(U(3), 'hallo'); assert.strictEqual(g3.snapshot().decision.votesA + g3.snapshot().decision.votesB, 2); assert.strictEqual(g3.snapshot().challenge.progress, 3);
  // parseVote ist unveraendert (Stichprobe)
  for (const [t, r] of [['A', 'A'], ['1', 'A'], ['2', 'B'], ['kopf', null], ['zahl', null], ['7', null], ['A oder B', null], ['Team B 🔥', 'B']]) assert.strictEqual(g3.parseVote(t), r, t);
  // Neue Runde raeumt auf
  g3.dir.startMini('muenzwurf', { manual: true }); g3.newRound(); assert.strictEqual(g3.snapshot().mini, null); assert.strictEqual(g3.snapshot().challenge, null);
}

// ---------- Ehrenplatz: meiste Siege ----------
{
  const g = mk(); g.phase = 'pause'; g.phaseEndsAt = Infinity;
  for (const n of [1, 2, 2]) { g.dir.startMini('zahlenraten', { manual: true }); g.chat(U(n), '5'); g.dir.mini.secret = 5; advance(g, 40000); advance(g, 10000); }
  assert.deepStrictEqual(g.snapshot().honor, { name: 'User2', wins: 2 });
}

// ---------- Dank-Stufen ----------
{
  const g = mk();
  const tier = (d, n = 1, name = 'Rose') => { g.fx.length = 0; g.gift(U(1), name, d, n); return g.fx[0]; };
  assert.strictEqual(tier(1).tierName, 'klein'); assert.strictEqual(tier(9).tierName, 'klein'); assert.strictEqual(tier(10).tierName, 'mittel'); assert.strictEqual(tier(99).tierName, 'mittel');
  assert.strictEqual(tier(100).tierName, 'groß'); assert.strictEqual(tier(499).tierName, 'groß'); assert.strictEqual(tier(500).tierName, 'riesig'); assert.strictEqual(tier(1, 600).tierName, 'riesig', 'Serie zaehlt mit');
  const f = tier(29, 1, 'Löwe'); assert.ok(f.name === 'User1' && f.scale === 1 && !('gift' in f) && !('amount' in f) && !('diamonds' in f), 'nur Name und Stufe, kein Geschenk-Name, kein Wert');
  assert.ok(cats(g).includes('gift_big') || cats(g).includes('gift_small'), 'Max reagiert mit vorhandenem Clip');
  g.cfg.giftFx.scale = 1.5; assert.strictEqual(tier(1).scale, 1.5); g.cfg.giftFx.scale = 99; assert.strictEqual(tier(1).scale, 3);
  g.cfg.giftFx.enabled = false; assert.strictEqual(tier(1), undefined); g.cfg.giftFx.enabled = true;
  g.cfg.calm = true; assert.strictEqual(tier(500), undefined, 'Ruhiger Modus: keine Effekte'); assert.ok(g.thx === undefined); g.cfg.calm = false;
  g.cfg.giftFx.tiers = [1, 5, 20, 50]; assert.strictEqual(tier(20).tierName, 'groß'); g.cfg.giftFx.tiers = [1, 10, 100, 500];
  const f2 = tier(1, 1, 'Rose'); const f3 = (g.fx.length = 0, g.gift({ id: 'z', name: '<script>x</script>' }, 'Rose', 1, 1), g.fx[0]); assert.ok(!/[<>]/.test(f3.name));
}

// ---------- Panel ----------
{
  const c = store.loadConfig(); const gm = new Game(c, decisions, rng, clock); gm.on('say', () => {});
  const saved = { settings: 0 }; const sp = { bank, enqueue() {}, mood: 'gut', moodLabel: () => 'x' };
  const ctx = { game: gm, speech: sp, cfg: c, persist: { goals() {}, settings() { saved.settings++; } } };
  const run = b => panel.runAction(ctx, b);
  assert.ok(run({ a: 'zevent.start', id: 'regen' }).ok && gm.dir.ev.def.id === 'regen'); assert.ok(!run({ a: 'zevent.start' }).ok); advance(gm, 9000);
  assert.ok(run({ a: 'zevent.start' }).ok); advance(gm, 9000);
  assert.ok(!run({ a: 'zevent.start', id: '../x' }).ok);
  assert.ok(run({ a: 'decision.hold', v: 1 }).ok && gm.holdDecisions); assert.ok(run({ a: 'decision.hold', v: 0 }).ok && !gm.holdDecisions);
  assert.ok(run({ a: 'challenge.start', id: 'chat20' }).ok && gm.dir.ch); assert.ok(!run({ a: 'mini.start' }).ok); assert.ok(run({ a: 'challenge.stop' }).ok && !gm.dir.ch); assert.ok(!run({ a: 'challenge.stop' }).ok);
  assert.ok(run({ a: 'mini.start', id: 'muenzwurf' }).ok && gm.dir.mini); assert.ok(run({ a: 'mini.stop' }).ok);
  for (const [k, v] of [['eventsOn', false], ['challengesOn', false], ['miniOn', false], ['dankFxOn', false], ['calm', true], ['eventMinMin', 2], ['eventMaxMin', 8], ['dankFxScale', 1.5]]) assert.ok(run({ a: 'setting.set', key: k, v }).ok, k);
  assert.strictEqual(c.zufallsEvents.enabled, false); assert.strictEqual(c.calm, true); assert.strictEqual(c.giftFx.scale, 1.5); assert.strictEqual(c.zufallsEvents.minMin, 2);
  assert.ok(!run({ a: 'zevent.start' }).ok, 'ruhiger Modus sperrt');
  for (const [k, v] of [['eventMinMin', 0], ['eventMinMin', 'x'], ['dankFxScale', 10], ['calm', 'ja'], ['eventsOn', 1]]) assert.ok(!run({ a: 'setting.set', key: k, v }).ok, k);
  const ps = panel.panelState(ctx); assert.ok(ps.lists.events.length >= 12 && ps.lists.challenges.length >= 6 && ps.lists.minis.length >= 3); assert.strictEqual(ps.settings.calm, true);
  // Einstellungen: Rundlauf Datei
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-v12-'));
  for (const f of ['config.json', 'goals.json', 'events.json', 'challenges.json', 'minigames.json']) fs.copyFileSync(path.join(__dirname, '..', f), path.join(dir, f));
  const c1 = store.loadConfig(dir); c1.zufallsEvents.enabled = false; c1.zufallsEvents.maxMin = 9; c1.giftFx.scale = 2; c1.calm = true; store.saveSettings(c1, dir);
  const c2 = store.loadConfig(dir); assert.strictEqual(c2.zufallsEvents.enabled, false); assert.strictEqual(c2.zufallsEvents.maxMin, 9); assert.strictEqual(c2.giftFx.scale, 2); assert.strictEqual(c2.calm, true);
  // alte config.json ohne neue Abschnitte: Standardwerte
  const old = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')); for (const k of ['zufallsEvents', 'challenges', 'miniSpiele', 'giftFx', 'calm']) delete old[k];
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(old)); fs.rmSync(path.join(dir, 'data'), { recursive: true });
  const c3 = store.loadConfig(dir); assert.strictEqual(c3.zufallsEvents.enabled, true); assert.deepStrictEqual(c3.giftFx.tiers, [1, 10, 100, 500]); assert.strictEqual(c3.calm, false);
}
console.log('v1.12: Events, Challenges, Mini-Spiele, Pause bei Abstimmung, Geschenk-Stufen, Panel: ok');
