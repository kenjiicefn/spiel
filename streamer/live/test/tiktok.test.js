"use strict";
// Prueft die komplette Verdrahtung lib/tiktok.js mit einer gefaelschten tiktok-live-connector-Bibliothek
// (die echte Verbindung zu TikTok kann hier nicht getestet werden, aber Syntax, Ereignisnamen und Weitergabe schon).
const test = require("node:test"), assert = require("node:assert");
const Module = require("module"), EventEmitter = require("events");
const { make } = require("./helpers");

const WebcastEvent = { CHAT: "chat", GIFT: "gift", FOLLOW: "follow", SHARE: "share", LIKE: "like", MEMBER: "member", ROOM_USER: "roomUser", STREAM_END: "streamEnd" };
const ControlEvent = { DECODED_DATA: "decodedData", DISCONNECTED: "disconnected", ERROR: "error" };
let last = null;
class Fake extends EventEmitter { constructor(u, o) { super(); this.u = u; this.o = o; last = this; } async connect() { return { roomId: "123" }; } disconnect() {} }
const origLoad = Module._load;
Module._load = function (req, ...r) { return req === "tiktok-live-connector" ? { TikTokLiveConnection: Fake, WebcastEvent, ControlEvent } : origLoad.call(this, req, ...r); };

test("tiktok.js: laedt, verbindet, gibt alle Ereignisse an das Spiel weiter", async () => {
  const { start } = require("../lib/tiktok");
  const { game } = make(); const status = {};
  const h = start({ username: "test", game, status, log: () => {} });
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(status.state, "connected");
  assert.ok(!last.o.enableExtendedGiftInfo, "Geschenkliste darf nicht abgefragt werden (Bezahlfunktion bei Euler Stream)");
  const k0 = game.konto;
  last.emit("chat", { content: "A", user: { id: "1", nickname: "x" } });
  last.emit("chat", { comment: "𝗕", user: { userId: "2", uniqueId: "y" } });
  last.emit("decodedData", "WebcastChatMessage", { content: "a", user: { id: "3" } });      // kommt das normale Chat-Ereignis an, zaehlt decodedData nicht doppelt
  assert.deepStrictEqual(game.counts(), { a: 0, b: 0 });                                       // Pause: noch nicht gezaehlt
  assert.strictEqual(Object.keys(game.pending).length, 2);          // die zwei Chat-Stimmen aus der Pause warten auf die naechste Abstimmung
  last.emit("gift", { user: { id: "9", nickname: "G" }, giftDetails: { giftName: "Rose", diamondCount: 1, giftType: 1 }, repeatCount: 2, repeatEnd: 0 });
  assert.strictEqual(game.konto, k0);                                                          // Serie noch nicht beendet
  last.emit("gift", { user: { id: "9", nickname: "G" }, giftDetails: { giftName: "Rose", diamondCount: 1, giftType: 1 }, repeatCount: 2, repeatEnd: 1 });
  assert.strictEqual(game.konto, k0 + 200);
  last.emit("follow", { user: { id: "5", nickname: "F" } }); last.emit("share", { user: { id: "6", nickname: "S" } });
  assert.strictEqual(game.konto, k0 + 200 + 10 + 5);
  last.emit("like", { likeCount: 5, totalLikeCount: 5, user: { id: "7" } }); last.emit("member", {}); last.emit("roomUser", { totalUser: "42" });
  assert.strictEqual(status.counts.chat, 2); assert.strictEqual(status.counts.gift, 1); assert.strictEqual(game.viewers, 42);
  h.stop();
});
