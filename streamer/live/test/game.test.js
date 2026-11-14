"use strict";
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const { make, seeded, config, goals, decisions } = require("./helpers");

const toVote = g => { g.startDecision(); g.phaseEnd = g.now(); g.tick(); return g; };

test("Konfiguration: 12+ Entscheidungen mit allen Pflichtfeldern, 15-25 Ziele mit Symbol und Endziel", () => {
  assert.ok(decisions.length >= 12, "nur " + decisions.length);
  for (const d of decisions) {
    assert.ok(d.id && d.question && d.a && d.b, d.id);
    for (const o of [d.a, d.b]) {
      for (const k of ["title", "win", "lose", "chance", "riskWin", "riskLose", "textWin", "textLose"]) assert.ok(o[k] !== undefined, d.id + "." + k);
      assert.ok(o.chance >= 0 && o.chance <= 100);
    }
  }
  assert.strictEqual(new Set(decisions.map(d => d.id)).size, decisions.length);
  const { ICON_KEYS } = require("../lib/store");
  assert.ok(goals.length >= 15 && goals.length <= 25, "Ziele: " + goals.length);
  assert.strictEqual(new Set(goals.map(g => g.id)).size, goals.length);
  for (let i = 0; i < goals.length; i++) { const g = goals[i]; assert.ok(ICON_KEYS.includes(g.icon), g.id + " Symbol"); assert.ok(g.cost > 0 && g.name, g.id); if (i) assert.ok(g.cost > goals[i - 1].cost, g.name + " aufsteigend"); }
  assert.ok(goals[goals.length - 1].final === true && goals.filter(g => g.final).length === 1);
  assert.ok(goals.filter(g => g.cost <= 150).length >= 5, "viele kleine Schritte");
});
test("Alle Clips aus lines.json existieren als Datei", () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/audio/lines.json"), "utf8")).clips;
  for (const c of j) if (c.file) assert.ok(fs.existsSync(path.join(__dirname, "../public/audio", c.file)), c.file); else assert.ok(c.text && c.dur, "Textzeile");
});
test("Phasen laufen: Pause -> Ankuendigung -> Abstimmung -> Ergebnis -> Pause", () => {
  const { game, adv } = make(); const T = config.timing;
  assert.strictEqual(game.phase, "pause");
  adv(T.pauseSec); assert.strictEqual(game.phase, "announce");
  adv(T.announceSec); assert.strictEqual(game.phase, "vote");
  adv(T.voteSec); assert.strictEqual(game.phase, "result");
  adv(T.resultSec); assert.strictEqual(game.phase, "pause");
});
test("Eine Stimme pro Zuschauer, die letzte zaehlt; Stimmen aus der Pause gelten fuer die naechste Abstimmung", () => {
  const { game, adv } = make();
  game.chat("u1", "A"); game.chat("u2", "B"); game.chat("u2", "A");              // in der Pause
  assert.deepStrictEqual(game.counts(), { a: 0, b: 0 });
  adv(config.timing.pauseSec + config.timing.announceSec); assert.strictEqual(game.phase, "vote");
  assert.deepStrictEqual(game.counts(), { a: 2, b: 0 });
  game.chat("u1", "B"); game.chat("u3", "b!"); game.chat("u1", "hallo");
  assert.deepStrictEqual(game.counts(), { a: 1, b: 2 });
});
test("Ergebnis: Mehrheit gewinnt, Gleichstand und keine Stimmen entscheiden per Zufall", () => {
  let { game } = make(); toVote(game); game.chat("a", "A"); game.chat("b", "A"); game.chat("c", "B"); game.voteEnd = game.now(); game.tick();
  assert.strictEqual(game.result.winner, "A"); assert.strictEqual(game.result.kind, "normal");
  ({ game } = make()); toVote(game); game.chat("a", "A"); game.chat("b", "B"); game.voteEnd = game.now(); game.tick(); assert.strictEqual(game.result.kind, "tie");
  ({ game } = make()); toVote(game); game.voteEnd = game.now(); game.tick(); assert.strictEqual(game.result.kind, "novotes"); assert.ok(["A", "B"].includes(game.result.winner));
});
test("Ergebnis wirkt auf Konto und Risiko (Erfolg und Pech)", () => {
  const dec = [{ id: "t", question: "?", a: { title: "a", win: 200, lose: -80, chance: 100, riskWin: -5, riskLose: 9, textWin: "ja", textLose: "nein" }, b: { title: "b", win: 1, lose: -1, chance: 0, riskWin: 0, riskLose: 20, textWin: "", textLose: "pech" } }];
  let { game } = make({ decisions: dec }); game.risk = 30; const k0 = game.konto; toVote(game); game.chat("x", "A"); game.voteEnd = game.now(); game.tick();
  assert.strictEqual(game.konto, k0 + 200); assert.strictEqual(game.risk, 25); assert.strictEqual(game.result.ok, true);
  ({ game } = make({ decisions: dec })); game.addMoney(500); game.risk = 30; toVote(game); game.chat("x", "B"); game.voteEnd = game.now(); game.tick();
  assert.strictEqual(game.result.ok, false); assert.strictEqual(game.risk, 50); assert.strictEqual(game.konto, 550 - 1 > 0 ? 549 : 0);
});
test("Konto sinkt nie unter null", () => { const { game } = make(); game.addMoney(-9999); assert.strictEqual(game.konto, 0); });
test("Geschenke: Rose = 100 Euro, andere nach Diamanten, Serien, Obergrenze, Top-Spender", () => {
  const { game } = make(); const k = game.konto;
  game.gift("u1", "Lisa", "Rose", 1, 3); assert.strictEqual(game.konto, k + 300);
  game.gift("u2", "Tom", "Finger Heart", 5, 1); assert.strictEqual(game.konto, k + 300 + 5 * config.values.perDiamond);
  game.gift("u3", "Big", "Lion", 29999, 1); assert.strictEqual(game.konto, k + 300 + 50 + config.values.maxPerGift);
  assert.strictEqual(game.topDonors()[0].name, "Big"); assert.strictEqual(game.topDonors().length, 3);
  assert.strictEqual(game.snapshot().ticker.length, 3);
});
test("Follow und Teilen zaehlen nach config", () => {
  const { game } = make(); const k = game.konto; game.follow("a", "A"); game.share("b", "B");
  assert.strictEqual(game.konto, k + config.values.follow + config.values.share);
});
test("Likes: Geld je N Likes und alle 1000 ein Glücks-Event", () => {
  const { game } = make({ cfg: { likeEuro: 0 } }); const k = game.konto;
  game.like(600); assert.strictEqual(game.konto, k); game.like(500);
  assert.ok(game.konto >= k + config.likes.bonusMin && game.konto <= k + config.likes.bonusMax);
  assert.ok(game.snapshot().luck);
  const k2 = game.konto; game.like(10, 2100); assert.ok(game.konto > k2);          // Gesamtzahl von TikTok springt ueber die 2000
  const m = make({ cfg: { likeEuro: 1, likePer: 10, likes: { step: 1000000, bonusMin: 0, bonusMax: 0 } } });
  const k3 = m.game.konto; m.game.like(95); assert.strictEqual(m.game.konto, k3 + 9); m.game.like(5); assert.strictEqual(m.game.konto, k3 + 10);   // Rest wird mitgezaehlt
});
test("Miete: bezahlt, wenn genug Geld da ist; sonst steigt das Risiko stark", () => {
  const { game } = make(); game.addMoney(2000); game.risk = 30; game.doRent();
  assert.strictEqual(game.rentsPaid, 1); assert.ok(game.konto < 2000 + 1); assert.ok(game.risk < 30);
  const r = make(); r.game.doRent(); assert.ok(r.game.risk >= config.rent.riskOnFail); assert.strictEqual(r.game.rentsPaid, 0);
  assert.ok(r.game.rentAmount() >= config.rent.base);
});
test("Risiko 100 %: Game Over, danach neue Runde bei Startgeld", () => {
  const { game, adv } = make(); game.addMoney(900); game.addRisk(100);
  assert.strictEqual(game.phase, "gameover"); assert.ok(game.snapshot().over);
  adv(config.timing.gameOverSec + 1); assert.strictEqual(game.round, 2); assert.strictEqual(game.konto, config.startKonto); assert.strictEqual(game.risk, 0); assert.strictEqual(game.bought.size, 0);
  assert.strictEqual(game.phase, "pause");
});
test("Die Vermieterin erscheint bei hohem Risiko oder faelliger Miete", () => {
  const { game } = make(); assert.strictEqual(game.snapshot().landlordAtDoor, false);
  game.addRisk(80); assert.strictEqual(game.snapshot().landlordAtDoor, true);
});
test("Hohes Risiko loest Kowalski aus, jede Figur spricht nur einzeln", () => {
  const { game, speaker } = make(); game.addRisk(75); assert.ok(speaker.log.some(l => l.startsWith("risk_high")));
  assert.ok(speaker.active()); assert.strictEqual(typeof speaker.active().who, "string");
});
test("Snapshot enthaelt alles fuer das Overlay (auch in der Pause)", () => {
  const { game } = make(); const s = game.snapshot(true);
  for (const k of ["konto", "risk", "goals", "goalId", "help", "event", "mood", "thanks", "values", "rent", "decision", "max", "likes", "topDonors", "ticker", "phase", "debug"]) assert.ok(k in s, k);
  assert.strictEqual(s.decision.waiting, true);
  toVote(game); const v = game.snapshot(); assert.strictEqual(v.decision.waiting, undefined); assert.ok(v.decision.a.title);
});
test("Eine Entscheidung wiederholt sich erst, wenn alle einmal dran waren", () => {
  const { game } = make(); const seen = [];
  for (let i = 0; i < decisions.length; i++) seen.push(game.nextDecision().id);
  assert.strictEqual(new Set(seen).size, decisions.length);
});
test("Zustand speichern und laden", () => {
  const a = make(); a.game.addMoney(777); a.game.addRisk(33); const d = a.game.dump();
  const b = make(); b.game.load(d); assert.strictEqual(b.game.konto, a.game.konto); assert.strictEqual(b.game.risk, 33);
});
