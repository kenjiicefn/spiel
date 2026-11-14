"use strict";
const test = require("node:test"), assert = require("node:assert");
const { make, seeded } = require("./helpers");
const { runAction } = require("../lib/panel");
const T = require("../config/config.json").timing;
const quiet = (extra = {}) => make({ cfg: Object.assign({ idleMode: "aus" }, extra) });

test("Like-Rush: genug Likes in der Zeit = Bonus, sonst verpasst; Banner-Zustand im Snapshot", () => {
  const { game, adv } = quiet(); const k = game.konto; assert.ok(game.startRush()); assert.strictEqual(game.startRush(), false);
  game.like(60); assert.strictEqual(game.snapshot().mini.count, 60); assert.strictEqual(game.snapshot().mini.kind, "rush");
  game.like(70); assert.strictEqual(game.mini.state, "win"); assert.ok(game.konto >= k + game.cfg.mini.rush.bonus);
  adv(7); assert.strictEqual(game.mini, null);
  const m = quiet(); m.game.startRush(); m.game.like(10); m.adv(m.game.cfg.mini.rush.durSec + 1); assert.strictEqual(m.game.mini.state, "fail");
});
test("Kowalski-Alarm: Zuschauer schreiben A (zaehlt nicht als Stimme), jeder nur einmal; Erfolg senkt Risiko und schiebt die Miete", () => {
  const { game, adv } = quiet(); game.risk = 30; const rent = game.rent.nextAt;
  assert.ok(game.startAlarm()); assert.strictEqual(game.snapshot().landlordAtDoor, true);
  game.chat("u1", "A"); game.chat("u1", "a"); game.chat("u2", "𝗔"); game.chat("u3", "B"); assert.strictEqual(game.mini.count, 3); assert.deepStrictEqual(game.counts(), { a: 0, b: 0 }); assert.strictEqual(Object.keys(game.pending).length, 0);
  game.chat("u4", "A"); game.chat("u5", "A"); assert.strictEqual(game.mini.state, "win"); assert.ok(game.risk < 30); assert.ok(game.rent.nextAt > rent);
  adv(7); assert.strictEqual(game.mini, null);
});
test("Kowalski-Alarm: zu wenige Antworten = Risiko steigt; nur in der Pause; Entscheidung wartet waehrend des Alarms", () => {
  const { game, adv } = quiet(); game.risk = 10; game.startAlarm(); game.chat("u1", "A");
  adv(game.cfg.mini.alarm.durSec - 1); assert.strictEqual(game.phase, "pause"); assert.notStrictEqual(game.phase, "announce");
  adv(2); assert.strictEqual(game.mini.state, "fail"); assert.ok(game.risk >= 10 + game.cfg.mini.alarm.riskFail - 1);
  const m = quiet(); m.game.phase = "vote"; assert.strictEqual(m.game.startAlarm(), false);
});
test("Glücksrad: Rose startet es, Mindestabstand, alle Ausgaenge wirken richtig", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini)); const { game, adv } = quiet({ mini: ON, safeMode: false }); const k = game.konto; game.gift("u1", "Lisa", "Rose", 1, 1);
  assert.strictEqual(game.mini.kind, "wheel"); assert.ok(game.snapshot().mini.label); assert.ok(game.konto > k);
  const key = game.mini.until; game.gift("u2", "Tom", "Rose", 1, 1); assert.strictEqual(game.mini.until, key, "Mindestabstand");
  const seen = new Set();
  for (let i = 0; i < 600; i++) { const m = quiet({ idleMode: "aus" }); m.game.rng = Math.random; m.game.risk = 30; const k0 = m.game.konto; assert.ok(m.game.maybeWheel("X", true)); seen.add(m.game.mini.id);
    if (m.game.mini.id === "risk") assert.strictEqual(m.game.risk, 20); if (m.game.mini.id === "jackpot") assert.ok(m.game.konto >= k0 + 2000); if (m.game.mini.id === "double") assert.ok(m.game.event); if (m.game.mini.id === "niete") assert.strictEqual(m.game.konto, k0); }
  assert.ok(["cash100", "cash250", "cash500", "jackpot", "risk", "double", "niete"].every(x => seen.has(x)), [...seen].join());
  adv(8); assert.strictEqual(game.mini, null);
});
test("Follow-Serie: alle 5 Follower gibt es einen Bonus", () => {
  const { game } = quiet(); const v = game.cfg.values.follow, b = game.cfg.followStreak.bonus; const k = game.konto;
  for (let i = 0; i < 5; i++) game.follow("f" + i, "F" + i); assert.strictEqual(game.konto, k + 5 * v + b);
});
test("Mini-Spiele starten von selbst (Like-Rush, Kowalski-Alarm in der Pause) und lassen sich im Panel abschalten", () => {
  const a = quiet({ mini: { rush: { enabled: true, firstSec: 10, everySec: [30, 40], durSec: 20, target: 50, bonus: 100 }, alarm: { enabled: false }, wheel: { enabled: true, minGapSec: 90 } } }); a.adv(12); assert.strictEqual(a.game.mini && a.game.mini.kind, "rush");
  const b = quiet({ mini: { rush: { enabled: false }, alarm: { enabled: true, firstSec: 5, everySec: [30, 40], durSec: 10, need: 3 }, wheel: { enabled: true, minGapSec: 90 } } }); b.adv(7); assert.strictEqual(b.game.mini && b.game.mini.kind, "alarm");
  const c = quiet({ safeMode: false, mini: { rush: { enabled: false }, alarm: { enabled: false }, wheel: { enabled: false } } }); c.adv(2000); assert.strictEqual(c.game.mini, null); c.game.gift("u", "U", "Rose", 1, 1); assert.strictEqual(c.game.mini, null);
});
test("Panel: Mini-Spiele per Knopf, Schalter ueber Einstellungen", () => {
  const m = quiet(); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "mini.wheel" }).ok); m.adv(8); assert.ok(runAction(ctx, { a: "mini.rush" }).ok); assert.ok(!runAction(ctx, { a: "mini.alarm" }).ok);
  assert.ok(runAction(ctx, { a: "setting.set", key: "rushOn", v: false }).ok); assert.strictEqual(m.cfg.mini.rush.enabled, false);
  assert.ok(!runAction(ctx, { a: "setting.set", key: "rushOn", v: "ja" }).ok);
});

