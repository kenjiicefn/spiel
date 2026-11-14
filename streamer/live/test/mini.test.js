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
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini)); ON.wheel.enabled = true; const { game, adv } = quiet({ mini: ON, safeMode: false, strictMode: false }); const k = game.konto; game.gift("u1", "Lisa", "Rose", 1, 1);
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
  const a = quiet({ strictMode: false, mini: { rush: { enabled: true, firstSec: 10, everySec: [30, 40], durSec: 20, target: 50, bonus: 100 }, alarm: { enabled: false }, wheel: { enabled: true, minGapSec: 90 } } }); a.adv(12); assert.strictEqual(a.game.mini && a.game.mini.kind, "rush");
  const b = quiet({ strictMode: false, mini: { rush: { enabled: false }, alarm: { enabled: true, firstSec: 5, everySec: [30, 40], durSec: 10, need: 3 }, wheel: { enabled: true, minGapSec: 90 } } }); b.adv(7); assert.strictEqual(b.game.mini && b.game.mini.kind, "alarm");
  const c = quiet({ safeMode: false, strictMode: false, mini: { rush: { enabled: false }, alarm: { enabled: false }, wheel: { enabled: false } } }); c.adv(2000); assert.strictEqual(c.game.mini, null); c.game.gift("u", "U", "Rose", 1, 1); assert.strictEqual(c.game.mini, null);
});
test("Panel: Mini-Spiele per Knopf, Schalter ueber Einstellungen", () => {
  const m = quiet(); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "mini.wheel" }).ok); m.adv(8); assert.ok(runAction(ctx, { a: "mini.rush" }).ok); assert.ok(!runAction(ctx, { a: "mini.alarm" }).ok);
  assert.ok(runAction(ctx, { a: "setting.set", key: "rushOn", v: false }).ok); assert.strictEqual(m.cfg.mini.rush.enabled, false);
  assert.ok(!runAction(ctx, { a: "setting.set", key: "rushOn", v: "ja" }).ok);
});

test("TikTok-sicherer Modus: Geschenke starten kein Glücksrad, keine Geschenk-Aufforderungen, Banner ohne Rose/Geschenk, Teilen startet das Rad", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini)); ON.wheel.enabled = true;
  const { game } = quiet({ mini: ON, strictMode: false }); assert.strictEqual(game.cfg.safeMode, true);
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
  const m = make({ clips, cfg: { strictMode: false, idleMode: "normal", giftMention: { everySec: [300, 300], showSec: 20 }, quietSec: 9999, timing: Object.assign({}, T, { pauseSec: 99999 }) } });
  m.bank.reject = c => isGiftAsk(c);
  const mentions = () => m.speaker.log.filter(l => l.startsWith("gift_mention")).length;
  m.adv(290); assert.strictEqual(mentions(), 0, "nicht vor der Zeit"); m.adv(25); assert.strictEqual(mentions(), 1);
  assert.strictEqual(m.game.snapshot().help.giftShow, true); m.adv(25); assert.strictEqual(m.game.snapshot().help.giftShow, false);
  m.adv(100); assert.strictEqual(mentions(), 1, "nicht zweimal kurz hintereinander"); m.adv(300); assert.strictEqual(mentions(), 2);
});

test("Glücksrad durch Geschenke: nur wenn eingeschaltet (Schalter wheelGifts), auch im sicheren Modus", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini)); ON.wheel.enabled = true;
  const a = quiet({ mini: ON, wheelGifts: true, strictMode: false }); a.game.gift("u1", "Lisa", "Rose", 1, 1); assert.strictEqual(a.game.mini && a.game.mini.kind, "wheel"); assert.strictEqual(a.game.cfg.safeMode, true);
  const b = quiet({ mini: ON, wheelGifts: false }); b.game.gift("u1", "Lisa", "Rose", 1, 1); assert.strictEqual(b.game.mini, null);
  const m = quiet({ mini: ON }); const { runAction } = require("../lib/panel"); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "setting.set", key: "wheelGifts", v: true }).ok); assert.strictEqual(m.cfg.wheelGifts, true); assert.ok(!runAction(ctx, { a: "setting.set", key: "wheelGifts", v: "an" }).ok);
});

