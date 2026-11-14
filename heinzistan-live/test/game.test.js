import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseVote, VoteBox, cleanText } from '../lib/votes.js';
import { Game, cleanName } from '../lib/game.js';
import { Show } from '../lib/show.js';
import { SpeechPlanner } from '../lib/speech.js';
import { giftInfo, normUser, chatText, likeInfo, Dedupe, retryDelaySec, explainConnectError } from '../lib/tiktok.js';

const cfg = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url)));
const decisions = JSON.parse(fs.readFileSync(new URL('../data/decisions.json', import.meta.url)));
const allLines = JSON.parse(fs.readFileSync(new URL('../public/voices/lines.json', import.meta.url)));
const lines = allLines.filter(l => !l.off);
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const U = (id, name = 'User' + id) => ({ id: String(id), name });

// ---------- Abstimmung ----------
test('Stimmen erkennen: Varianten, Emojis, unsichtbare Zeichen', () => {
  for (const t of ['a', 'A', 'a!', ' A ', 'Option a', 'option A!!', '1', '🔥 A 🔥', '\u200Ba\u200B', 'aaa', 'ich bin für a', '\uFEFFA\u2060', '🅰️', 'Ａ']) assert.equal(parseVote(t), 0, t);
  for (const t of ['b', 'B!', 'Option b', '2', 'bbbb', '💚B💚', 'B.', '🅱️', 'Nummer 2']) assert.equal(parseVote(t), 1, t);
  for (const t of ['hallo', 'abc', 'ab', 'c', '3', 'alles gut', 'ba', '', null, 'a b', 'a oder b?', 'aber', 'bin 12']) assert.equal(parseVote(t), null, String(t));
});

test('JEDE Nachricht wird geprüft: A oder B irgendwo im Satz zählt', () => {
  for (const t of ['ich nehme A', 'definitiv a!!', '@Lena a bitte', 'A weil Döner', 'leute nehmt alle A 🔥', 'ganz klar: a']) assert.equal(parseVote(t), 0, t);
  for (const t of ['ich bin für B', 'b natürlich', 'nein B!!!', 'safe b', 'B B B', 'los B']) assert.equal(parseVote(t), 1, t);
  // Stichwort irgendwo im Satz
  const opts = [{ keywords: ['verhandeln'] }, { keywords: ['ablehnen', 'nein'] }];
  assert.equal(parseVote('ich würde verhandeln', opts), 0);
  assert.equal(parseVote('auf jeden fall ablehnen!', opts), 1);
  assert.equal(parseVote('verhandeln oder ablehnen?', opts), null, 'beide genannt → nicht eindeutig');
  assert.equal(parseVote('a, nein doch b', opts), null);
});

test('Stichwort der Option zählt als Stimme', () => {
  const opts = [{ keywords: ['verhandeln'] }, { keywords: ['ablehnen', 'nein'] }];
  assert.equal(parseVote('Verhandeln!!', opts), 0);
  assert.equal(parseVote('nein 😤', opts), 1);
  assert.equal(parseVote('vielleicht', opts), null);
});

test('Pro Zuschauer zählt eine Stimme (die letzte); Stimmen während der Ansage werden vorgemerkt', () => {
  const vb = new VoteBox('last');
  assert.equal(vb.handleChat('u0', 'a'), false, 'ohne Ansage/Abstimmung zählt nichts');
  vb.announce([{}, {}]);
  vb.handleChat('u1', 'b'); // während der Ansage → vorgemerkt
  vb.handleChat('u2', 'hallo'); // keine Stimme
  vb.open();
  assert.deepEqual(vb.counts(), [0, 1]);
  vb.handleChat('u1', 'a'); vb.handleChat('u3', 'a'); vb.handleChat('u3', 'a'); vb.handleChat('u4', 'B');
  assert.deepEqual(vb.counts(), [2, 1]);
  assert.deepEqual(vb.close(), [2, 1]);
  const first = new VoteBox('first'); first.open([{}, {}]);
  first.handleChat('x', 'a'); first.handleChat('x', 'b');
  assert.deepEqual(first.counts(), [1, 0]);
});

test('Alte Stimmen wandern NICHT in die nächste Abstimmung', () => {
  const vb = new VoteBox('last');
  vb.announce([{}, {}]); vb.open();
  vb.handleChat('u1', 'a');
  vb.close();
  vb.handleChat('u2', 'b'); // zu spät (Ergebnis/Pause) → zählt nirgends
  vb.handleChat('u3', 'a');
  vb.announce([{}, {}]); vb.open();
  assert.deepEqual(vb.counts(), [0, 0]);
});

