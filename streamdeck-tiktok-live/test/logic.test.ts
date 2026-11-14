import { test } from "node:test";
import assert from "node:assert/strict";
import { compact, money, moneyValue, duration } from "../src/format.ts";
import { StatsStore, earnings, currentViewers } from "../src/stats.ts";
import { normalize } from "../src/config.ts";
import { faceSvg } from "../src/render.ts";
import { MuteController, type MuteOpts } from "../src/mutecontrol.ts";
import { PS_SCRIPT, type MicBackend } from "../src/mic.ts";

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
  assert.deepEqual(normalize({ username: " @max ", perDiamond: "0,01", currency: "$" }), { username: "max", perDiamond: 0.01, currency: "$", micId: "default", keepAlive: true, keepAliveMin: 20, pulseSec: 3 });
  assert.deepEqual(normalize({}), { username: "", perDiamond: 0.005, currency: "€", micId: "default", keepAlive: true, keepAliveMin: 20, pulseSec: 3 });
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

test("PowerShell script is plain ASCII with balanced braces", () => {
  assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(PS_SCRIPT), "Nicht-ASCII-Zeichen im Skript");
  const count = (ch: string) => PS_SCRIPT.split(ch).length - 1;
  assert.equal(count("{"), count("}")); assert.equal(count("("), count(")"));
});