test("Strikt-Modus (Standard): keine automatischen Aufforderungen, kein Geschenk-Hinweis, kein Rad fuer Geschenke, Banner und Top-Spender ohne Geschenk", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini)); ON.wheel.enabled = true;
  const cfgFile = require("../config/config.json"); assert.strictEqual(cfgFile.strictMode, true); assert.strictEqual(cfgFile.ctaMode, "manual");
  const m = make({ cfg: { idleMode: "normal", mini: ON, wheelGifts: true, giftMention: { everySec: [5, 5], showSec: 20 }, timing: Object.assign({}, T, { pauseSec: 99999 }) } });
  m.game.gift("u1", "Lisa", "Rose", 1, 1); assert.strictEqual(m.game.mini, null, "kein Rad fuer Geschenke");
  m.adv(1500); const log = m.speaker.log.join(" ");
  assert.ok(!/cta_|gift_mention/.test(log), "keine automatischen Aufforderungen: " + log);
  const s = m.game.snapshot(); assert.strictEqual(s.help.strict, true); assert.strictEqual(s.help.giftShow, false);
  const { runAction } = require("../lib/panel"); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "say", category: "cta_follow" }).ok, "auf Knopfdruck geht es");
  assert.ok(runAction(ctx, { a: "setting.set", key: "ctaMode", v: "auto" }).ok); assert.ok(!runAction(ctx, { a: "setting.set", key: "ctaMode", v: "egal" }).ok);
  assert.ok(runAction(ctx, { a: "setting.set", key: "strictMode", v: false }).ok);
});

test("Glücksrad: Sätze mit Geschenk-Dank nur, wenn das Rad wirklich durch ein Geschenk startet", () => {
  const { recat } = require("../lib/safe"); const { Bank } = require("../lib/sayings");
  const clips = recat(JSON.parse(JSON.stringify(require("./helpers").clips))); const bank = new Bank(clips);
  for (const cat of ["wheel_start", "wheel_win", "wheel_jackpot", "wheel_risk", "wheel_double", "wheel_niete"]) for (let i = 0; i < 40; i++) { const c = bank.pick("max", cat); if (c) assert.ok(!/geschenk/i.test(c.text), c.text); }
  assert.ok(bank.pick("max", "wheel_start_gift") && /geschenk/i.test(bank.pick("max", "wheel_niete_gift").text));
});
test("Overlay-HTML enthaelt keinen festen Geschenk-Text (nur per Skript, nie im Strikt-Modus)", () => {
  const html = require("fs").readFileSync(require("path").join(__dirname, "../public/overlay.html"), "utf8");
  assert.ok(!/geschenk|rose|spende/i.test(html));
});

test("Glücksrad ist standardmäßig aus (Konfiguration); Like-Rush (nur wenn rush.auto an) und Alarm laufen von allein, das Rad geht nur per Knopf im Panel", () => {
  const cfgFile = require("../config/config.json"); assert.strictEqual(cfgFile.mini.wheel.enabled, false); assert.strictEqual(cfgFile.mini.rush.enabled, true); assert.strictEqual(cfgFile.mini.alarm.enabled, true);
  const ON = JSON.parse(JSON.stringify(cfgFile.mini)); ON.wheel.enabled = false; ON.rush.firstSec = 5; ON.rush.auto = true;
  const m = quiet({ mini: ON, wheelGifts: true, strictMode: false }); m.game.share("u", "Tom"); m.game.gift("v", "Vic", "Rose", 1, 1); assert.strictEqual(m.game.mini, null, "kein Rad von allein");
  m.adv(8); assert.strictEqual(m.game.mini && m.game.mini.kind, "rush", "Like-Rush startet von allein");
  const { runAction } = require("../lib/panel"); const n = quiet({ mini: ON }); const ctx = { game: n.game, bank: n.bank, cfg: n.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "mini.wheel" }).ok); assert.ok(n.game.mini);
});