test('200 Zuschauer stimmen gleichzeitig ab: jede Stimme wird gezählt', () => {
  const vb = new VoteBox('last');
  vb.announce([{ keywords: ['teppich'] }, { keywords: ['abholen'] }]); vb.open();
  const forms = [['a', 0], ['B', 1], ['ich nehme a', 0], ['b!!', 1], ['Option B', 1], ['🅰️', 0], ['definitiv b', 1], ['1', 0], ['2', 1], ['teppich', 0]];
  const want = [0, 0];
  for (let i = 0; i < 200; i++) { const [t, idx] = forms[i % forms.length]; assert.equal(vb.handleChat('v' + i, t), true, t); want[idx]++; }
  assert.deepEqual(vb.counts(), want);
  assert.equal(vb.voters().length, 200);
});

test('Gewinner: Mehrheit, bei Gleichstand Zufall', () => {
  assert.equal(VoteBox.winner([5, 2]), 0);
  assert.equal(VoteBox.winner([1, 9]), 1);
  assert.equal(VoteBox.winner([3, 3], () => 0.9), 1);
  assert.equal(VoteBox.winner([0, 0], () => 0.1), 0);
});

// ---------- Geld / Häuser ----------
test('Follow: +1 Einwohner, +5 €, Hütte; doppelter Follow zählt nicht', () => {
  const g = new Game(cfg);
  const k0 = g.s.kasse, e0 = g.s.einwohner;
  const fx = g.follow(U(1, 'Lena'));
  assert.equal(g.s.kasse, k0 + 5);
  assert.equal(g.s.einwohner, e0 + 1);
  assert.equal(g.s.users['1'].level, 1);
  assert.ok(fx.some(f => f.type === 'houseNew'));
  assert.ok(fx.some(f => f.type === 'say' && f.cat === 'follow'));
  g.follow(U(1, 'Lena'));
  assert.equal(g.s.einwohner, e0 + 1);
});

test('Geschenk mit Bonus aus = nur Dank: kein Geld, kein Hauswachstum, kein Wert, keine Rangliste', () => {
  const c0 = structuredClone(cfg); c0.geschenk = { ...cfg.geschenk, bonusSpielgeld: 0 };
  const g = new Game(c0);
  g.follow(U(2, 'Ben'));
  const k0 = g.s.kasse, snap0 = JSON.stringify(g.s.meters);
  const fx = g.gift(U(2, 'Ben'), 'Galaxy', 1000);
  assert.equal(g.s.kasse, k0, 'Kasse bleibt gleich');
  assert.equal(g.s.users['2'].level, 1, 'Haus wächst nicht durch Geschenke');
  assert.equal(JSON.stringify(g.s.meters), snap0, 'Stimmung bleibt gleich');
  assert.deepEqual(fx.map(f => f.type), ['thanks', 'say']);
  assert.equal(fx[1].cat, 'geschenk-dank');
  assert.ok(!JSON.stringify(fx).match(/Galaxy|1000|coins|geld/), 'kein Geschenk-Name und kein Wert im Effekt');
  assert.deepEqual(g.gift(U(2, 'Ben')), [], 'Serien-Geschenk: nicht jedes Mal ein neuer Dank');
  assert.ok(!('top' in g.snapshot()), 'keine Top-Spender-Liste');
  assert.ok(!/coins/.test(g.serialize()), 'Geschenk-Werte werden nicht gespeichert');
});

test('Haus wächst durchs Mitmachen: Abstimmen, Liken, Teilen', () => {
  const g = new Game(cfg);
  g.seen(U(7, 'Mia'), 'chat');
  assert.equal(g.s.users['7'].level, 0);
  const h0 = g.s.meters.hunger;
  let fx = g.voted(['7', 'unbekannt']);
  assert.equal(g.s.users['7'].points, cfg.haus.punkte.abstimmen);
  assert.equal(g.s.users['7'].level, 2, 'Abstimmen → Kleine Hütte, auch ohne Follow');
  assert.ok(g.s.meters.hunger < h0, 'Abstimmen senkt den Hunger');
  assert.ok(fx.every(f => f.type !== 'spot' || f.later), 'Spotlight nur als Beispiel für die nächste Pause');
  assert.deepEqual(fx.find(f => f.type === 'built'), { type: 'built', neu: 1, ausgebaut: 0 });
  assert.equal(fx.find(f => f.type === 'spot').from, 0, 'Bau-Animation kennt die alte Stufe');
  const many = new Game(cfg); for (let i = 0; i < 30; i++) many.seen(U('m' + i));
  assert.equal(many.voted(Array.from({ length: 30 }, (_, i) => 'm' + i)).filter(f => f.type === 'spot').length, 2, 'höchstens 2 große Bau-Animationen pro Abstimmung');
  g.like(U(7, 'Mia'), cfg.haus.punkte.likesProPunkt * 4);
  assert.equal(g.s.users['7'].points, cfg.haus.punkte.abstimmen + 4);
  const k0 = g.s.kasse;
  g.share(U(7, 'Mia')); g.share(U(7, 'Mia'));
  assert.equal(g.s.kasse, k0 + cfg.geld.share, 'Teilen zählt pro Zuschauer nur einmal je Abklingzeit');
});

