import { test } from "node:test";
import assert from "node:assert/strict";
import { compact, money, moneyValue, duration } from "../src/format.ts";
import { StatsStore, earnings, currentViewers } from "../src/stats.ts";
import { normalize } from "../src/config.ts";
import { faceSvg } from "../src/render.ts";
import { MuteController, type MuteOpts } from "../src/mutecontrol.ts";
import { PS_SCRIPT, CLIP_PS_SCRIPT } from "../src/scripts.ts";
import type { MicBackend } from "../src/mic.ts";
import { ClipPlayer, Recorder, type ClipOpts } from "../src/clipplayer.ts";
import type { ClipBackend } from "../src/clipaudio.ts";

test("compact", () => {
  assert.deepEqual([0, 987, 1000, 1234, 9999, 15400, 999999, 2300000].map(compact), ["0", "987", "1K", "1,2K", "10K", "15K", "1000K", "2,3M"]);
});
test("money/duration", () => {
  assert.equal(moneyValue(12.345), "12,35");
  assert.equal(money(0, "€"), "0,00 €");
  assert.equal(money(1234, "€"), "1,2K €");
  assert.equal(duration(65), "1:05");
  assert.equal(duration(3725), "1:02:05");
});
test("viewers, peak and offline reset", () => {
  const s = new StatsStore();
  s.setViewers(10); s.setViewers(25); s.setViewers(12);
  assert.equal(s.snapshot.viewers, 12); assert.equal(s.snapshot.peakViewers, 25);
  s.setConnection("waiting"); assert.equal(s.snapshot.viewers, 0); assert.equal(s.snapshot.peakViewers, 25);
});
test("gifts and earnings", () => {
  const s = new StatsStore();
  s.addGift("Rose", 1, 5); s.addGift("Lion", 29999, 1); s.addGift("Rose", 1, 100);
  assert.equal(s.snapshot.diamonds, 5 + 29999 + 100);
  assert.equal(s.snapshot.giftEvents, 3);
  assert.equal(s.snapshot.topGift, "Lion");
  assert.ok(Math.abs(earnings(1000, 0.005) - 5) < 1e-9);
});
test("followers are deduplicated by user id; likes use room total", () => {
  const s = new StatsStore();
  s.addFollower("a"); s.addFollower("a"); s.addFollower("b"); s.addFollower();
  assert.equal(s.snapshot.followers, 3);
  s.addLikes(5, 100); s.addLikes(3, 0); s.addLikes(1, 90);
  assert.equal(s.snapshot.likes, 104);
});
test("reset keeps connection, clears counters", () => {
  const s = new StatsStore(); s.setConnection("connected"); s.setViewers(9); s.addGift("x", 5); s.addFollower("a");
  s.reset();
  assert.equal(s.snapshot.conn, "connected"); assert.equal(s.snapshot.diamonds, 0); assert.equal(s.snapshot.followers, 0); assert.equal(s.snapshot.peakViewers, 0);
});
test("config normalize", () => {
  assert.deepEqual(normalize({ username: " @max ", perDiamond: "0,01", currency: "$" }), { username: "max", perDiamond: 0.01, currency: "$", micId: "default", keepAlive: true, keepAliveMin: 20, pulseSec: 3, clipDevice: "auto", clipMinMin: 3, clipMaxMin: 4, clipOnlyMuted: true });
  assert.deepEqual(normalize({}), { username: "", perDiamond: 0.005, currency: "€", micId: "default", keepAlive: true, keepAliveMin: 20, pulseSec: 3, clipDevice: "auto", clipMinMin: 3, clipMaxMin: 4, clipOnlyMuted: true });
  assert.equal(normalize({ perDiamond: "abc" }).perDiamond, 0.005);
  assert.equal(normalize({ signApiKey: " k " }).signApiKey, "k");
});
test("render escapes text", () => {
  assert.ok(!faceSvg({ label: "<b>", value: "1" }).includes("<b>"));
});

test("current viewers: uses 'total', never the all-time 'totalUser'", () => {
  assert.equal(currentViewers({ total: "123", totalUser: "99999", popularity: "5000" }), 123);
  assert.equal(currentViewers({ viewerCount: 50, totalUser: "99999" }), 50);
  assert.equal(currentViewers({ total: 0, totalUser: "99999" }), 0);
  assert.equal(currentViewers({ totalUser: "99999", popularity: "5000" }), null);
  assert.equal(currentViewers(undefined), null);
});