test("TikTok-sicherer Modus: Geschenke starten kein Glücksrad, keine Geschenk-Aufforderungen, Banner ohne Rose/Geschenk, Teilen startet das Rad", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini));
  const { game } = quiet({ mini: ON }); assert.strictEqual(game.cfg.safeMode, true);
  game.gift("u1", "Lisa", "Rose", 1, 1); assert.strictEqual(game.mini, null, "Rose startet im sicheren Modus kein Rad");
  game.share("u2", "Tom"); assert.strictEqual(game.mini && game.mini.kind, "wheel");
  const seq = []; for (let i = 0; i < 60; i++) seq.push(game.nextCta()); assert.ok(!seq.includes("cta_gift"));
  assert.strictEqual(game.snapshot().help.safe, true);
});
test("TikTok-sicherer Modus: Clips mit Geschenk-Aufforderung werden nie gespielt (Reaktions-Danke bleibt)", () => {
  const { isGiftAsk, recat, MILD } = require("../lib/safe"); const { Bank } = require("../lib/sayings");
  const clips = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../public/audio/lines.json"), "utf8")).clips;
  recat(clips); const bank = new Bank(clips, { reject: c => isGiftAsk(c) });
  for (const cat of ["cta_gift", "idle", "mood_hungrig", "cta_share", "event_start", "wheel_start"]) for (let i = 0; i < 200; i++) { const c = bank.pick("max", cat); if (c) assert.ok(!isGiftAsk(c), c.text); }
  assert.strictEqual(bank.pick("max", "cta_gift"), null);
  for (const cat of ["rose", "gift_small", "gift_big", "gift_huge", "topdonor_new"]) assert.ok(bank.pick("max", cat), cat + " Danke-Sätze bleiben");
  assert.ok(bank.pick("max", "cta_follow") && bank.pick("max", "idle"));
  const flagged = clips.filter(isGiftAsk); assert.ok(flagged.length >= 12 && flagged.length < 40, "gesperrte Clips: " + flagged.length);
  for (let i = 0; i < 50; i++) { const c = bank.pick("max", "gift_mention"); assert.ok(c && MILD.has(c.text), "weicher Hinweis"); }
});

test("Geschenk-Hinweis: nur selten (Standard alle 15-25 Minuten), einmal weich, Banner zeigt Rose/Geschenk kurz, danach wieder nicht", () => {
  const { isGiftAsk, recat } = require("../lib/safe"); const { Bank } = require("../lib/sayings");
  const clips = recat(JSON.parse(JSON.stringify(require("../test/helpers").clips || JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../public/audio/lines.json"), "utf8")).clips)));
  const m = make({ clips, cfg: { idleMode: "normal", giftMention: { everySec: [300, 300], showSec: 20 }, quietSec: 9999, timing: Object.assign({}, T, { pauseSec: 99999 }) } });
  m.bank.reject = c => isGiftAsk(c);
  const mentions = () => m.speaker.log.filter(l => l.startsWith("gift_mention")).length;
  m.adv(290); assert.strictEqual(mentions(), 0, "nicht vor der Zeit"); m.adv(25); assert.strictEqual(mentions(), 1);
  assert.strictEqual(m.game.snapshot().help.giftShow, true); m.adv(25); assert.strictEqual(m.game.snapshot().help.giftShow, false);
  m.adv(100); assert.strictEqual(mentions(), 1, "nicht zweimal kurz hintereinander"); m.adv(300); assert.strictEqual(mentions(), 2);
});

test("Glücksrad durch Geschenke: nur wenn eingeschaltet (Schalter wheelGifts), auch im sicheren Modus", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini));
  const a = quiet({ mini: ON, wheelGifts: true }); a.game.gift("u1", "Lisa", "Rose", 1, 1); assert.strictEqual(a.game.mini && a.game.mini.kind, "wheel"); assert.strictEqual(a.game.cfg.safeMode, true);
  const b = quiet({ mini: ON, wheelGifts: false }); b.game.gift("u1", "Lisa", "Rose", 1, 1); assert.strictEqual(b.game.mini, null);
  const m = quiet({ mini: ON }); const { runAction } = require("../lib/panel"); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "setting.set", key: "wheelGifts", v: true }).ok); assert.strictEqual(m.cfg.wheelGifts, true); assert.ok(!runAction(ctx, { a: "setting.set", key: "wheelGifts", v: "an" }).ok);
});