test('Likes gehen in die Staatskasse; kein Spotlight bei jedem Like', () => {
  const g = new Game(cfg);
  g.s.zielIndex = cfg.ziele.length;
  g.follow(U(5, 'Mia'));
  assert.equal(g.s.users['5'].level, 1, 'Follow → Holzhütte');
  const k0 = g.s.kasse;
  const fx = g.like(U(5, 'Mia'), 10);
  assert.equal(g.s.kasse, k0 + 10 * cfg.geld.like);
  assert.ok(!fx.some(f => f.type === 'spot'), 'kein Spotlight bei jedem Like');
});

test('Follow zeigt Spotlight „Neues Zuhause“', () => {
  const g = new Game(cfg);
  const fx = g.follow(U(9, 'Neu'));
  const spot = fx.find(f => f.type === 'spot');
  assert.ok(spot && spot.reason === 'follow' && spot.user.level === 1);
  assert.equal(spot.user.next.name, 'Kleine Hütte');
});

test('Like-Ziele: nach X Likes entsteht ein Gebäude', () => {
  const g = new Game(cfg);
  g.s.zielIndex = cfg.ziele.length;
  const first = cfg.likeZiele[0];
  let fx = g.like(U(1), first.likes - 1);
  assert.ok(!fx.some(f => f.type === 'goal'));
  fx = g.like(U(1), 1);
  assert.ok(fx.some(f => f.type === 'goal' && f.durchLikes && f.ziel.id === first.id));
  assert.equal(g.snapshot().likeZiel.id, cfg.likeZiele[1].id);
  assert.equal(g.snapshot().likeZiel.stand, 0);
});

test('Alte Spielstände werden auf 10 Stufen umgestellt', () => {
  const old = { ...JSON.parse(new Game(cfg).serialize()), v2: undefined };
  old.users = { a: { id: 'a', name: 'Alt', level: 5, slot: 0, coins: 1200, likes: 0, followed: true, first: 1, last: 1 } };
  const g = new Game(cfg, old);
  assert.equal(g.s.users.a.level, 9);
  assert.equal(g.s.users.a.points, cfg.haus.punkteFuerStufe[9]);
});

test('Feste Position: Slot wird einmal vergeben und bleibt', () => {
  const g = new Game(cfg);
  g.follow(U('a')); g.follow(U('b'));
  for (let i = 0; i < 10; i++) g.voted(['a']);
  assert.equal(g.s.users.a.slot, 0);
  assert.equal(g.s.users.b.slot, 1);
  for (let i = 0; i < 200; i++) g.voted(['b']);
  assert.equal(g.s.users.b.slot, 1);
  assert.equal(g.s.users.b.level, 9);
});

test('Likes: +1 € pro Like und alle 1000 Likes ein Like-Meilenstein', () => {
  const g = new Game(cfg, null, () => 0);
  g.s.zielIndex = cfg.ziele.length; // keine Ziele dazwischen
  const k0 = g.s.kasse;
  let fx = g.like(U(1), 999);
  assert.equal(g.s.kasse, k0 + 999);
  assert.ok(!fx.some(f => f.type === 'lucky'));
  fx = g.like(U(1), 2);
  assert.ok(fx.some(f => f.type === 'lucky'));
  assert.equal(g.s.likesNaechstesEvent, 2000);
});

test('Ziele werden nacheinander gebaut und kosten Geld', () => {
  const g = new Game(cfg);
  g.s.kasse = 2900;
  const fx = g.addMoney(200, 'Test');
  assert.ok(fx.some(f => f.type === 'goal' && f.ziel.id === 'mauer'));
  assert.equal(g.s.kasse, 100);
  assert.equal(g.currentGoal().id, 'markt');
  g.addMoney(5000 + 10000, 'viel');
  assert.deepEqual(g.s.gebaut, ['mauer', 'markt', 'rathaus']);
});