test("mute settings", () => {
  const c = normalize({ micId: " {0.0.1.00000000}.{abc} ", keepAlive: false, keepAliveMin: "15", pulseSec: "5" });
  assert.equal(c.micId, "{0.0.1.00000000}.{abc}"); assert.equal(c.keepAlive, false); assert.equal(c.keepAliveMin, 15); assert.equal(c.pulseSec, 5);
  assert.equal(normalize({ keepAlive: "true" }).keepAlive, true);
  assert.equal(normalize({ keepAliveMin: "0" }).keepAliveMin, 20);
  assert.equal(normalize({ pulseSec: "999" }).pulseSec, 3);
});

// ---- Stumm-Logik mit Ersatz-Mikrofon und simulierter Uhr ----
function fakeMic(initialMuted = false) {
  const m = { muted: initialMuted, calls: [] as string[], fail: false };
  const be: MicBackend = {
    async list() { return []; },
    async getMuted() { if (m.fail) throw new Error("kaputt"); return m.muted; },
    async setMuted(_id, v) { if (m.fail) throw new Error("kaputt"); m.muted = v; m.calls.push(v ? "mute" : "unmute"); },
  };
  return { m, be };
}
function rig(initialMuted = false, over: Partial<MuteOpts> = {}) {
  const { m, be } = fakeMic(initialMuted);
  let t = 1_000_000;
  const opts: MuteOpts = { micId: "default", keepAlive: true, intervalSec: 1200, pulseSec: 3, ...over };
  const c = new MuteController(be, () => opts, () => t);
  return { m, c, opts, advance: (sec: number) => { t += sec * 1000; } };
}

test("mute: toggle mutes, countdown shows 20:00, toggle again unmutes", async () => {
  const { m, c } = rig(false);
  await c.tick();
  assert.equal(c.view().known, true); assert.equal(c.view().muted, false); assert.equal(c.view().nextPulseSec, null);
  await c.toggle();
  assert.equal(m.muted, true); assert.equal(c.view().muted, true); assert.equal(c.view().nextPulseSec, 1200);
  await c.toggle();
  assert.equal(m.muted, false); assert.equal(c.view().nextPulseSec, null);
});

test("mute: every 20 min a short unmute, then muted again", async () => {
  const { m, c, advance } = rig(false);
  await c.tick(); await c.toggle();
  advance(1199); await c.tick();
  assert.equal(m.muted, true); assert.equal(c.view().pulsing, false);
  advance(2); await c.tick();                       // 1201 s: Puls beginnt
  assert.equal(m.muted, false); assert.equal(c.view().pulsing, true);
  advance(2); await c.tick();                       // 2 s: noch an
  assert.equal(m.muted, false);
  advance(2); await c.tick();                       // 4 s: Puls zu Ende
  assert.equal(m.muted, true); assert.equal(c.view().pulsing, false); assert.equal(c.view().muted, true);
  assert.equal(c.view().nextPulseSec, 1200);
  advance(1201); await c.tick();                    // naechster Puls
  assert.equal(m.muted, false); assert.deepEqual(m.calls, ["mute", "unmute", "mute", "unmute"]);
});

test("mute: pressing during a pulse keeps the mic on", async () => {
  const { m, c, advance } = rig(false);
  await c.tick(); await c.toggle(); advance(1201); await c.tick();
  assert.equal(c.view().pulsing, true);
  await c.toggle();
  assert.equal(c.view().muted, false); assert.equal(c.view().pulsing, false);
  advance(100); await c.tick();
  assert.equal(m.muted, false);                     // bleibt an
});

test("mute: keepAlive off never pulses; external changes are adopted", async () => {
  const { m, c, advance } = rig(false, { keepAlive: false });
  await c.tick(); await c.toggle();
  assert.equal(c.view().nextPulseSec, null);
  advance(5000); await c.tick();
  assert.equal(m.muted, true);
  m.muted = false;                                  // jemand schaltet in Windows wieder ein
  await c.tick();
  assert.equal(c.view().muted, false);
});

test("mute: starts in muted state if the mic is already muted; errors are reported, not thrown by tick", async () => {
  const { m, c } = rig(true);
  await c.tick();
  assert.equal(c.view().muted, true); assert.equal(c.view().nextPulseSec, 1200);
  m.fail = true; await c.tick();
  assert.equal(c.view().error, "kaputt");
  await assert.rejects(() => c.toggle(), /kaputt/);
});

