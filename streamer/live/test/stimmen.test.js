"use strict";
// Jede Stimme muss ankommen: Weg von der TikTok-Nachricht bis zur Zaehlung.
const test = require("node:test"), assert = require("node:assert");
const Module = require("module"), EventEmitter = require("events");
const { make } = require("./helpers");
const E = require("../lib/events");
const { parseVote } = require("../lib/votes");

const WebcastEvent = { CHAT: "chat", GIFT: "gift", FOLLOW: "follow", SHARE: "share", LIKE: "like", MEMBER: "member", ROOM_USER: "roomUser", STREAM_END: "streamEnd" };
const ControlEvent = { DECODED_DATA: "decodedData", DISCONNECTED: "disconnected", ERROR: "error" };
let last = null;
class Fake extends EventEmitter { constructor(u, o) { super(); last = this; } async connect() { return { roomId: "1" }; } disconnect() {} }
const orig = Module._load;
Module._load = function (req, ...r) { return req === "tiktok-live-connector" ? { TikTokLiveConnection: Fake, WebcastEvent, ControlEvent } : orig.call(this, req, ...r); };

async function live(extra) {
  const m = make(extra); const { start } = require("../lib/tiktok"); const status = {};
  const h = start({ username: "t", game: m.game, status, log: () => {} }); await new Promise(r => setTimeout(r, 15));
  m.game.startDecision(); m.game.phase = "vote"; m.game.voteEnd = m.game.now() + 60000;
  return { m, h, status };
}

test("Nutzer ohne erkennbare ID: aus dem Namen wird eine eigene Pseudo-ID, nie alle dieselbe Person", () => {
  assert.notStrictEqual(E.chat({ comment: "A", user: { nickname: "Lisa" } }).userId, E.chat({ comment: "A", user: { nickname: "Tom" } }).userId);
  assert.strictEqual(E.chat({ comment: "A", user: { userIdStr: "777" } }).userId, "777");
  assert.strictEqual(E.chat({ comment: "A", user: { secUid: "MS4w" } }).userId, "MS4w");
  assert.strictEqual(E.chat({ comment: "A", sender: { id: "5" } }).userId, "5");
  assert.strictEqual(E.chat({ comment: "A", user: { userId: 12345678901234567890n } }).userId, "12345678901234567890");
});
test("Stimmen waehrend der Ansage (erste Sekunden) zaehlen mit, nichts geht verloren", () => {
  const { game } = make(); game.startDecision(); assert.strictEqual(game.phase, "announce");
  game.chat("u1", "A"); game.chat("u2", "b!"); game.chat("u3", "𝗔"); assert.deepStrictEqual(game.counts(), { a: 2, b: 1 });
  game.phase = "vote"; game.chat("u4", "B"); assert.deepStrictEqual(game.counts(), { a: 2, b: 2 });
});
test("Stimmen aus Pause und Ergebnis zaehlen fuer die naechste Abstimmung, jede Person einmal (die letzte)", () => {
  const { game } = make(); game.chat("u1", "A"); game.chat("u1", "B"); game.chat("u2", "A"); game.startDecision();
  assert.deepStrictEqual(game.counts(), { a: 1, b: 1 });
});
test("TikTok-Weg: zwei verschiedene Zuschauer schreiben gleichzeitig A (ohne Nachrichten-ID, ohne Zeit) = zwei Stimmen", async () => {
  const { m, h } = await live();
  last.emit("chat", { comment: "A", user: { nickname: "Lisa" } }); last.emit("chat", { comment: "A", user: { nickname: "Tom" } }); last.emit("chat", { comment: "a", user: { nickname: "Eva" } });
  assert.deepStrictEqual(m.game.counts(), { a: 3, b: 0 }); h.stop();
});
test("TikTok-Weg: gleiche Nachrichten-ID doppelt = einmal; Chat-Ereignis plus rohe Daten = einmal; nur rohe Daten = trotzdem gezaehlt", async () => {
  const a = await live();
  last.emit("chat", { comment: "B", msgId: "m1", user: { userId: "1" } }); last.emit("chat", { comment: "B", msgId: "m1", user: { userId: "1" } });
  last.emit("decodedData", "WebcastChatMessage", { comment: "B", msgId: "m1", user: { userId: "1" } });
  assert.deepStrictEqual(a.m.game.counts(), { a: 0, b: 1 }); assert.strictEqual(a.m.game.stats.chat, 1); a.h.stop();
  const b = await live();
  last.emit("decodedData", "WebcastChatMessage", { content: "A", user: { id: "1" } }); last.emit("decodedData", "WebcastChatMessage", { content: "B", user: { id: "2" } });
  assert.deepStrictEqual(b.m.game.counts(), { a: 1, b: 1 }); b.h.stop();
  const c = await live();                       // beide Wege ohne Nachrichten-ID: nicht doppelt zaehlen
  last.emit("chat", { comment: "A", user: { id: "9" } }); last.emit("decodedData", "WebcastChatMessage", { comment: "A", user: { id: "9" } });
  assert.deepStrictEqual(c.m.game.counts(), { a: 1, b: 0 }); c.h.stop();
});
test("Viele echte Schreibweisen werden erkannt, andere Nachrichten stoeren nicht (jede Nachricht wird geprueft)", () => {
  const A = ["A", "a", "a!", "A.", "(a)", "Ａ", "𝐀", "𝘢", "Ⓐ", "ᴀ", "а", "🅰️", "a a", "aaa", "Team A", "Option a", "ich nehme a", "A 🔥", "@Max A", "a bitte", "#A", "1", "A​", "lol a", "a 😂😂"];
  const B = ["B", "b", "b!", "(b)", "Ｂ", "𝗕", "ⓑ", "🅱", "в", "bbb", "Team B", "Option b", "ich nehme b", "B ❤️", "@Max B", "2", "ja b"];
  for (const t of A) assert.strictEqual(parseVote(t), "A", JSON.stringify(t));
  for (const t of B) assert.strictEqual(parseVote(t), "B", JSON.stringify(t));
  for (const t of ["hallo", "ab", "a und b", "A oder B?", "was ist das", "", "3", "0"]) assert.strictEqual(parseVote(t), null, JSON.stringify(t));
});
test("Diagnose: letzte Chat-Nachrichten und Stimmen-Zaehler sind im Debug-Zustand sichtbar, nicht im normalen", async () => {
  const { m, h } = await live(); last.emit("chat", { comment: "A", user: { nickname: "Lisa" } }); last.emit("chat", { comment: "hallo", user: { nickname: "Tom" } });
  const d = m.game.snapshot(true).debug; assert.strictEqual(d.lastChats[0].text, "hallo"); assert.strictEqual(d.lastChats[1].vote, "A"); assert.ok(d.stats.voteMsgs >= 1);
  assert.ok(!JSON.stringify(m.game.snapshot(false)).includes("hallo")); h.stop();
});
