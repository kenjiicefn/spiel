import { test } from "node:test";
import assert from "node:assert/strict";
import { compact, money, moneyValue, duration } from "../src/format.ts";
import { StatsStore, earnings, currentViewers } from "../src/stats.ts";
import { normalize } from "../src/config.ts";
import { faceSvg } from "../src/render.ts";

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
  assert.deepEqual(normalize({ username: " @max ", perDiamond: "0,01", currency: "$" }), { username: "max", perDiamond: 0.01, currency: "$", soundPort: 3010 });
  assert.deepEqual(normalize({}), { username: "", perDiamond: 0.005, currency: "€", soundPort: 3010 });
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

test("sound port setting", () => {
  assert.equal(normalize({ soundPort: "3015" }).soundPort, 3015);
  assert.equal(normalize({ soundPort: "abc" }).soundPort, 3010);
  assert.equal(normalize({ soundPort: 80 }).soundPort, 3010);
});