test("mute: shorter interval setting applies immediately", async () => {
  const { c, opts } = rig(false);
  await c.tick(); await c.toggle();
  opts.intervalSec = 300; await c.tick();
  assert.equal(c.view().nextPulseSec, 300);
});

test("PowerShell scripts are plain ASCII with balanced braces", () => {
  for (const [name, script] of [["mic", PS_SCRIPT], ["clips", CLIP_PS_SCRIPT]]) {
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(script), name + ": Nicht-ASCII-Zeichen im Skript");
    const count = (ch: string) => script.split(ch).length - 1;
    assert.equal(count("{"), count("}"), name + ": geschweifte Klammern"); assert.equal(count("("), count(")"), name + ": runde Klammern");
  }
});

test("clip settings", () => {
  const c = normalize({ clipDevice: " CABLE Input (VB-Audio Virtual ", clipMinMin: "2,5", clipMaxMin: "6", clipOnlyMuted: false });
  assert.equal(c.clipDevice, "CABLE Input (VB-Audio Virtual"); assert.equal(c.clipMinMin, 2.5); assert.equal(c.clipMaxMin, 6); assert.equal(c.clipOnlyMuted, false);
  assert.equal(normalize({ clipMinMin: "5", clipMaxMin: "2" }).clipMaxMin, 5);   // Max nie kleiner als Min
  assert.equal(normalize({ clipMinMin: "x" }).clipMinMin, 3);
});

// ---- Saetze abspielen ----
function clipRig(opts: Partial<ClipOpts> = {}, files = ["a.wav", "b.wav", "c.wav"], micMuted = true) {
  const log: string[] = [];
  const audio: ClipBackend = {
    async devices() { return state.devices; },
    async play(dev, file) { log.push(`play:${dev}:${file}`); if (state.failPlay) throw new Error("Geraet weg"); },
    async recStart() { log.push("recStart"); },
    async recStop(f) { log.push("recStop:" + f); },
  };
  const mute = {
    muted: micMuted,
    isMuted() { return this.muted; },
    async beginClip() { log.push("mic:open"); }, async endClip() { log.push("mic:close"); },
  };
  const state = { failPlay: false, files, rand: 0.5, devices: [] as string[] };
  let t = 0;
  const o: ClipOpts = { minSec: 180, maxSec: 240, device: "default", onlyWhenMuted: true, ...opts };
  const p = new ClipPlayer(() => state.files, audio, mute, () => o, () => t, () => state.rand, async () => {});
  return { p, log, mute, state, o, advance: (s: number) => { t += s * 1000; } };
}

test("clips: nothing plays while off; after enabling the first clip comes after 3-4 minutes", async () => {
  const { p, log, advance } = clipRig();
  advance(1000); await p.tick(); assert.deepEqual(log, []);
  p.setEnabled(true);
  assert.equal(p.view().nextSec, 210);               // 180 + 0.5*60
  advance(209); await p.tick(); assert.deepEqual(log, []);
  advance(2); await p.tick();
  assert.equal(log.filter(l => l.startsWith("play:")).length, 1);
  assert.equal(p.view().nextSec, 210);               // naechster Satz wieder in 3-4 Minuten
});

test("clips: never the same clip twice in a row", async () => {
  const { p, log, advance } = clipRig({}, ["a.wav", "b.wav", "c.wav"]);
  p.setEnabled(true);
  for (let i = 0; i < 6; i++) { advance(300); await p.tick(); }
  const plays = log.filter(l => l.startsWith("play:"));
  assert.equal(plays.length, 6);
  for (let i = 1; i < plays.length; i++) assert.notEqual(plays[i], plays[i - 1]);
});

test("clips: speakers -> mic is opened for the clip and closed afterwards; CABLE -> mic untouched", async () => {
  const a = clipRig({ device: "default" });
  a.p.setEnabled(true); a.advance(300); await a.p.tick();
  assert.deepEqual(a.log.map(l => l.split(":")[0] + ":" + l.split(":")[1]), ["mic:open", "play:default", "mic:close"]);
  const b = clipRig({ device: "CABLE Input (VB-Audio Virtual" });
  b.p.setEnabled(true); b.advance(300); await b.p.tick();
  assert.deepEqual(b.log.map(l => l.split(":")[0]), ["play"]);
});