test('Game Over bei 100 % Stimmung → neuer Tag, Häuser bleiben', () => {
  const g = new Game(cfg);
  g.follow(U(1));
  const tag = g.s.tag;
  g.s.meters.don = 99;
  const fx = g.tickMeters(cfg.stimmung.anstiegAlleSek.don);
  assert.ok(fx.some(f => f.type === 'gameover' && f.reason === 'don'));
  assert.equal(g.s.tag, tag + 1);
  assert.equal(g.s.meters.don, cfg.stimmung.start.don);
  assert.equal(g.s.users['1'].level, 1);
});

test('Game Over bei leerer Kasse nach Entscheidung', () => {
  const g = new Game(cfg, null, () => 0.99); // Misserfolg
  g.s.kasse = 50;
  const d = decisions.find(x => x.id === 'schutzgeld');
  const { result, fx } = g.applyDecision(d, 0);
  assert.equal(result.success, false);
  assert.ok(fx.some(f => f.type === 'gameover' && f.reason === 'kasse'));
  assert.equal(g.s.kasse, cfg.start.kasseNachGameOver);
});

test('Entscheidung: Erfolg bringt Gewinn + Wirkung', () => {
  const g = new Game(cfg, null, () => 0.0);
  const d = decisions.find(x => x.id === 'spiess');
  const k0 = g.s.kasse, h0 = g.s.meters.hunger;
  const { result } = g.applyDecision(d, 0);
  assert.equal(result.success, true);
  assert.equal(g.s.kasse, k0 + 300);
  assert.equal(g.s.meters.hunger, Math.max(0, h0 - 25));
});

test('Namen: kürzen, Emojis, Sperrliste, unsichtbare Zeichen', () => {
  assert.equal(cleanName('SuperLangerNameDerNichtPasst123', cfg), 'SuperLangerNa…');
  assert.equal(Array.from(cleanName('🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥', cfg)).length, 14);
  assert.equal(cleanName('Sturmführer99', cfg), 'Einwohner');
  assert.equal(cleanName('​Lena​', cfg), 'Lena');
  assert.equal(cleanName('<b>x</b>', cfg).includes('<'), false);
});

test('Spielstand: speichern/laden ergibt denselben Zustand', () => {
  const g = new Game(cfg);
  g.follow(U(1, 'Lena')); g.seen(U(2, 'Ben')); g.voted(['2']); g.gift(U(2, 'Ben'));
  const g2 = new Game(cfg, JSON.parse(g.serialize()));
  assert.deepEqual(g2.snapshot(), g.snapshot());
  assert.deepEqual(g2.houses(), g.houses());
});

// ---------- Ablauf ----------
test('Zustandsmaschine: Pause → Ansage → Abstimmung → Ergebnis → Pause', () => {
  const g = new Game(cfg, null, () => 0.1);
  const show = new Show(g, decisions, cfg, () => 0.1);
  let t = 0;
  show.start(t);
  assert.equal(show.phase, 'pause');
  assert.equal(show.chat('zufrueh', 'a'), false, 'in der Pause zählt nichts');
  t = show.phaseEnd; show.tick(t);
  assert.equal(show.phase, 'ansage');
  show.chat('early', 'b'); // während Ansage → gemerkt
  t = show.phaseEnd; show.tick(t);
  assert.equal(show.phase, 'abstimmung');
  for (const id of ['early', 'u1', 'u2']) g.seen(U(id));
  show.chat('u1', 'a'); show.chat('u2', 'ich nehme A');
  const half = show.tick(t + cfg.ablauf.abstimmungSek * 500 + 1);
  assert.ok(half.some(f => f.cat === 'abstimmung-halbzeit'));
  assert.deepEqual(show.votes.counts(), [2, 1]);
  t = show.phaseEnd; const fx = show.tick(t);
  assert.equal(show.phase, 'ergebnis');
  assert.equal(show.lastResult.idx, 0);
  assert.ok(fx.some(f => f.type === 'result'));
  assert.equal(show.lastResult.stimmen, 3);
  assert.equal(g.s.users.u1.points, cfg.haus.punkte.abstimmen, 'Baupunkte fürs Abstimmen');
  t = show.phaseEnd; show.tick(t);
  assert.equal(show.phase, 'pause');
});

