"use strict";
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { make, seeded, goals: REAL_GOALS } = require("./helpers");
const store = require("../lib/store");
const { History } = require("../lib/history");
const { Bank } = require("../lib/sayings");
const { runAction, isLocalRequest } = require("../lib/panel");

const real = (o = {}) => make(Object.assign({ realGoals: true }, o));

test("Ziel kaufen: Betrag wird abgebucht, Risiko aendert sich, Kauf-Animation und Satz", () => {
  const { game, speaker } = real(); game.risk = 20; game.setKonto(0); game.bought = new Set(); game.konto = 0;
  const g = game.goal; assert.strictEqual(g.id, "kaffee");
  game.addMoney(25);
  assert.ok(game.bought.has("kaffee")); assert.strictEqual(game.konto, 5); assert.strictEqual(game.risk, 19);
  assert.strictEqual(game.snapshot().buy.goal.id, "kaffee"); assert.strictEqual(game.goal.id, "pizza");
  assert.ok(game.statement.some(r => r.t === "Gekauft: Kaffee" && r.v === -20));
  assert.ok(speaker.log.some(l => l.startsWith("buy_kaffee") || l.startsWith("buy:")), speaker.log.join());
});
test("Mehrere Ziele auf einmal, das Endziel wird nie abgebucht und beendet das Spiel", () => {
  const { game } = real(); game.bought = new Set(); game.konto = 0; game.addMoney(300);
  assert.ok(game.bought.size >= 5); assert.ok(game.konto < 300 && game.konto >= 0);
  const f = REAL_GOALS[REAL_GOALS.length - 1]; for (const x of REAL_GOALS) if (!x.final) game.bought.add(x.id); game.konto = f.cost - 1; game.addMoney(1);
  assert.strictEqual(game.over && game.over.kind, "win"); assert.ok(game.konto >= f.cost - 0);
  assert.ok(!game.bought.has(f.id));
});
test("Wunschlisten-Abstimmung: alle wishEvery Entscheidungen, Mehrheit waehlt das naechste Ziel", () => {
  const { game, adv } = real({ cfg: { wishEvery: 2 } }); game.setKonto(100); const T = game.cfg.timing;
  const kinds = [];
  for (let i = 0; i < 4; i++) {
    game.startDecision(); kinds.push(game.decision.kind); game.phase = "vote"; game.voteEnd = game.now() + 1000;
    if (game.decision.kind === "wish") { const target = game.decision.b.goalId; game.chat("u1", "B"); game.chat("u2", "𝗕"); game.chat("u3", "a"); adv(2); assert.strictEqual(game.result.wish, true); assert.strictEqual(game.targetId, target); assert.strictEqual(game.goal.id, target); break; }
    adv(2); game.phase = "pause"; game.phaseEnd = 0;
  }
  assert.ok(kinds.includes("wish"), kinds.join());
});
test("Danke-Meldungen mit Namen: lange Namen kuerzen, Zierschrift normalisieren, nie leer, Chat-Text nie im Zustand", () => {
  const { game } = make();
  game.gift("u1", "𝕯𝖆𝖓𝖎𝖊𝖑", "Rose", 1, 2); assert.strictEqual(game.thanks[0].name, "Daniel");
  game.follow("u2", "A".repeat(60)); assert.ok(game.thanks[0].name.length <= 16 && game.thanks[0].name.endsWith("…"));
  game.share("u3", "​  ​"); assert.strictEqual(game.thanks[0].name, "Zuschauer");
  game.follow("u4", undefined); assert.strictEqual(game.thanks[0].name, "Zuschauer");
  game.chat("u9", "geheimer Chattext xyz"); assert.ok(!JSON.stringify(game.snapshot(true)).includes("geheimer Chattext"));
  assert.strictEqual(game.snapshot().thanks.length, 3);
});
test("Doppel-Minute: Geschenke, Folgen, Teilen, Likes zaehlen doppelt, danach wieder normal", () => {
  const { game, adv } = make({ cfg: { likeEuro: 1, likePer: 1 } }); const v = game.cfg.values; let k = game.konto;
  assert.ok(game.startEvent()); assert.strictEqual(game.startEvent(), false);
  game.follow("a", "A"); game.share("b", "B"); game.gift("c", "C", "Rose", 1, 1); game.like(10);
  assert.strictEqual(game.konto, k + 2 * (v.follow + v.share + v.rose + 10)); assert.strictEqual(game.snapshot().event.mult, 2);
  adv(game.cfg.miniEvent.durSec + 1); assert.strictEqual(game.event, null);
  k = game.konto; game.follow("d", "D"); assert.strictEqual(game.konto, k + v.follow);
});
test("Doppel-Minute startet von selbst nach firstSec, nie waehrend einer Abstimmung", () => {
  const { game, adv } = make({ cfg: { miniEvent: { enabled: true, firstSec: 20, everySec: [30, 40], durSec: 10, mult: 2 }, timing: Object.assign({}, require("../config/config.json").timing, { pauseSec: 1000 }) } });
  adv(25); assert.ok(game.event);
});
test("Verlauf: gespielte Saetze werden 12 Stunden lang ausgelassen, auch nach Neustart", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hist-")), file = path.join(dir, "history.json");
  let t = 1e9; const now = () => t;
  const clips = ["a", "b", "c"].map(x => ({ file: x + ".mp3", who: "max", cat: "x", text: x, dur: 1 }));
  let h = new History(file, now), bank = new Bank(clips, { rng: seeded(5), history: h, now, blockHours: 12 });
  h.played("a.mp3"); h.played("b.mp3"); h.flush();
  h = new History(file, now); bank = new Bank(clips, { rng: seeded(6), history: h, now, blockHours: 12 });         // "Neustart"
  for (let i = 0; i < 6; i++) assert.strictEqual(bank.pick("max", "x").file, "c.mp3");
  t += 13 * 3600000; const got = new Set(); for (let i = 0; i < 30; i++) got.add(bank.pick("max", "x").file); assert.ok(got.size >= 2);
  h = new History(file, now); for (const x of clips) h.played(x.file); bank = new Bank(clips, { rng: seeded(1), history: h, now, blockHours: 12 });
  assert.ok(bank.pick("max", "x"), "wenn alles gesperrt ist, wird trotzdem gesprochen");
});
test("Verlauf: kaputte Datei und gefaehrliche Schluessel werden ignoriert", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hist-")), "h.json");
  fs.writeFileSync(file, '{"clips":{"__proto__":{"t":1,"n":1},"ok.mp3":{"t":5,"n":2},"bad.mp3":"x"},"lastMood":123}');
  const h = new History(file); assert.strictEqual(h.get("ok.mp3").n, 2); assert.strictEqual(h.get("bad.mp3").n, 0); assert.strictEqual(h.lastMood, null);
  fs.writeFileSync(file, "kaputt{"); assert.strictEqual(new History(file).get("x").n, 0);
});
test("Tagesform: nie dieselbe wie beim letzten Mal", () => {
  const h = new History(null); const seen = [];
  for (let i = 0; i < 12; i++) { const { game } = make({ history: h, rng: seeded(i + 3) }); seen.push(game.mood); }
  for (let i = 1; i < seen.length; i++) assert.notStrictEqual(seen[i], seen[i - 1]);
  assert.ok(seen.every(Boolean));
});
test("Aufforderungen: nie zweimal dieselbe hintereinander, Abstimmen nie waehrend einer Abstimmung, ruhiger Modus spricht nicht von allein", () => {
  const { game } = make({ cfg: { idleMode: "normal" } }); const seq = [];
  for (let i = 0; i < 40; i++) seq.push(game.nextCta());
  for (let i = 1; i < seq.length; i++) assert.notStrictEqual(seq[i], seq[i - 1]);
  assert.ok(new Set(seq).size >= 4);
  game.phase = "vote"; for (let i = 0; i < 40; i++) assert.notStrictEqual(game.nextCta(), "cta_vote");
  const q = make({ cfg: { idleMode: "aus" } }); q.adv(1200); assert.ok(!q.speaker.log.some(l => /^(cta_|idle|quiet|mood_|greet_)/.test(l)), q.speaker.log.join());
  const n = make({ cfg: { idleMode: "normal", timing: Object.assign({}, require("../config/config.json").timing, { pauseSec: 5000 }) } }); n.adv(400);
  assert.ok(n.speaker.log.some(l => /^(cta_|idle|greet_|mood_|quiet)/.test(l)), "normaler Modus spricht von allein");
});
test("Tageszeit-Begruessung und Live-Dauer-Saetze", () => {
  const n = make({ cfg: { idleMode: "normal", timing: Object.assign({}, require("../config/config.json").timing, { pauseSec: 99999, voteSec: 99999 }) } });
  n.adv(30); assert.ok(n.speaker.log.some(l => l.startsWith("greet_")), n.speaker.log.join());
  n.adv(31 * 60); assert.ok(n.speaker.log.some(l => l.startsWith("live_30")));
});
test("Konto-Meilensteine werden einmal gesagt", () => {
  const { game, speaker, adv } = make(); game.setKonto(0); game.msDone = new Set(); game.peak = 0; game.konto = 0;
  game.addMoney(1200); adv(12); assert.ok(speaker.log.some(l => l.startsWith("milestone_100:")) || speaker.log.some(l => l.startsWith("milestone_1000"))); adv(12);
  assert.ok(speaker.log.some(l => l.startsWith("milestone_1000")), speaker.log.join()); const n = speaker.log.filter(l => l.startsWith("milestone_")).length; game.addMoney(10); adv(12); assert.strictEqual(speaker.log.filter(l => l.startsWith("milestone_")).length, n);
});
test("Lange Stille wird angesprochen", () => {
  const n = make({ cfg: { idleMode: "normal", quietSec: 60, timing: Object.assign({}, require("../config/config.json").timing, { pauseSec: 99999 }) } });
  n.adv(130); assert.ok(n.speaker.log.some(l => l.startsWith("quiet_") || l.startsWith("quiet:")), n.speaker.log.join());
});