test("clips: only when muted -> skipped while you are present", async () => {
  const { p, log, mute, advance } = clipRig({ onlyWhenMuted: true }, undefined, false);
  p.setEnabled(true); advance(300); await p.tick();
  assert.deepEqual(log, []);
  assert.ok((p.view().nextSec ?? 0) >= 180);        // neuer Termin, kein Nachholen
  mute.muted = true; advance(300); await p.tick();
  assert.equal(log.filter(l => l.startsWith("play:")).length, 1);
  const x = clipRig({ onlyWhenMuted: false }, undefined, false);
  x.p.setEnabled(true); x.advance(300); await x.p.tick();
  assert.equal(x.log.filter(l => l.startsWith("play:")).length, 1);
});

test("clips: no files and playback errors are reported, mic is closed again", async () => {
  const none = clipRig({}, []);
  none.p.setEnabled(true); none.advance(300); await none.p.tick();
  assert.equal(none.log.length, 0); assert.equal(none.p.view().error, "keine Saetze");
  const bad = clipRig();
  bad.state.failPlay = true; bad.p.setEnabled(true); bad.advance(300); await bad.p.tick();
  assert.equal(bad.p.view().error, "Geraet weg"); assert.equal(bad.log[bad.log.length - 1], "mic:close");
  assert.equal(bad.p.view().playing, false);
});

test("clips: mute controller keeps the mic open during a clip and closes it afterwards", async () => {
  const { m, be } = fakeMic(false);
  let t = 5_000_000;
  const c = new MuteController(be, () => ({ micId: "default", keepAlive: true, intervalSec: 1200, pulseSec: 3 }), () => t);
  await c.tick(); await c.toggle();                  // stumm
  await c.beginClip();
  assert.equal(m.muted, false); assert.equal(c.isMuted(), true);
  t += 60_000; await c.tick();                       // Puls-Ende darf waehrend des Satzes NICHT wieder stumm schalten
  assert.equal(m.muted, false);
  await c.endClip();
  assert.equal(m.muted, true); assert.equal(c.view().pulsing, false);
  // Taste waehrend des Satzes = Ton bleibt an
  await c.beginClip(); await c.toggle(); await c.endClip();
  assert.equal(m.muted, false); assert.equal(c.view().muted, false);
});

// ---- Aufnahme ----
test("recorder: start, stop saves a file, blocked while mic is muted, auto-stop after 30 s", async () => {
  const log: string[] = []; let t = 0, n = 0;
  const audio: ClipBackend = { async devices() { return []; }, async play() {}, async recStart() { log.push("start"); }, async recStop(f) { log.push("stop:" + f); } };
  const r = new Recorder(audio, () => `satz-${++n}.wav`, () => t, 30);
  await assert.rejects(() => r.toggle(true), /stumm/);
  assert.deepEqual(log, []);
  await r.toggle(false); assert.equal(r.view().recording, true);
  t += 7000; assert.equal(r.view().seconds, 7);
  await r.toggle(false); assert.equal(r.view().recording, false); assert.deepEqual(log, ["start", "stop:satz-1.wav"]); assert.ok(r.view().savedAt);
  await r.toggle(false); t += 31_000; await r.tick();
  assert.equal(r.view().recording, false); assert.equal(log[log.length - 1], "stop:satz-2.wav");
});

test("clips: 'auto' uses CABLE Input when installed (mic untouched), else speakers (mic opened)", async () => {
  const withCable = clipRig({ device: "auto" });
  withCable.state.devices = ["Lautsprecher (Realtek)", "CABLE Input (VB-Audio Virtual "];
  withCable.p.setEnabled(true); withCable.advance(300); await withCable.p.tick();
  assert.deepEqual(withCable.log, ["play:CABLE Input (VB-Audio Virtual :a.wav".replace(":a.wav", ":" + withCable.log[0].split(":")[2])]);
  assert.equal(withCable.p.view().route, "cable");
  const without = clipRig({ device: "auto" });
  without.state.devices = ["Lautsprecher (Realtek)"];
  without.p.setEnabled(true); without.advance(300); await without.p.tick();
  assert.deepEqual(without.log.map(l => l.split(":").slice(0, 2).join(":")), ["mic:open", "play:default", "mic:close"]);
  assert.equal(without.p.view().route, "speakers");
});