test('Mindestens 12 Entscheidungen, alle vollständig', () => {
  assert.ok(decisions.length >= 12);
  const ids = new Set();
  for (const d of decisions) {
    assert.ok(!ids.has(d.id), 'doppelte id ' + d.id); ids.add(d.id);
    assert.ok(d.titel && d.frage && d.optionen.length >= 2);
    for (const o of d.optionen) {
      assert.ok(o.label && o.text && o.textFail, d.id);
      assert.ok(o.chance > 0 && o.chance <= 1, d.id);
      assert.ok(Number.isFinite(o.gewinn) && Number.isFinite(o.verlust), d.id);
    }
  }
});

// ---------- Sprech-Planer ----------
const L = (cat, n, dur = 2) => Array.from({ length: n }, (_, i) => ({ id: `${cat}-${i}`, cat, text: 'x', duration: dur }));

test('Sprech-Planer: nur ein Satz gleichzeitig, Priorität, Tüte ohne Wiederholung', () => {
  const p = new SpeechPlanner([...L('idle', 3), ...L('follow', 2), ...L('schloss', 1)], { pauseZwischenSaetzenSek: 0, dauerredenPauseSek: [0, 0] });
  p.request('follow', { name: 'A' }, 0);
  p.request('schloss', { name: 'B' }, 0);
  let c = p.tick(0);
  assert.equal(c.line.cat, 'schloss');
  assert.equal(p.tick(1000), null, 'läuft noch');
  c = p.tick(2000);
  assert.equal(c.line.cat, 'follow');
  assert.deepEqual(c.names, ['A']);
  const seen = new Set();
  let t = 4000;
  for (let i = 0; i < 3; i++) { const x = p.tick(t); seen.add(x.line.id); t += 2000; }
  assert.equal(seen.size, 3, 'alle idle-Sätze einmal, bevor einer wiederkommt');
});

test('Sprech-Planer: Namen sammeln, Abklingzeit, Ausweich-Kategorie', () => {
  const p = new SpeechPlanner([...L('follow', 2), ...L('upgrade', 1)], { abklingSek: { follow: 10 }, pauseZwischenSaetzenSek: 0 });
  p.idleEnabled = false;
  p.request('follow', { name: 'A' }, 0);
  p.request('follow', { name: 'B' }, 0);
  assert.equal(p.queue.length, 1);
  assert.deepEqual(p.tick(0).names, ['A', 'B']);
  assert.equal(p.request('follow', { name: 'C' }, 3000), false, 'Abklingzeit');
  // schloss fehlt → fällt auf upgrade zurück
  assert.equal(p.request('schloss', {}, 3000), true);
  assert.equal(p.tick(5000).line.cat, 'upgrade');
});

test('lines.json: jede Kategorie, die das Spiel anfordert, hat Sätze (oder Ausweich)', () => {
  const p = new SpeechPlanner(lines);
  const cats = ['begruessung', 'beitritt', 'follow', 'teilen', 'upgrade', 'schloss', 'likes-meilenstein', 'ziel-erreicht',
    'geschenk-dank', 'haus-suche', 'haus-keins', 'haus-stil', 'haus-stil-militaer', 'haus-stil-eis', 'stichwort-verraeter', 'abstimmung-start', 'abstimmung-halbzeit', 'abstimmung-ende', 'game-over', 'neue-runde', 'idle', 'don-sero', 'verraeter', 'abschied',
    ...Object.values(cfg.stichwoerter)];
  for (const d of decisions) { cats.push('ansage-' + d.id); d.optionen.forEach((_, i) => cats.push(`ergebnis-${d.id}-${i}-gut`, `ergebnis-${d.id}-${i}-schlecht`)); }
  for (const c of cats) assert.ok(p.resolveCat(c), 'keine Sätze für ' + c);
  for (const l of lines) assert.ok(!/\d/.test(l.text), 'Zahl nicht ausgeschrieben: ' + l.id);
});

