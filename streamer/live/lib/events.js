"use strict";
// Normalisiert TikTok-Ereignisse. Die Bibliothek wechselt zwischen Schreibweisen (comment/content, id/userId/uniqueId ...),
// deshalb werden hier immer BEIDE gelesen. Nichts davon wird geraten: siehe Tests mit Beispielen im echten Format.

function pick(...vals) { for (const v of vals) if (v !== undefined && v !== null && v !== "") return v; return undefined; }
function num(v, d = 0) { if (v === undefined || v === null || v === "") return d; const n = Number(typeof v === "bigint" ? v.toString() : v); return Number.isFinite(n) ? n : d; }

function userOf(d) {
  const u = (d && (d.user || d.userInfo)) || {};
  const id = pick(u.id, u.userId, u.idStr, u.uniqueId, d && d.userId, d && d.uniqueId, u.nickname, d && d.nickname);
  const name = pick(u.nickname, u.uniqueId, d && d.nickname, d && d.uniqueId, id, "Gast");
  return { id: String(id === undefined ? "?" : id), name: String(name) };
}

function chat(d) {
  const text = pick(d && d.content, d && d.comment, d && d.text, "");
  const u = userOf(d);
  const t = pick(d && d.common && d.common.createTime, d && d.createTime, d && d.timestamp, "");
  return { userId: u.id, name: u.name, text: String(text == null ? "" : text), t: String(t) };
}

function gift(d) {
  const g = (d && (d.giftDetails || d.gift)) || {};
  const u = userOf(d);
  const name = String(pick(g.giftName, g.name, d && d.giftName, d && d.name, "Geschenk"));
  const diamonds = num(pick(g.diamondCount, g.diamond_count, d && d.diamondCount, d && d.diamond_count), 0);
  const type = num(pick(g.giftType, g.type, d && d.giftType), 0);
  const repeat = Math.max(1, num(pick(d && d.repeatCount, d && d.comboCount, d && d.groupCount), 1));
  const repeatEnd = !!num(pick(d && d.repeatEnd), 0);
  // Serien-Geschenke (type 1) erst am Ende der Serie zaehlen, sonst wuerde jede Zwischenmeldung doppelt zaehlen
  const final = type === 1 ? repeatEnd : true;
  return { userId: u.id, name: u.name, gift: name, diamonds, repeat, final, type };
}

function social(d) { const u = userOf(d); return { userId: u.id, name: u.name }; }
function like(d) { const u = userOf(d); return { userId: u.id, name: u.name, count: Math.max(1, num(pick(d && d.likeCount, d && d.count), 1)), total: num(pick(d && d.totalLikeCount, d && d.total), 0) }; }
function viewers(d) { return num(pick(d && d.totalUser, d && d.viewerCount, d && d.total, d && d.popularity), 0); }

// Doppelte filtern (z. B. wenn dasselbe Chat-Ereignis zweimal ankommt: einmal als Ereignis, einmal ueber decodedData)
class Dedupe {
  constructor(ttlMs = 2500, now = () => Date.now()) { this.ttl = ttlMs; this.now = now; this.m = new Map(); }
  seen(key) {
    const t = this.now();
    for (const [k, v] of this.m) if (t - v > this.ttl) this.m.delete(k);
    if (this.m.has(key)) return true;
    this.m.set(key, t); return false;
  }
}

module.exports = { chat, gift, social, like, viewers, userOf, Dedupe, num };