test("Maximal-sicher: Geschenke geben kein Spielgeld, keine Rangliste, nur Danke; mit Schalter wieder Geld", () => {
  const a = quiet({ giftsGiveMoney: false }); const k = a.game.konto;
  a.game.gift("u1", "Lisa", "Rose", 1, 3); a.game.gift("u2", "Tom", "Lion", 29999, 1);
  assert.strictEqual(a.game.konto, k); assert.deepStrictEqual(a.game.topDonors(), []); assert.strictEqual(a.game.thanks[0].amount, 0); assert.strictEqual(a.game.thanks[0].kind, "gift"); assert.ok(a.game.speaker.busy());
  const b = quiet({ giftsGiveMoney: true }); b.game.gift("u1", "Lisa", "Rose", 1, 1); assert.ok(b.game.konto > b.game.cfg.startKonto);
  assert.strictEqual(require("../config/config.json").giftsGiveMoney, false, "Standard: Geschenke geben kein Spielgeld");
});
test("Stimme (KI-Audio): ohne Schalter nur Text, mit Schalter Audio", () => {
  assert.strictEqual(require("../config/config.json").voice, true, "Stimme ist standardmäßig an");
  const a = quiet({ voice: false }); a.game.speaker.say("max", "join", 10, 5000); a.adv(1); const s = a.game.snapshot(); assert.ok(s.speech && s.speech.text && s.speech.file === null); assert.strictEqual(s.voice, false);
  const b = quiet({ voice: true }); b.game.speaker.say("max", "join", 10, 5000); b.adv(1); assert.ok(b.game.snapshot().speech.file); assert.strictEqual(b.game.snapshot().voice, true);
});
test("Streamer tippt einen Satz: erscheint in der Sprechblase, ohne Audio, wird gekuerzt und bereinigt", () => {
  const m = quiet(); const { runAction } = require("../lib/panel"); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "bubble", text: "Hallo <b>Chat</b>, schön dass ihr da seid!" }).ok); const s = m.game.snapshot().speech;
  assert.ok(s && s.text.includes("Hallo") && !s.text.includes("<") && s.file === null);
  assert.ok(!runAction(ctx, { a: "bubble", text: "" }).ok); assert.ok(!runAction(ctx, { a: "bubble", text: "x".repeat(300) }).ok); assert.ok(!runAction(ctx, { a: "bubble", text: 5 }).ok);
});
test("Zahlenraten: richtige Zahl gewinnt Spielgeld, jeder nur ein Versuch, sonst niemand; zaehlt nicht als A/B-Stimme", () => {
  const { game, adv } = quiet(); game.rng = seeded(4); assert.ok(game.startGuess()); const t = game.mini.target; assert.ok(t >= 1 && t <= 10); const k = game.konto;
  const wrong = t === 1 ? "2" : "1"; game.chat("u1", wrong, "Eins"); game.chat("u1", String(t), "Eins"); assert.strictEqual(game.mini.state, "run", "ein Versuch pro Person");
  assert.deepStrictEqual(game.counts(), { a: 0, b: 0 }); assert.strictEqual(Object.keys(game.pending).length, 0);
  game.chat("u2", String(t), "𝕷𝖎𝖘𝖆"); assert.strictEqual(game.mini.state, "win"); assert.strictEqual(game.snapshot().mini.winner, "Lisa"); assert.strictEqual(game.konto, k + game.mini.bonus);
  adv(8); assert.strictEqual(game.mini, null);
  const m = quiet(); m.game.startGuess(); m.adv(m.game.cfg.mini.guess.durSec + 1); assert.strictEqual(m.game.mini.state, "fail");
  const p = quiet(); p.game.phase = "vote"; assert.strictEqual(p.game.startGuess(), false);
});
test("Herzchen-Welle: genug Herzen im Chat (höchstens 3 je Person) = Bonus, sonst verpasst", () => {
  const { game } = quiet(); assert.ok(game.startHearts()); const need = game.mini.need, k = game.konto;
  for (let i = 0; i < 10; i++) game.chat("spam", "❤️❤️", "S"); assert.strictEqual(game.mini.count, 3);
  for (let i = 0; i < need; i++) game.chat("u" + i, "💚", "U"); assert.strictEqual(game.mini.state, "win"); assert.strictEqual(game.konto, k + game.mini.bonus);
  const m = quiet(); m.game.startHearts(); m.game.chat("a", "❤", "A"); m.adv(m.game.cfg.mini.hearts.durSec + 1); assert.strictEqual(m.game.mini.state, "fail");
});
test("Neue Chat-Spiele starten von allein in der Pause, im Panel schaltbar und startbar; Entscheidung wartet", () => {
  const ON = JSON.parse(JSON.stringify(require("../config/config.json").mini)); ON.guess.firstSec = 5; ON.hearts.firstSec = 9999; ON.alarm.firstSec = 9999;
  const m = quiet({ mini: ON }); m.adv(7); assert.strictEqual(m.game.mini && m.game.mini.kind, "guess"); m.adv(5); assert.notStrictEqual(m.game.phase, "announce");
  const { runAction } = require("../lib/panel"); const n = quiet(); const ctx = { game: n.game, bank: n.bank, cfg: n.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "mini.guess" }).ok); n.adv(40); n.game.phase = "pause"; n.game.phaseEnd = n.game.now() + 1e9; n.game.mini = null; assert.ok(runAction(ctx, { a: "mini.hearts" }).ok);
  for (const k of ["voice", "giftsGiveMoney", "rushAuto", "guessOn", "heartsOn"]) { assert.ok(runAction(ctx, { a: "setting.set", key: k, v: true }).ok, k); assert.ok(!runAction(ctx, { a: "setting.set", key: k, v: "ja" }).ok, k); }
  assert.strictEqual(require("../config/config.json").mini.rush.auto, false, "Like-Rush startet standardmäßig nicht von allein");
});