// ---------- TikTok-Format ----------
test('TikTok-Ereignisse im echten Format (v2.5.0 / Proto v3) und alter Schreibweise', () => {
  // neue Schreibweise
  const chat = { common: { msgId: '1' }, user: { id: '7123', nickname: 'Lena 🌸', displayId: 'lena' }, content: 'B!' };
  assert.equal(chatText(chat), 'B!');
  assert.deepEqual(normUser(chat.user).id, '7123');
  // alte Schreibweise
  assert.equal(chatText({ comment: 'a' }), 'a');
  assert.equal(normUser({ userId: '9', uniqueId: 'x' }).id, '9');
  assert.equal(normUser({}), null);
  // TikTok liefert manchmal id "" oder "0" → Benutzername springt ein (vorher ging die Stimme verloren)
  assert.equal(normUser({ id: '', displayId: 'lena', nickname: 'Lena' }).id, 'lena');
  assert.equal(normUser({ id: '0', nickname: 'Nur Name' }).id, 'n:Nur Name');
  // Geschenk-Serie: erst bei repeatEnd zählen
  const streak = { user: { id: '1' }, repeatCount: 5, repeatEnd: 0, gift: { name: 'Rose', diamondCount: 1, type: 1 } };
  assert.equal(giftInfo(streak).countNow, false);
  assert.deepEqual(giftInfo({ ...streak, repeatEnd: 1 }), { name: 'Rose', diamonds: 1, repeat: 5, countNow: true, coins: 5, streak: true });
  // kein Serien-Geschenk
  assert.equal(giftInfo({ repeatCount: 1, gift: { name: 'Lion', diamondCount: 29999, type: 2 } }).coins, 29999);
  // alte Felder
  assert.equal(giftInfo({ repeatCount: 2, repeatEnd: true, giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 1 } }).coins, 2);
  assert.deepEqual(likeInfo({ count: 15, total: '300' }), { count: 15, total: 300 });
  assert.deepEqual(likeInfo({ likeCount: 3, totalLikeCount: 9 }), { count: 3, total: 9 });
});

test('Doppelte Chat-Nachrichten (Chat + Rohdaten-Strom) werden gefiltert', () => {
  const d = new Dedupe(4);
  assert.equal(d.isDup('u', 'a', 'm1', 0), false);
  assert.equal(d.isDup('u', 'a', 'm1', 100), true);
  assert.equal(d.isDup('u', 'a', null, 1000), true);
  assert.equal(d.isDup('u', 'a', null, 9000), false);
  assert.equal(d.isDup('v', 'a', null, 9000), false);
  // Stimme ändern a → b → a innerhalb weniger Sekunden: alles eigene Nachrichten, nichts wird verschluckt
  const e = new Dedupe(4);
  assert.equal(e.isDup('u', 'a', 'm1', 0), false);
  assert.equal(e.isDup('u', 'b', 'm2', 1000), false);
  assert.equal(e.isDup('u', 'a', 'm3', 2000), false);
  assert.equal(e.isDup('u', 'a', 'm3', 2001), true, 'dieselbe Nachricht über den zweiten Kanal');
});

test('Overlay-Version = Server-Version', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
  const html = fs.readFileSync(new URL('../public/overlay.html', import.meta.url), 'utf8');
  const m = html.match(/OVERLAY_VERSION\s*=\s*'([^']+)'/);
  assert.ok(m, 'OVERLAY_VERSION fehlt');
  assert.equal(m[1], pkg.version);
});

test('cleanText entfernt Emojis/Zeichen', () => { assert.equal(cleanText('  🔥A!!🔥 '), 'a'); });

// ---------- TikTok-Regeln ----------
test('Regel-Check: keine Aufrufe zu Geschenken in Sätzen, Laufband und Overlay', () => {
  const BAD = /geschenk|schenk|rose\b|münze|\bspende|gespendet|diamant|gift|top-spender|glücks-event|gewinnspiel|verlos|lotto|rubbel/i;
  for (const l of lines) if (l.cat !== 'geschenk-dank') assert.ok(!BAD.test(l.text), 'Satz ' + l.id + ': ' + l.text);
  for (const l of lines.filter(l => l.cat === 'geschenk-dank')) assert.ok(/dank/i.test(l.text) && !/haus|kasse|euro|upgrade|größer/i.test(l.text), 'Dank ohne Gegenleistung: ' + l.id);
  assert.ok(lines.some(l => l.cat === 'geschenk-dank'));
  for (const t of cfg.laufband) assert.ok(!BAD.test(t), 'Laufband: ' + t);
  assert.ok(cfg.laufband.some(t => /spielgeld/i.test(t)) && cfg.laufband.some(t => /KI/.test(t)), 'Spielgeld- und KI-Hinweis im Laufband');
  for (const f of ['overlay.js', 'overlay.html']) {
    const src = fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
    const m = src.match(new RegExp('.{0,30}(' + BAD.source + ').{0,30}', 'i'));
    assert.ok(!m, f + ': ' + (m && m[0]));
  }
  for (const d of decisions) assert.ok(!BAD.test(JSON.stringify(d)), 'Entscheidung ' + d.id);
  assert.equal(cfg.geld.proMuenze, undefined, 'kein Umrechnungskurs Geschenk → Geld');
});