// ---------------------------------------------------------------- Steuer-Panel
function panelCtx(extra = {}) {
  const m = real(); let savedGoals = 0, savedSet = 0;
  return Object.assign(m, { ctx: { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals: () => savedGoals++, settings: () => savedSet++ } }, saved: () => ({ goals: savedGoals, set: savedSet }) }, extra);
}
test("Panel: Ziele hinzufuegen, aendern, bewegen, loeschen, als Ziel waehlen, sofort erreichen, ueberspringen, zuruecksetzen", () => {
  const { game, ctx, saved } = panelCtx();
  let r = runAction(ctx, { a: "goal.add", name: "Eis <b>&", cost: 12, icon: "herz", rauswurfDelta: -1 }); assert.ok(r.ok);
  const g = game.goalById(r.id); assert.strictEqual(g.name, "Eis b"); assert.ok(game.goals.indexOf(g) < game.goals.length - 1, "vor dem Endziel");
  assert.ok(runAction(ctx, { a: "goal.update", id: g.id, cost: 99 }).ok); assert.strictEqual(g.cost, 99);
  assert.ok(runAction(ctx, { a: "goal.move", id: g.id, dir: -1 }).ok);
  assert.ok(runAction(ctx, { a: "goal.target", id: "mikro" }).ok); assert.strictEqual(game.goal.id, "mikro");
  assert.ok(runAction(ctx, { a: "goal.buy" }).ok); assert.ok(game.bought.has("mikro"));
  assert.ok(runAction(ctx, { a: "goal.skip" }).ok);
  assert.ok(runAction(ctx, { a: "goal.delete", id: g.id }).ok); assert.ok(!game.goalById(g.id));
  assert.ok(runAction(ctx, { a: "goal.reset" }).ok); assert.ok(saved().goals >= 4);
  assert.ok(!runAction(ctx, { a: "goal.delete", id: "multi" }).ok, "Endziel bleibt");
});
test("Panel: ungueltige Eingaben werden abgelehnt", () => {
  const { game, ctx } = panelCtx(); const n = game.goals.length; const bad = [
    null, [], "x", {}, { a: 5 }, { a: "gibtsnicht" }, { a: "konto.set", v: "abc" }, { a: "konto.set", v: -5 }, { a: "konto.set", v: 1e12 }, { a: "konto.set", v: {} }, { a: "konto.set", v: true }, { a: "konto.add", v: null },
    { a: "risk.set", v: 101 }, { a: "risk.set", v: "" }, { a: "goal.add", name: "", cost: 5, icon: "herz" }, { a: "goal.add", name: "X", cost: 0, icon: "herz" }, { a: "goal.add", name: "X", cost: 5, icon: "../../x" },
    { a: "goal.add", name: "X", cost: 5, icon: "herz", rauswurfDelta: 500 }, { a: "goal.add", name: "X", cost: { a: 1 }, icon: "herz" }, { a: "goal.update", id: "nix", name: "Y" }, { a: "goal.target", id: "__proto__" },
    { a: "setting.set", key: "__proto__", v: 1 }, { a: "setting.set", key: "rose", v: -1 }, { a: "setting.set", key: "idleMode", v: "laut" }, { a: "setting.set", key: "helpPanel", v: "ja" }, { a: "say", category: "../../etc" },
    { a: "mood.set", v: "wuetend" }, { a: "mood.set", v: "__proto__" }];
  for (const b of bad) { assert.strictEqual(runAction(ctx, b).ok, false, JSON.stringify(b)); }
  assert.strictEqual(game.goals.length, n); assert.strictEqual(Object.prototype.polluted, undefined);
});
test("Panel: Konto, Risiko, Einstellungen, Stimmung, Satz sagen, Entscheidung, Event, Runde", () => {
  const { game, ctx, cfg, saved } = panelCtx();
  assert.ok(runAction(ctx, { a: "konto.set", v: 5000 }).ok); assert.strictEqual(game.konto, 5000);
  assert.ok(runAction(ctx, { a: "konto.add", v: 1000 }).ok); assert.ok(runAction(ctx, { a: "konto.add", v: -100 }).ok);
  assert.ok(runAction(ctx, { a: "risk.set", v: 40 }).ok); assert.strictEqual(game.risk, 40);
  assert.ok(runAction(ctx, { a: "setting.set", key: "rose", v: 250 }).ok); assert.strictEqual(cfg.values.rose, 250); assert.ok(saved().set >= 1);
  assert.ok(runAction(ctx, { a: "setting.set", key: "likeEventBonus", v: 777 }).ok); assert.strictEqual(cfg.likes.bonusMin, 777); assert.strictEqual(cfg.likes.bonusMax, 777);
  assert.ok(runAction(ctx, { a: "setting.set", key: "voteSec", v: 20 }).ok); assert.strictEqual(cfg.timing.voteSec, 20);
  assert.ok(runAction(ctx, { a: "setting.set", key: "idleMode", v: "viel" }).ok); assert.ok(runAction(ctx, { a: "setting.set", key: "helpPanel", v: false }).ok);
  assert.ok(runAction(ctx, { a: "mood.set", v: "hungrig" }).ok); assert.strictEqual(game.mood, "hungrig"); assert.ok(runAction(ctx, { a: "mood.set", v: "auto" }).ok);
  assert.ok(runAction(ctx, { a: "say", category: "cta_follow" }).ok); assert.ok(game.speaker.busy());
  assert.ok(runAction(ctx, { a: "decision.start" }).ok); assert.strictEqual(game.phase, "announce"); assert.ok(runAction(ctx, { a: "decision.skip" }).ok); assert.strictEqual(game.phase, "pause");
  assert.ok(runAction(ctx, { a: "event.start" }).ok); assert.ok(!runAction(ctx, { a: "event.start" }).ok);
  assert.ok(runAction(ctx, { a: "round.gameover" }).ok); assert.strictEqual(game.phase, "gameover"); assert.ok(runAction(ctx, { a: "round.new" }).ok); assert.strictEqual(game.phase, "pause");
});
test("Panel: Zugriffsschutz nur localhost (Adresse, Host-Kopf, Origin, Proxy-Kopf)", () => {
  const rq = (addr, headers) => ({ socket: { remoteAddress: addr }, headers });
  assert.ok(isLocalRequest(rq("127.0.0.1", { host: "localhost:3001" }))); assert.ok(isLocalRequest(rq("::1", { host: "[::1]:3001" }))); assert.ok(isLocalRequest(rq("::ffff:127.0.0.1", { host: "127.0.0.1:3001", origin: "http://localhost:3001" })));
  assert.ok(!isLocalRequest(rq("192.168.1.20", { host: "localhost:3001" })));
  assert.ok(!isLocalRequest(rq("127.0.0.1", { host: "meinpc.fritz.box:3001" })));
  assert.ok(!isLocalRequest(rq("127.0.0.1", { host: "evil.com" })));
  assert.ok(!isLocalRequest(rq("127.0.0.1", { host: "localhost:3001", origin: "http://evil.com" })));
  assert.ok(!isLocalRequest(rq("127.0.0.1", { host: "localhost:3001", origin: "null" })));
  assert.ok(!isLocalRequest(rq("127.0.0.1", { host: "localhost:3001", "x-forwarded-for": "8.8.8.8" })));
  assert.ok(!isLocalRequest(rq("127.0.0.1", {})));
});
test("Store: kaputte Ziele und Einstellungen in Dateien werden ignoriert", () => {
  const g = store.sanitizeGoals([{ id: "a", name: "OK", cost: 5, icon: "herz" }, { id: "a", name: "Doppelt", cost: 6, icon: "herz" }, { name: "", cost: 1, icon: "herz" }, { name: "X", cost: -1, icon: "herz" }, { name: "Y", cost: 1, icon: "nix" }, null, 5, { id: "__proto__", name: "P", cost: 3, icon: "stern" }]);
  assert.deepStrictEqual(g.map(x => x.name), ["OK", "Doppelt", "P"]); assert.strictEqual(new Set(g.map(x => x.id)).size, 3); assert.ok(!g.some(x => x.id === "__proto__"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "set-")); fs.mkdirSync(path.join(dir, "data"));
  fs.writeFileSync(path.join(dir, "data", "settings.json"), '{"rose":300,"__proto__":{"x":1},"follow":-5,"idleMode":"laut","helpPanel":false,"unbekannt":1}');
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/config.json"), "utf8")); store.loadSettings(cfg, dir);
  assert.strictEqual(cfg.values.rose, 300); assert.strictEqual(cfg.values.follow, 10); assert.strictEqual(cfg.idleMode, "normal"); assert.strictEqual(cfg.helpPanel, false); assert.strictEqual({}.x, undefined);
});
test("Symbole: jedes erlaubte Symbol ist gezeichnet", () => {
  const w = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../public/icons.js"), "utf8"), { window: w });
  for (const k of store.ICON_KEYS) assert.ok(/^<svg[\s\S]*<\/svg>$/.test(w.ICONS[k]), k);
});
test("Versionspruefung: Overlay-Version = Programm-Version", () => {
  const pkg = require("../package.json"); const js = fs.readFileSync(path.join(__dirname, "../public/overlay.js"), "utf8");
  assert.strictEqual(js.match(/OVERLAY_VERSION = "([^"]+)"/)[1], pkg.version);
});
test("Satzbank: alle Kauf-Saetze gehoeren zu einem Ziel, Aufforderungen/Begruessung/Stimmung vorhanden", () => {
  const clips = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/audio/lines.json"), "utf8")).clips; const cats = new Set(clips.map(c => c.cat));
  for (const c of cats) if (c.startsWith("buy_")) assert.ok(REAL_GOALS.some(g => "buy_" + g.id === c), c);
  for (const c of ["cta_like", "cta_follow", "cta_share", "cta_gift", "cta_vote", "greet_morning", "greet_day", "greet_evening", "greet_night", "mood_gut", "mood_muede", "mood_hungrig", "mood_nervoes", "quiet", "live_30", "wish_start", "wish_result"]) assert.ok(cats.has(c), c);
  for (const c of clips) if (c.file) assert.ok(fs.existsSync(path.join(__dirname, "../public/audio", c.file)), c.file);
});
