"use strict";
const test = require("node:test"), assert = require("node:assert");
const { Bank, Speaker } = require("../lib/sayings");
const { seeded } = require("./helpers");

const clips = [1, 2, 3].map(i => ({ file: "m" + i + ".mp3", who: "max", cat: "x", text: "t" + i, dur: 2 }))
  .concat([{ file: "k1.mp3", who: "kowalski", cat: "y", text: "k", dur: 1 }, { file: "g1.mp3", who: "max", cat: "gift_small", text: "g", dur: 1 }]);

test("Tuete: jeder Clip kommt einmal, bevor einer wiederholt wird, und nie zweimal hintereinander", () => {
  const b = new Bank(clips, { rng: seeded(3) });
  for (let round = 0; round < 5; round++) {
    const got = [b.pick("max", "x").file, b.pick("max", "x").file, b.pick("max", "x").file];
    assert.strictEqual(new Set(got).size, 3, "Runde " + round + ": " + got);
  }
  let prev = null; for (let i = 0; i < 60; i++) { const f = b.pick("max", "x").file; assert.notStrictEqual(f, prev); prev = f; }
});
test("Ausweich-Kategorie und Figur ohne Clips faellt auf Max zurueck", () => {
  const b = new Bank(clips, { rng: seeded(1) });
  assert.strictEqual(b.pick("max", "rose").cat, "gift_small");
  assert.strictEqual(b.pick("pixel", "x").who, "max");
  assert.strictEqual(b.pick("max", "gibtsnicht"), null);
});
test("Nur ein Satz gleichzeitig, Prioritaet, Warteschlange, Verfall", () => {
  let t = 0; const now = () => t; const spoken = [];
  const sp = new Speaker(new Bank(clips, { rng: seeded(2) }), { now, gapMs: 0, onSpeak: c => spoken.push(c.who + ":" + c.cat) });
  assert.ok(sp.say("max", "x", 10)); assert.strictEqual(sp.active().cat, "x");
  sp.say("max", "gift_small", 5, 100000); sp.say("kowalski", "y", 90, 100000);          // beide warten
  assert.strictEqual(spoken.length, 1);
  t += 2100; sp.tick(); assert.strictEqual(sp.active().who, "kowalski");                   // wichtiger zuerst
  t += 1100; sp.tick(); assert.strictEqual(sp.active().cat, "gift_small");
  t += 1100; sp.tick(); assert.strictEqual(sp.active(), null);
  sp.say("max", "x", 10); sp.say("max", "gift_small", 5, 500); t += 5000; sp.tick(); sp.tick();   // zweiter Satz ist veraltet
  assert.strictEqual(spoken.filter(s => s === "max:gift_small").length, 1);
});
test("Warteschlange ist begrenzt, wichtige Saetze verdraengen unwichtige", () => {
  let t = 0; const sp = new Speaker(new Bank(clips, { rng: seeded(2) }), { now: () => t, gapMs: 0 });
  sp.say("max", "x", 10); for (let i = 0; i < 4; i++) sp.say("max", "gift_small", 1 + i, 99999);
  assert.strictEqual(sp.queue.length, 4);
  assert.strictEqual(sp.say("max", "gift_small", 0, 9999), false);       // zu unwichtig
  assert.strictEqual(sp.say("kowalski", "y", 99, 9999), true);
  assert.strictEqual(sp.queue.length, 4); assert.strictEqual(sp.queue[0].cat, "y");
});