// ---------- Control Panel ----------
import { defaultSettings, sanitizeSettings, riskOf } from '../lib/settings.js';
test('Einstellungen: Standard ist sauber, Eingaben werden begrenzt, Risiko wird angezeigt', () => {
  const def = defaultSettings(cfg);
  assert.equal(riskOf(sanitizeSettings({}, def)).stufe, 'mittel', 'Standard: fester Spielgeld-Betrag je Geschenk im Konto');
  assert.equal(def.geschenk.hinweisAlleMin, 0);
  const s = sanitizeSettings({ ablauf: { abstimmungSek: 99999, stimmenModus: 'quatsch' }, sprache: { pauseMin: 30, pauseMax: 5 },
    laufband: ['<b>Hallo</b>', '', 'x'.repeat(200)], geschenk: { hinweisAlleMin: 1, baupunkte: 5, bonusSpielgeld: -3, hinweisText: 'y'.repeat(99) } }, def);
  assert.equal(s.ablauf.abstimmungSek, 600);
  assert.equal(s.ablauf.stimmenModus, def.ablauf.stimmenModus);
  assert.equal(s.sprache.pauseMax, 30, 'höchstens ≥ mindestens');
  assert.equal(s.laufband.length, 2); assert.ok(!s.laufband[0].includes('<')); assert.equal(s.laufband[1].length, 70);
  assert.equal(s.geschenk.hinweisAlleMin, 3, 'nie öfter als alle 3 Minuten');
  assert.equal(s.geschenk.bonusSpielgeld, 0);
  assert.equal(s.geschenk.hinweisText.length, 26);
  assert.equal(riskOf(s).stufe, 'hoch');
  assert.equal(riskOf(sanitizeSettings({ laufband: ['1 Rose = 10 €'], geschenk: { bonusSpielgeld: 0 } }, def)).stufe, 'mittel');
  assert.equal(riskOf(sanitizeSettings({ geschenk: { bonusSpielgeld: 0 } }, def)).stufe, 'niedrig');
});

test('Geschenk-Einstellungen aus dem Panel: fester Bonus und Baupunkte, unabhängig vom Wert', () => {
  const c = structuredClone(cfg); c.geschenk = { dankAbklingSek: 0, grosserDank: true, nameZeigen: true, bonusSpielgeld: 20, baupunkte: 2 };
  const g = new Game(c); g.s.zielIndex = c.ziele.length;
  const k0 = g.s.kasse;
  const fx = g.gift(U(1, 'Lena'), 'Galaxy');
  assert.equal(g.s.kasse, k0 + 20);
  assert.equal(g.s.users['1'].points, 2);
  assert.deepEqual(fx[0], { type: 'thanks', user: fx[0].user, gross: true, was: 'Galaxy' });
});

test('Abstimmungen automatisch aus: Show bleibt in der Pause, per Knopf geht es trotzdem', () => {
  const c = structuredClone(cfg); c.ablauf.autoAbstimmung = false;
  const show = new Show(new Game(c), decisions, c, () => 0.1);
  show.start(0); show.tick(show.phaseEnd); show.tick(show.phaseEnd);
  assert.equal(show.phase, 'pause');
  show.forceDecision(5000);
  assert.equal(show.phase, 'ansage');
});

// ---------- 1.6: Konto, Haus-Stile, "Wo ist mein Haus?" ----------
import { parseHouseStyle, isWhereHouse } from '../lib/houses.js';
test('Geschenk bringt einen festen Betrag ins Konto (unabhängig vom Wert), Quellen werden mitgezählt', () => {
  const g = new Game(cfg); g.s.zielIndex = cfg.ziele.length;
  const k0 = g.s.kasse, b = cfg.geschenk.bonusSpielgeld;
  assert.ok(b > 0);
  g.gift(U(1, 'Lena'), 'Rose'); g.gift(U(1, 'Lena'), 'Galaxy');
  assert.equal(g.s.kasse, k0 + 2 * b, 'jedes Geschenk gleich viel, auch bei kurzem Abstand');
  g.follow(U(2, 'Ben')); g.share(U(2, 'Ben')); g.like(U(2, 'Ben'), 120);
  const q = Object.fromEntries(g.snapshot().quellen.map(x => [x.key, x.summe]));
  assert.deepEqual(q, { likes: 120 * cfg.geld.like, follow: cfg.geld.follow, share: cfg.geld.share, gift: 2 * b });
  assert.ok(g.snapshot().konto.some(k => k.text.includes('Likes')), 'Likes erscheinen gebündelt im Kontoauszug');
  assert.ok(g.s.konto.some(k => k.text.includes('Geschenk')));
});