test("Preset 'Maximal sicher' schaltet alles Riskante aus; Dankes-Saetze versprechen kein Geld, wenn Geschenke kein Spielgeld geben", () => {
  const m = quiet({ strictMode: false, safeMode: false, ctaMode: "auto", giftsGiveMoney: true, wheelGifts: true });
  const { runAction } = require("../lib/panel"); const ctx = { game: m.game, bank: m.bank, cfg: m.cfg, persist: { goals() {}, settings() {} } };
  assert.ok(runAction(ctx, { a: "preset.safe" }).ok);
  assert.deepStrictEqual([m.cfg.strictMode, m.cfg.safeMode, m.cfg.ctaMode, m.cfg.giftsGiveMoney, m.cfg.wheelGifts, m.cfg.mini.wheel.enabled, m.cfg.mini.rush.auto], [true, true, "manual", false, false, false, false]);
  const { isGiftMoneyClip } = require("../lib/safe"); const { Bank } = require("../lib/sayings"); const { clips } = require("./helpers");
  const bank = new Bank(clips, { reject: c => isGiftMoneyClip(c) });
  for (const cat of ["rose", "gift_small", "gift_big", "gift_huge", "topdonor_new"]) for (let i = 0; i < 80; i++) { const c = bank.pick("max", cat); if (c) assert.ok(!isGiftMoneyClip(c) && !/(euro|konto|geld|ziel)/i.test(c.text), c.text); }
  assert.ok(bank.pick("max", "rose") && bank.pick("max", "gift_big") && bank.pick("max", "gift_huge"), "es bleiben Dank-Saetze");
  assert.strictEqual(bank.pick("max", "topdonor_new"), null);
});
