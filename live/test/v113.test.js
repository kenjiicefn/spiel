'use strict';
// Tests v1.13: TikTok-Regeln (keine Aufforderung zu Geschenken), Sicherer Modus, Regel-Check, Spielgeld-Kennzeichnung,
// Mitmach-Feld (Hilfe-Fenster, Tagesziel), Zuschauer-Gedächtnis, neue Mini-Spiele, Fan-Wand.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Game } = require('../game');
const { Speech } = require('../speech');
const { Audience } = require('../audience');
const store = require('../store');
const panel = require('../panel');
const rules = require('../rules');
const ROOT = path.join(__dirname, '..');
const decisions = JSON.parse(fs.readFileSync(path.join(ROOT, 'decisions.json'), 'utf8'));
const bank = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'clips', 'lines.json'), 'utf8'));
let seed = 5; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let T = 1800000000000; const clock = () => T;
const U = (n, name) => ({ id: 'v' + n, name: name || 'Gast' + n });
function mk(mod) {
  const c = store.loadConfig(); c.calm = false; c.zufallsEvents.enabled = c.challenges.enabled = c.miniSpiele.enabled = false; c.safeMode = true;
  if (mod) mod(c);
  const g = new Game(c, decisions, rng, clock);
  g.said = []; g.on('say', e => g.said.push(e)); g.thx = []; g.on('thanks', t => g.thx.push(t));
  return g;
}
const advance = (g, ms) => { T += ms; g.tick(T); };

