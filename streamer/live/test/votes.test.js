"use strict";
const test = require("node:test"), assert = require("node:assert");
const { parseVote } = require("../lib/votes");

test("Stimmen werden erkannt (A, b!, Option a, 1/2, Emojis, unsichtbare Zeichen)", () => {
  const ja = { "A": "A", "a": "A", "b!": "B", "B": "B", "Option a": "A", "option b": "B", "1": "A", "2": "B", "  B  ": "B", "🅰️": "A", "𝗔": "A", "Ａ": "A", "A​": "A", "B 🔥": "B", "ich nehme B": "B", "-a-": "A", "a bitte": "A" };
  for (const [t, v] of Object.entries(ja)) assert.strictEqual(parseVote(t), v, "Text: " + JSON.stringify(t));
});
test("Normale Nachrichten sind keine Stimmen", () => {
  for (const t of ["hallo", "abc", "bb", "das ist ein langer Satz mit a", "3", "", null, undefined, "lol", "Aufgeben"]) assert.strictEqual(parseVote(t), null, "Text: " + JSON.stringify(t));
});