test('Haus-Stile aus dem Chat erkennen', () => {
  for (const [t, k] of [['ich will ein Militärhaus sein', 'militaer'], ['Ich will ein Militärhaus', 'militaer'], ['ich will kaserne', 'militaer'], ['ich möchte einen Bauernhof', 'bauernhof'],
    ['mach mir ein dönerladen', 'doener'], ['ich will eine Burg', 'burg'], ['ritterburg bitte', 'burg'], ['piratenhaus!!', 'pirat'], ['ich will ein iglu', 'eis'], ['ich will ein Eishaus sein', 'eis']])
    assert.equal(parseHouseStyle(t), k, t);
  for (const t of ['Döner!!', 'Bauer Heinz lässt grüßen', 'a', 'militär', 'hallo', 'wie viele Soldaten gibt es', 'burg', 'ich will A']) assert.equal(parseHouseStyle(t), null, t);
});

test('„Wo ist mein Haus?“ erkennen', () => {
  for (const t of ['wo ist mein haus', 'Wo ist mein Haus??', 'wo steht meine hütte', 'zeig mir mein haus', 'wo is mein haus 😭']) assert.equal(isWhereHouse(t), true, t);
  for (const t of ['wo ist der Döner', 'mein haus ist toll', 'hallo', 'a']) assert.equal(isWhereHouse(t), false, t);
});

test('Chat-Wünsche: Stil setzen, Haus suchen, Zelt ohne Haus', () => {
  const g = new Game(cfg);
  g.follow(U(1, 'Lena'));
  let fx = g.chatWish(U(1, 'Lena'), 'wo ist mein haus');
  assert.equal(fx[0].type, 'locate'); assert.equal(fx[0].user.id, '1');
  g.s.users['1'].lastWish = 0;
  fx = g.chatWish(U(1, 'Lena'), 'ich will ein Militärhaus sein');
  assert.equal(g.s.users['1'].style, 'militaer');
  assert.ok(fx.some(f => f.type === 'houseUp') && fx.some(f => f.type === 'toast' && /Militärhaus/.test(f.text)));
  assert.equal(g.houses().list[0].style, 'militaer');
  assert.deepEqual(g.chatWish(U(1, 'Lena'), 'ich will ein Bauernhof'), [], '15 s Pause zwischen Wünschen');
  g.seen(U(2, 'Zelt'), 'chat');
  fx = g.chatWish(U(2, 'Zelt'), 'wo ist mein haus');
  assert.equal(fx[0].type, 'toast', 'ohne Haus: Hinweis statt Kamerafahrt');
  assert.equal(new Game(cfg, JSON.parse(g.serialize())).s.users['1'].style, 'militaer', 'Stil wird gespeichert');
});

test('Overlay zeichnet alle Haus-Stile (jede Stufe) ohne Fehler', async () => {
  const D = await import('../public/draw.js');
  for (const st of ['standard', 'militaer', 'bauernhof', 'doener', 'burg', 'pirat', 'eis']) for (let l = 0; l <= 9; l++) assert.ok(D.house(l, 5, false, st).length > 50, st + l);
});

test('TikTok-Verbindungsfehler: Wartezeit wächst, Limit wird erkannt, andere Fehler zeigen die echte Meldung', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9].map(n => retryDelaySec(18, n)), [18, 36, 72, 144, 288, 300]);
  assert.equal(retryDelaySec(18, 1, 120000), 122, 'Wartezeit des Dienstes wird beachtet');
  const lim = explainConnectError(Object.assign(new Error('[Rate Limited] Retry after 30'), { name: 'SignatureRateLimitError' }));
  assert.equal(lim.kind, 'limit'); assert.match(lim.hint, /Limit/);
  assert.equal(explainConnectError(new Error('The user is offline')).kind, 'offline');
  assert.equal(explainConnectError(new Error('getaddrinfo ENOTFOUND x')).kind, 'netz');
  assert.equal(explainConnectError(new Error('[Empty Payload] Failed to sign a request: This endpoint requires a Business plan.')).kind, 'premium');
  assert.match(fs.readFileSync(new URL('../lib/tiktok.js', import.meta.url), 'utf8'), /enableExtendedGiftInfo: false/, 'Geschenkliste braucht einen Bezahl-Tarif und bleibt aus');
  const o = explainConnectError(new Error('Failed to sign the websocket URL (500)'));
  assert.equal(o.kind, 'sonst'); assert.match(o.hint, /Failed to sign/, '„sign“ allein heißt nicht Limit');
});