// ---------- Regel-Check (Lint) ----------
{
  const r = rules.lint(ROOT);
  assert.ok(r.ok, 'Lint im Projekt sauber: ' + JSON.stringify(r.findings.slice(0, 3)));
  assert.ok(r.checks.length >= 6 && r.checks.every(c => c.ok));
  assert.ok(r.stats.off >= 60, 'mindestens 60 Sprachzeilen deaktiviert, sind: ' + r.stats.off);
  // der Lint schlaegt wirklich an: Kopie mit eingeschleusten Verstoessen
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-lint-'));
  const cp = (rel) => { const to = path.join(dir, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(ROOT, rel), to); };
  for (const f of ['public/overlay.html', 'public/overlay.js', 'public/fx.js', 'public/panel.html', 'public/panel.js', 'public/icons.js', 'public/overlay.css', 'public/panel.css', 'public/clips/lines.json', 'game.js', 'events.js', 'speech.js', 'panel.js', 'store.js', 'events.json', 'challenges.json', 'minigames.json', 'goals.json', 'decisions.json', 'texts.json']) cp(f);
  assert.ok(rules.lint(dir).ok, 'Kopie ist sauber');
  const poke = (rel, fn) => { const p = path.join(dir, rel); const o = fs.readFileSync(p, 'utf8'); fs.writeFileSync(p, fn(o)); const res = rules.lint(dir); fs.writeFileSync(p, o); return res; };
  assert.ok(!poke('public/overlay.html', s => s.replace('FAN-WAND · HEUTE', 'Schick ein Geschenk')).ok, 'Geschenk-Text im Overlay');
  assert.ok(!poke('public/overlay.js', s => s + "\n$('x').textContent = 'Sende Rosen für Max';").ok, 'Rose im Overlay-Skript');
  assert.ok(!poke('events.json', s => s.replace('Fund im Gebüsch!', 'Spende für Max!')).ok, 'Spende im Event');
  assert.ok(!poke('texts.json', s => s.replace('NUR UNTERHALTUNG', 'Diamanten sammeln')).ok, 'Hinweistext');
  assert.ok(!poke('goals.json', s => s.replace('"Kaffee"', '"Universum-Paket"')).ok, 'Ziel');
  assert.ok(!poke('minigames.json', s => s.replace('Münzwurf', 'Lotto')).ok, 'Glücksspiel-Wort im Mini-Spiel');
  assert.ok(!poke('public/clips/lines.json', s => s.replace('"Hallo! Schön, dass du schreibst!"', '"Schick mir ein Geschenk!"')).ok, 'aktive Sprachzeile mit Geschenk');
  assert.ok(poke('public/clips/lines.json', s => s.replace('"Hallo! Schön, dass du schreibst!"', '"Schick mir ein Geschenk!",\n   "off": true,\n   "offX": "x"')).ok, 'deaktivierte Zeile darf bleiben');
  assert.ok(!poke('public/clips/lines.json', s => s.replace('"Wow! Das ist ein großes Geschenk! Danke dir!"', '"Wow! Das ist ein großes Geschenk! Dafür gibt es hundert Euro!"')).ok, 'Dank mit Gegenleistung');
  assert.ok(!poke('public/overlay.html', s => s.replace('id="notice"', 'id="n"')).ok, 'Hinweisleiste fehlt');
  // Regex-Stichproben
  for (const t of ['Schick ein Geschenk', 'Rosen für Max', 'Diamanten', 'Münzen kaufen', 'coins', 'gift', 'Spendendose', 'Danke für die Spende', 'Löwe', 'Universum', 'Das ist echtes Geld', 'Unterstützt Max mit Geld', 'verschenken']) assert.ok(rules.find(t), 'sollte treffen: ' + t);
  for (const t of ['Kein echtes Geld', 'KEIN ECHTES GELD', 'Prosecco', 'Rosenheim', 'Spielgeld', 'Hallo Max', 'suspended', 'Kaffee', 'Münzwurf', 'Folge dem Account', 'Rose-Plantage'.replace('Rose-Plantage', 'Sonnenrosa')]) assert.ok(!rules.find(t), 'sollte NICHT treffen: ' + t);
  for (const t of ['Lotto', 'Gewinnspiel', 'Jackpot', 'Rubbellos', 'Glücks-Event', 'Glückspilz', '70% Chance']) assert.ok(rules.findGamble(t), 'Glücksspiel: ' + t);
  // JS-Zeichenketten-Leser: Kommentare und Regex-Literale werden ignoriert
  const strs = rules.jsStrings("// 'kommentar'\nconst a = 'eins'; /* 'zwei' */ const r = /['\"]x/g; const b = `drei ${'vier'} fünf`; x = a / 2; y = \"sechs\";").map(x => x.text);
  for (const w of ['eins', 'vier', 'sechs']) assert.ok(strs.includes(w), w); assert.ok(strs.some(x => /drei.*fünf/.test(x)));
  assert.ok(!strs.some(x => /kommentar|zwei|\[|x$/.test(x)), 'Kommentare und Regex-Literale uebersprungen: ' + JSON.stringify(strs));
}

// ---------- Sprachbank: deaktivierte Zeilen werden nie gespielt ----------
{
  const main = store.loadConfig();
  const sp = new Speech({ maxQueue: 5, main }, () => {}, rng, { clock });
  let offN = 0;
  for (const [cat, arr] of Object.entries(bank)) {
    for (const x of arr) {
      if (x.off) offN++;
      const ok = sp.playable(cat, x);
      if (x.off) assert.ok(!ok, 'off-Zeile gespielt: ' + cat);
      if (ok && !rules.isDankCat(cat)) assert.ok(!rules.find(x.text) && !rules.findGamble(x.text), 'aktive Zeile mit Sperrwort: ' + x.text);
    }
  }
  assert.ok(offN >= 60);
  for (const c of ['cta_gift', 'mama_gift', 'topdonor_new']) { assert.strictEqual(sp.pick(c), null, c + ' wird nie gewaehlt'); assert.ok((bank[c] || []).every(x => x.off), c + ' alle aus'); }
  // auch wenn jemand "off" entfernt: Sicherer Modus sperrt Sperrwort-Zeilen hart, ausser Dank-Kategorien
  const bank2 = JSON.parse(JSON.stringify(bank)); for (const arr of Object.values(bank2)) for (const x of arr) delete x.off;
  const sp2 = new Speech({ maxQueue: 5, main: Object.assign({}, main, { safeMode: true }) }, () => {}, rng, { clock }); sp2.bank = bank2;
  for (const c of ['idle', 'mood_hungrig', 'like_milestone']) for (let i = 0; i < 80; i++) { const l = sp2.pick(c); if (l) assert.ok(!rules.find(l.text) && !rules.findGamble(l.text), 'Sicherer Modus: ' + l.text); }
  assert.strictEqual(sp2.pick('cta_gift'), null, 'gesperrte Kategorie auch ohne off-Flag');
  assert.ok(sp2.pick('rose'), 'Dank-Kategorien bleiben erlaubt');
  // Dank-Sätze: kein Versprechen, kein Betrag
  for (const c of rules.DANK_CATS) for (const x of bank[c]) if (!x.off) assert.ok(!rules.DANK_BAD.test(x.text), 'Dank ohne Gegenleistung: ' + x.text);
  // Aufforderungen: nie Geschenke, nur wenn Chat aktiv
  const out = []; const s3 = new Speech({ maxQueue: 5, main }, m => out.push(m), rng, { clock }); s3.phase = 'pause'; s3.chatActive = false;
  for (let i = 0; i < 40; i++) assert.notStrictEqual(s3.nextCta(), 'cta_gift');
  s3.nextCtaAt = 0; s3.nextIdleAt = Infinity; s3.nextHintAt = Infinity; s3.busyUntil = 0; s3.queue = []; s3.tick(T); assert.strictEqual(out.length + s3.queue.length, 0, 'ohne aktiven Chat keine Aufforderung');
  s3.chatActive = true; s3.nextCtaAt = 0; s3.tick(T + 1); assert.ok(out.length + s3.queue.length === 1, 'bei aktivem Chat eine Aufforderung'); assert.ok(s3.nextCtaAt - T >= 230000, 'mindestens ca. 4 Minuten Abstand');
}

// ---------- Entscheidungen: deaktivierte werden nie gestellt ----------
{
  const offIdx = decisions.map((d, i) => (d.off ? i + 1 : 0)).filter(Boolean);
  assert.ok(offIdx.length >= 6, 'Gewinnspiel-/Geschenk-Entscheidungen aus');
  const g = mk(); const seen = new Set();
  for (let i = 0; i < 300; i++) { g.phase = 'pause'; g.sinceWish = -99; g.startDecision(); seen.add(g.decision.idx + 1); g.decision = null; }
  for (const o of offIdx) assert.ok(!seen.has(o), 'Entscheidung ' + o + ' gestellt');
  assert.ok(seen.size >= 25, 'viele verschiedene Entscheidungen');
}

// ---------- Sicherer Modus im Panel ----------
{
  const c = store.loadConfig(); const gm = new Game(c, decisions, rng, clock); gm.on('say', () => {});
  const saved = { n: 0 }; const sp = new Speech({ maxQueue: 5, main: c }, () => {}, rng, { clock });
  const ctx = { game: gm, speech: sp, cfg: c, persist: { goals() {}, settings() { saved.n++; } } };
  const run = b => panel.runAction(ctx, b);
  assert.strictEqual(c.safeMode, true, 'Standard: Sicherer Modus an');
  for (const bad of ['Rosen-Paket', 'Geschenk-Box', 'Diamanten', 'Spendendose', 'Lotto-Schein', 'Gewinnspiel']) assert.ok(!run({ a: 'goal.add', name: bad, cost: 50, icon: 'stern' }).ok, 'Sicherer Modus blockt Ziel: ' + bad);
  assert.ok(run({ a: 'goal.add', name: 'Bobbycar', cost: 50, icon: 'stern' }).ok);
  const idb = gm.goals[gm.goals.length - 2].id; assert.ok(!run({ a: 'goal.update', id: idb, name: 'Geschenk' }).ok);
  assert.ok(run({ a: 'setting.set', key: 'safeMode', v: false }).ok && c.safeMode === false);
  assert.ok(run({ a: 'goal.add', name: 'Rosen-Paket', cost: 50, icon: 'stern' }).ok, 'ohne Sicheren Modus darf es durch (eigene Verantwortung)');
  assert.ok(run({ a: 'setting.set', key: 'safeMode', v: true }).ok);
  for (const [k, v] of [['dankGeld', false], ['dankMeldungen', false], ['dankBonus', 3], ['dailyOn', false], ['dailyChat', 100], ['audienceOn', false], ['dankFxOn', true]]) assert.ok(run({ a: 'setting.set', key: k, v }).ok, k);
  assert.strictEqual(c.giftsGiveMoney, false); assert.strictEqual(c.giftMessages, false); assert.strictEqual(c.giftBonusEuro, 3); assert.strictEqual(c.dailyGoal.enabled, false); assert.strictEqual(c.dailyGoal.chat, 100); assert.strictEqual(c.audience.enabled, false);
  for (const [k, v] of [['euroPerDiamond', 100], ['roseDiamonds', 1], ['safeMode', 'ja'], ['dankBonus', -1], ['dailyChat', 2]]) assert.ok(!run({ a: 'setting.set', key: k, v }).ok, k);
  const ps = panel.panelState(ctx);
  assert.ok(ps.rules && ps.rules.ok && ps.rules.checks.length >= 6 && ps.rules.safeMode === true, 'Panel zeigt Regel-Check');
  const r = run({ a: 'rules.check' }); assert.ok(r.ok && r.rules.ok);
  assert.ok(!ps.say.some(x => /gift|Geschenk/i.test(x.key + x.label)), 'keine Geschenk-Buttons im Panel');
  assert.ok(!run({ a: 'say', category: 'cta_gift' }).ok && !run({ a: 'say', category: 'mama_gift' }).ok);
  // Einstellungen speichern und laden (Rundlauf)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-v13-'));
  for (const f of ['config.json', 'goals.json', 'texts.json']) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  const c1 = store.loadConfig(dir); c1.safeMode = false; c1.giftsGiveMoney = false; c1.dailyGoal.chat = 77; store.saveSettings(c1, dir);
  const c2 = store.loadConfig(dir); assert.strictEqual(c2.safeMode, false); assert.strictEqual(c2.giftsGiveMoney, false); assert.strictEqual(c2.dailyGoal.chat, 77);
  const old = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')); for (const k of ['safeMode', 'giftsGiveMoney', 'giftMessages', 'giftBonusEuro', 'dailyGoal', 'audience']) delete old[k]; fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(old)); fs.rmSync(path.join(dir, 'data'), { recursive: true });
  const c3 = store.loadConfig(dir); assert.strictEqual(c3.safeMode, true, 'alte config: Sicherer Modus Standard an'); assert.strictEqual(c3.giftsGiveMoney, true); assert.strictEqual(c3.giftMessages, true); assert.ok(c3.dailyGoal.enabled);
}

// ---------- Spielgeld-Kennzeichnung ----------
{
  const g = mk(); const sn = g.snapshot();
  assert.strictEqual(sn.texts.bon, 'SPIELGELD · KEIN ECHTES GELD'); assert.ok(sn.texts.ticker.length >= 5);
  assert.ok(sn.texts.ticker.some(t => /SPIELGELD/.test(t)) && sn.texts.ticker.some(t => /KI-GENERIERT/.test(t)) && sn.texts.ticker.some(t => /KEINE GEWINNE/.test(t)));
  const html = fs.readFileSync(path.join(ROOT, 'public', 'overlay.html'), 'utf8');
  assert.ok(/SPIELGELD/.test(html) && /SPIEL-€/.test(html) && /id="notice"/.test(html) && /FAN-WAND/.test(html) && !/SPENDENDOSE/i.test(html));
  const js = fs.readFileSync(path.join(ROOT, 'public', 'overlay.js'), 'utf8');
  assert.ok(/Spiel-€/.test(js) && !/ \+ ' €'/.test(js.replace(/Spiel-€/g, '')), 'Einheit Spiel-€');
  assert.ok(new RegExp("CLIENT_VER = '" + require('../package.json').version.replace(/\./g, '\\.') + "'").test(js), 'Version im Overlay = package.json');
  for (const d of decisions.filter(x => !x.off)) assert.ok(!/%/.test(JSON.stringify([d.title, d.a.label, d.b.label])), 'keine Prozent im Text');
  assert.ok(/risk\(/.test(js) && !/Chance/.test(js), 'Overlay zeigt Risiko-Wort statt Prozent-Chance');
}

// ---------- Gestalt des Geschenk-Danks ----------
{
  const g = mk(); const fx = []; g.on('dankfx', f => fx.push(f));
  g.gift(U(1, 'Anna'), 'Löwe', 29, 1);
  const th = g.thx[0]; assert.deepStrictEqual([th.kind, th.name, th.amount], ['dank', 'Anna', 0]);
  assert.ok(!JSON.stringify([th, fx[0], g.snapshot().feed]).match(/Löwe|Rose|Geschenk|Diamant/), 'nirgends Name/Wert des Geschenks');
  assert.ok(g.said.some(s => s.category === 'gift_small' || s.category === 'gift_big'));
  g.cfg.giftsGiveMoney = false; const k = g.konto; g.gift(U(2), 'Rose', 1, 5); assert.strictEqual(g.konto, k);
}

// ---------- Mitmach-Feld: "So hilfst du" nur gelegentlich, nur bei aktivem Chat ----------
{
  const g = mk(c => { c.helpEverySec = [100, 100]; c.helpShowSec = 24; });
  g.phaseEndsAt = Infinity; g.phase = 'pause';
  assert.strictEqual(g.snapshot().help.show, false, 'nicht dauerhaft sichtbar');
  advance(g, 100000); assert.strictEqual(g.snapshot().help.show, false, 'ohne Chat nie');
  for (let i = 0; i < 4; i++) { g.chat(U(i), 'hallo'); T += 1000; }
  g.tick(T); const h = g.snapshot().help;
  assert.strictEqual(h.show, true, 'bei aktivem Chat erscheint das Fenster'); assert.strictEqual(h.slides.length, 3); assert.strictEqual(new Set(h.slides.map(s => s.t)).size, 3);
  const all = JSON.stringify(h); assert.ok(!rules.find(all.replace(/"icon":"[a-z]+"/g, '')), 'Hilfe-Texte sauber'); assert.ok(!/Euro|Rose|Geschenk/.test(all));
  assert.ok(h.endsAt - T <= 24000);
  advance(g, 25000); assert.strictEqual(g.snapshot().help.show, false, 'Fenster schliesst');
  // Abstand: naechstes Fenster erst nach ca. 100 s
  for (let i = 0; i < 4; i++) { g.chat(U(10 + i), 'hi'); T += 500; }
  advance(g, 30000); for (let i = 0; i < 4; i++) g.chat(U(20 + i), 'x'); g.tick(T); assert.strictEqual(g.snapshot().help.show, false, 'Cooldown');
  advance(g, 90000); for (let i = 0; i < 4; i++) g.chat(U(30 + i), 'x'); g.tick(T); assert.strictEqual(g.snapshot().help.show, true, 'nach dem Cooldown wieder');
  // nicht waehrend einer Abstimmung
  const g2 = mk(c => { c.helpEverySec = [10, 10]; }); g2.phase = 'vote'; g2.phaseEndsAt = Infinity; g2.help.next = 0;
  for (let i = 0; i < 5; i++) g2.chat(U(i), 'hallo'); advance(g2, 1000); assert.strictEqual(g2.snapshot().help.show, false);
  // aus: nie
  const g3 = mk(c => { c.helpPanel = false; }); g3.help.next = 0; g3.phaseEndsAt = Infinity; for (let i = 0; i < 5; i++) g3.chat(U(i), 'hallo'); advance(g3, 1000); assert.strictEqual(g3.snapshot().help.show, false);
  // Abwechslung ueber viele Fenster
  const g4 = mk(c => { c.helpEverySec = [1, 1]; c.helpShowSec = 5; }); g4.phaseEndsAt = Infinity; g4.phase = 'pause'; const sets = new Set();
  for (let i = 0; i < 60; i++) { for (let k = 0; k < 4; k++) g4.chat(U(k), 'x'); advance(g4, 7000); const hh = g4.snapshot().help; if (hh.show) sets.add(hh.slides.map(s => s.t).join('|')); }
  assert.ok(sets.size >= 8, 'viele verschiedene Zusammenstellungen: ' + sets.size);
}

// ---------- Tagesziel und Like-Marken ----------
{
  const g = mk(c => { c.dailyGoal = { enabled: true, chat: 5 }; }); g.phaseEndsAt = Infinity; g.phase = 'pause';
  assert.deepStrictEqual([g.snapshot().daily.count, g.snapshot().daily.target], [0, 5]);
  for (let i = 0; i < 4; i++) g.chat(U(i), 'hallo'); assert.strictEqual(g.snapshot().daily.count, 4); assert.strictEqual(g.snapshot().daily.done, false);
  g.chat(U(5), 'hallo'); assert.strictEqual(g.snapshot().daily.done, true); assert.ok(g.said.some(s => s.category === 'daily_done' && s.fallback === 'outcome_good')); assert.ok(g.snapshot().daily.target > 5, 'naechstes Tagesziel groesser');
  assert.ok(!JSON.stringify(g.snapshot()).includes('hallo'), 'kein Chattext im Zustand');
  const gOff = mk(c => { c.dailyGoal = { enabled: false, chat: 5 }; }); assert.strictEqual(gOff.snapshot().daily, null);
  const gl = mk(); gl.like(120, 120); assert.ok(gl.said.some(s => s.category === 'likes_ms') && gl.thx.some(t => t.kind === 'likes' && /100/.test(t.text)));
  const n = gl.said.filter(s => s.category === 'likes_ms').length; gl.like(5, 125); assert.strictEqual(gl.said.filter(s => s.category === 'likes_ms').length, n, 'Marke nur einmal');
  gl.like(200, 330); assert.ok(gl.thx.some(t => /250/.test(t.text)), 'naechste Marke');
}

// ---------- Zuschauer-Gedächtnis ----------
{
  let t = 1900000000000; const clk = () => t;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maxlive-aud-')); const file = path.join(dir, 'audience.json');
  const a = new Audience({ path: file, clock: clk });
  assert.strictEqual(a.seen({ id: 'x1', name: 'Mia' }), 'new'); assert.strictEqual(a.seen({ id: 'x1', name: 'Mia' }), null, 'pro Live nur einmal');
  assert.strictEqual(a.seen({ name: 'ohneId' }), null, 'ohne ID nichts');
  for (let i = 0; i < 20; i++) a.chatted({ id: 'x1', name: 'Mia' });
  a.save(); const raw = fs.readFileSync(file, 'utf8'); assert.ok(!/hallo/.test(raw) && JSON.parse(raw).users.x1.chats === 20, 'nur Zaehler, kein Text');
  t += 7 * 3600000; const b = new Audience({ path: file, clock: clk });
  assert.strictEqual(b.seen({ id: 'x1', name: 'Mia' }), 'back', 'nach 7 h: wieder da');
  t += 7 * 3600000; const c = new Audience({ path: file, clock: clk }); c.users.get('x1').visits = 3; c.session.clear();
  assert.strictEqual(c.seen({ id: 'x1', name: 'Mia' }), 'regular', 'viele Nachrichten und Besuche: Stammgast');
  // im Spiel: Streifen mit Namen, nie mit Chattext, nicht oefter als alle 15 s
  const g = mk(); g.join(U(1, 'Neu1')); assert.deepStrictEqual(g.thx.map(x => [x.kind, x.name]), [['welcome', 'Neu1']]); assert.ok(g.said.some(s => s.category === 'newviewer' && s.fallback[0] === 'join'));
  g.join(U(2, 'Neu2')); assert.strictEqual(g.thx.length, 1, 'Begruessungen gedrosselt'); advance(g, 16000); g.join(U(3, 'Neu3')); assert.strictEqual(g.thx.length, 2);
  g.join(U(1, 'Neu1')); assert.ok(g.said.some(s => s.category === 'join'), 'bekannte Person: normales Willkommen');
  const g2 = mk(c => { c.audience = { enabled: false }; }); g2.join(U(7)); assert.strictEqual(g2.thx.length, 0);
  const g3 = mk(); advance(g3, 20000); g3.chat(U(9, 'Chatter'), 'hallo ich bin neu'); assert.ok(g3.thx.some(x => x.kind === 'welcome' && x.name === 'Chatter'), 'auch ohne Beitritts-Meldung erkannt'); assert.ok(!JSON.stringify(g3.thx).includes('hallo'));
}

// ---------- Neue Mini-Spiele ----------
{
  const g = mk(); g.phase = 'pause'; g.phaseEndsAt = Infinity;
  const start = id => { const r = g.dir.startMini(id, { manual: true }); assert.ok(r.ok, id); return g.dir.mini; };
  // Wort-Quiz
  let m = start('wortquiz'); const firstQ = m.item.q; const sn = g.snapshot().mini; assert.ok(sn.q && sn.letters === m.word.length && !JSON.stringify(sn).includes('"' + m.word + '"'), 'Loesungswort nie im Zustand');
  assert.ok(!g.chat(U(1), 'falsch').game); const w = m.word; assert.ok(g.chat(U(2, 'Quiz2'), w.toLowerCase() + '!').game);
  let res = g.snapshot().mini; assert.strictEqual(res.state, 'result'); assert.strictEqual(res.result.winner.name, 'Quiz2'); assert.ok(g.said.some(s => s.category === 'quiz_win' && s.fallback === 'outcome_good')); assert.strictEqual(res.result.rank, 1);
  assert.ok(g.said.some(s => s.category === 'quiz_start'));
  advance(g, 10000);
  // keine Wiederholung derselben Frage
  const qs = new Set([firstQ]); for (let i = 0; i < 14; i++) { const mm = start('wortquiz'); qs.add(mm.item.q); g.dir.stopMini(); } assert.strictEqual(qs.size, 15, 'alle 15 Fragen einmal, bevor sich eine wiederholt');
  // Umfrage
  m = start('sollte-max'); assert.ok(/^Sollte Max/.test(g.snapshot().mini.q));
  g.chat(U(1), 'ja'); g.chat(U(2), 'JA'); g.chat(U(3), 'Nein'); g.chat(U(4), 'JA'); g.chat(U(1), 'nein'); assert.strictEqual(g.snapshot().mini.counts.JA, 3, 'erste Antwort zaehlt'); assert.ok(!g.chat(U(5), 'vielleicht').game);
  const k0 = g.konto; advance(g, 31000); res = g.snapshot().mini; assert.strictEqual(res.state, 'result'); assert.strictEqual(res.result.winner, null); assert.ok(/Mehrheit sagt JA \(3 : 1\)/.test(res.result.info), res.result.info); assert.ok(g.konto > k0, 'ab 3 Teilnehmern kleine Belohnung fuer alle');
  assert.ok(g.said.some(s => s.category === 'poll_result_yes')); assert.ok(g.topHelpers(10).length >= 4, 'Mitmachen zaehlt auf der Fan-Wand'); advance(g, 10000);
  // Ratespiel zum Tagesbetrag
  g.setKonto(1000); m = start('tagesbetrag'); g.chat(U(1), '990'); g.chat(U(2), '1.020'); g.chat(U(3), '5000'); g.chat(U(4), 'abc'); assert.strictEqual(g.snapshot().mini.players, 3);
  advance(g, 46000); res = g.snapshot().mini.result; assert.ok(/Kontostand war/.test(res.info)); assert.strictEqual(res.winner.name, 'Gast1', 'naechste Zahl gewinnt: 990 liegt naeher an 1.000 als 1.020'); advance(g, 10000);
  // Wuerfel (Zahl 1-6)
  m = start('wuerfel'); g.dir.mini.secret = 4; g.chat(U(1), '4'); g.chat(U(2), '7'); advance(g, 31000); assert.strictEqual(g.snapshot().mini.result.winner.name, 'Gast1'); advance(g, 10000);
  // waehrend einer Abstimmung bleibt alles wie gehabt
  g.phase = 'vote'; g.startDecision(); g.phase = 'vote'; start('wortquiz'); const left = g.snapshot().mini.left; advance(g, 20000); assert.ok(g.snapshot().mini.paused && Math.abs(g.snapshot().mini.left - left) < 1500, 'pausiert bei Abstimmung');
  assert.deepStrictEqual([g.parseVote('A'), g.parseVote('ja'), g.parseVote('2')], ['A', null, 'B']);
}

// ---------- Fan-Wand und Ehrenplatz ----------
{
  const g = mk(); g.phase = 'pause'; g.phaseEndsAt = Infinity;
  g.gift(U(1), 'Rose', 1, 10); assert.strictEqual(g.topHelpers(3).length, 0);
  g.follow(U(2)); g.share(U(2)); g.follow(U(3)); assert.deepStrictEqual(g.topHelpers(3).map(x => x.name), ['Gast2', 'Gast3']);
  assert.strictEqual(g.rankOf('v2'), 1); assert.strictEqual(g.rankOf('v3'), 2); assert.strictEqual(g.rankOf('nix'), null);
  const sn = JSON.stringify(g.snapshot()); assert.ok(!/topDonors/.test(sn) && /topHelpers/.test(sn));
  g.addPoints({ id: 'h<b>', name: '<b>Boese</b>' }, 2); assert.ok(!/[<>]/.test(JSON.stringify(g.topHelpers(5))), 'Namen bereinigt');
}

// ---------- Neue Inhalte ----------
{
  const c = store.loadConfig();
  assert.ok(c.goals.length >= 36 && c.goals.filter(x => !x.final).length >= 36);
  for (const id of ['schlafsack', 'fahrrad', 'laptop', 'bewerbungsfoto', 'monatskarte', 'mikrowelle', 'gitarre', 'skateboard', 'rucksack', 'wohnungsdepot', 'kueche', 'fuehrerschein', 'kaffeemaschine']) assert.ok(c.goals.some(x => x.id === id), id);
  const icons = fs.readFileSync(path.join(ROOT, 'public', 'icons.js'), 'utf8');
  for (const k of [...store.ICON_KEYS, 'chat']) assert.ok(new RegExp('\\b' + k + ': \\[').test(icons), 'Symbol ' + k);
  assert.ok(!/\brose: \[|geschenk: \[/.test(icons), 'keine Rosen-/Geschenk-Symbole mehr');
  assert.ok(!store.ICON_KEYS.includes('geschenk'));
  // neue Events: ohne Glücksspiel, Lotto-Event umgebaut
  assert.ok(!c.eventDefs.some(e => /lotto|gl(ü|ue)ck/i.test(e.id + e.title + e.text)));
  assert.ok(c.eventDefs.some(e => e.id === 'fund-strasse'));
  assert.ok(c.eventDefs.length - 17 >= 10 && c.challengeDefs.length - 8 >= 8 && c.minigameDefs.length - 3 >= 3);
  // Satzliste zur Freigabe vorhanden
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'lines5.src.json'), 'utf8')).max;
  const all = Object.entries(src).flatMap(([cat, o]) => Object.values(o).map(t => [cat, t]));
  assert.ok(all.length >= 150, 'mindestens 150 neue Saetze: ' + all.length);
  for (const [cat, t] of all) { assert.ok(!rules.find(t) && !rules.findGamble(t), 'neuer Satz sauber: ' + t); assert.ok(t.length >= 8 && t.length <= 200, 'Laenge: ' + t); }
  assert.ok(new Set(all.map(x => x[1])).size === all.length, 'keine doppelten Saetze');
  const existing = new Set(Object.values(bank).flat().filter(x => !/_n1\d\d\.mp3$/.test(x.file)).map(x => x.text));   // seit 1.16 sind Prioritaet-A-Saetze aufgenommen (Index n1xx) assert.ok(all.every(x => !existing.has(x[1])), 'keine Saetze doppelt zur vorhandenen Bank');
  // Rueckfall: ohne die neuen Clips laeuft alles ueber vorhandene Kategorien
  const g = mk(); g.said.length = 0; g.dir.startChallenge('likes100', { manual: true }); g.like(100, 100);
  const ok = g.said.find(s => s.category === 'challenge_ok'); assert.ok(ok && ok.fallback === 'outcome_good' && (bank.outcome_good || []).length, 'Challenge-Ende faellt auf vorhandene Kategorie zurueck');
  const sp = new Speech({ maxQueue: 5, main: c }, () => {}, rng, { clock }); const out = []; sp.send = m => out.push(m);
  sp.enqueue({ category: 'challenge_ok', fallback: 'outcome_good', priority: 5 }); assert.strictEqual(out.length, 1); assert.strictEqual(out[0].category, 'challenge_ok');
  sp.busyUntil = 0; sp.enqueue({ category: 'newviewer', fallback: ['join'], priority: 2 }); sp.busyUntil = 0; sp.pump(); assert.ok(out.length >= 2, 'newviewer ohne Clip -> join');
  sp.busyUntil = 0; sp.enqueue({ category: 'hint_ki', priority: 2 }); assert.ok(true, 'fehlende Kategorie ohne Fehler');
}
console.log('v1.13: Regel-Check, Sicherer Modus, Spielgeld-Kennzeichnung, Mitmach-Feld, Zuschauer-Gedächtnis, Mini-Spiele, Fan-Wand: ok');
