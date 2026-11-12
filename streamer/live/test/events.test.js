"use strict";
const test = require("node:test"), assert = require("node:assert");
const E = require("../lib/events");

test("Chat: content UND comment, user.id / userId / uniqueId", () => {
  assert.deepStrictEqual(E.chat({ content: "A", user: { id: "123", nickname: "Lisa" } }).text, "A");
  assert.strictEqual(E.chat({ comment: "B", user: { userId: "77", uniqueId: "tom" } }).text, "B");
  assert.strictEqual(E.chat({ comment: "B", user: { userId: "77", uniqueId: "tom" } }).userId, "77");
  assert.strictEqual(E.chat({ content: "x", user: { uniqueId: "nurName" } }).userId, "nurName");
  assert.strictEqual(E.chat({}).text, "");
});
test("Geschenk: Name und Diamanten aus giftDetails oder gift, Serien nur am Ende", () => {
  const a = E.gift({ user: { id: "1", nickname: "A" }, giftDetails: { giftName: "Rose", diamondCount: 1, giftType: 1 }, repeatCount: 3, repeatEnd: 0 });
  assert.strictEqual(a.gift, "Rose"); assert.strictEqual(a.diamonds, 1); assert.strictEqual(a.final, false);
  const b = E.gift({ user: { id: "1", nickname: "A" }, giftDetails: { giftName: "Rose", diamondCount: 1, giftType: 1 }, repeatCount: 3, repeatEnd: 1 });
  assert.strictEqual(b.final, true); assert.strictEqual(b.repeat, 3);
  const c = E.gift({ user: { id: "2" }, gift: { name: "Lion", diamondCount: 29999 }, repeatCount: 1 });
  assert.strictEqual(c.gift, "Lion"); assert.strictEqual(c.diamonds, 29999); assert.strictEqual(c.final, true);
});
test("Zuschauerzahl: totalUser (Zahl oder Text), viewerCount", () => {
  assert.strictEqual(E.viewers({ totalUser: "154" }), 154); assert.strictEqual(E.viewers({ viewerCount: 12 }), 12); assert.strictEqual(E.viewers({}), 0);
});
test("Likes", () => { const l = E.like({ user: { id: "1" }, likeCount: 15, totalLikeCount: 1400 }); assert.strictEqual(l.count, 15); assert.strictEqual(l.total, 1400); });
test("Doppelte Ereignisse werden gefiltert", () => {
  let t = 0; const d = new E.Dedupe(1000, () => t);
  assert.strictEqual(d.seen("x"), false); assert.strictEqual(d.seen("x"), true); t = 1500; assert.strictEqual(d.seen("x"), false);
});
