"use strict";
// Satzbank: Zufall aus einer "Tuete" ohne Wiederholung, immer nur ein Satz gleichzeitig, Prioritaeten, Warteschlange,
// Ausweich-Kategorien. Die Zeiten kommen aus lines.json (Dauer je Clip).
const fs = require("fs");
const path = require("path");

const FALLBACK = {            // wenn es fuer eine Figur keine Clips in der Kategorie gibt
  gift_huge: ["gift_big", "gift_small"], gift_big: ["gift_small"], rose: ["gift_small"], buy: ["goal_reached"],
  vote_first: ["decision_start"], wheel_start_gift: ["wheel_start"], result_a: ["decision_end"], result_b: ["decision_end"]
};

class Bank {
  constructor(clips, opts = {}) {
    this.rng = opts.rng || Math.random;
    this.clips = clips;                       // [{file, who, cat, text, dur}]
    this.bags = new Map();
    this.reject = opts.reject || null;        // Filter: Clips, die gerade nicht gespielt werden duerfen (z. B. TikTok-sicherer Modus)
    this.history = opts.history || null;      // Verlauf (lib/history.js): gesperrte Saetze werden nicht gespielt
    this.now = opts.now || (() => Date.now());
    this.blockHours = opts.blockHours == null ? 12 : opts.blockHours;
  }
  static load(dir, exclude = [], opts = {}) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, "lines.json"), "utf8"));
    const ex = new Set(exclude);
    return new Bank(j.clips.filter(c => !ex.has(String(c.file || "").replace(/\.mp3$/, ""))), opts);
  }
  has(who, cat) { return this.clips.some(c => c.who === who && c.cat === cat && !(this.reject && this.reject(c))); }
  // Saetze der Kategorie ohne die in den letzten Stunden gespielten (ist alles gesperrt: die am laengsten ruhenden)
  allowed(list) {
    if (!this.history || !this.blockHours || list.length < 2) return list;
    const lim = this.now() - this.blockHours * 3600000;
    const pool = list.filter(x => this.history.get(x.file || x.text).t < lim);
    if (pool.length) return pool;
    const oldest = Math.min(...list.map(x => this.history.get(x.file || x.text).t));
    return list.filter(x => this.history.get(x.file || x.text).t <= oldest + 1);
  }
  // Zieht den naechsten Clip aus der Tuete; ist sie leer, wird sie neu gemischt (ohne dass derselbe Clip zweimal hintereinander kommt)
  pick(who, cat) {
    let cats = [cat, ...(FALLBACK[cat] || (String(cat).startsWith("buy_") ? ["buy", "goal_reached"] : String(cat).endsWith("_gift") ? [String(cat).slice(0, -5)] : []))], useWho = who;
    let list = null;
    for (const c of cats) { list = this.clips.filter(x => x.who === useWho && x.cat === c); if (list.length) { cat = c; break; } }
    if (!list || !list.length) { if (useWho !== "max") return this.pick("max", cat); return null; }
    if (this.reject) { const keep = list.filter(x => !this.reject(x)); if (!keep.length && list.length) return null; list = keep; }
    list = this.allowed(list);
    const key = useWho + "|" + cat;
    let bag = this.bags.get(key);
    const okFiles = new Set(list.map(x => x.file || x.text));
    if (bag) { bag = bag.filter(f => okFiles.has(f)); this.bags.set(key, bag); }
    if (!bag || !bag.length) {
      bag = list.map(x => x.file || x.text).sort(() => this.rng() - 0.5);
      const last = this.last && this.last[key];
      if (last && bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop());   // letzter Clip darf nicht gleich wieder kommen
      this.bags.set(key, bag);
    }
    const file = bag.pop();
    (this.last = this.last || {})[key] = file;
    return list.find(x => (x.file || x.text) === file);
  }
}

class Speaker {
  constructor(bank, opts = {}) {
    this.bank = bank; this.now = opts.now || (() => Date.now()); this.gap = opts.gapMs ?? 350;
    this.queue = []; this.current = null; this.id = 0; this.log = []; this.onSpeak = opts.onSpeak || (() => {});
  }
  // prio: hoeher = wichtiger. ttl: so lange darf der Satz warten, sonst verfaellt er.
  say(who, cat, prio = 10, ttlMs = 8000) {
    const clip = this.bank.pick(who, cat);
    if (!clip) return false;
    const t = this.now();
    if (!this.current && !this.queue.length) { this._play(clip, who, cat, prio); return true; }
    if (this.queue.length >= 4) {                       // Warteschlange voll: nur wichtigere Saetze verdraengen den schwaechsten
      this.queue.sort((a, b) => a.prio - b.prio);
      if (this.queue[0].prio >= prio) return false;
      this.queue.shift();
    }
    this.queue.push({ clip, who, cat, prio, exp: t + ttlMs });
    this.queue.sort((a, b) => b.prio - a.prio);
    return true;
  }
  // Text ohne Audio (z. B. vom Streamer im Panel getippt): erscheint in der Sprechblase
  sayText(who, text, prio = 99) {
    const t = String(text || "").trim().slice(0, 140); if (!t) return false;
    const clip = { file: null, who, cat: "text", text: t, dur: Math.max(3, Math.round((1.8 + t.length * 0.06) * 10) / 10) };
    this.queue = this.queue.filter(q => q.prio < prio); this._play(clip, who, "text", prio); return true;
  }
  busy() { return !!this.current || this.queue.length > 0; }
  _play(clip, who, cat, prio) {
    const t = this.now(); this.id++;
    this.current = { id: this.id, who, cat, prio, file: clip.file, text: clip.text, dur: clip.dur, from: t, until: t + Math.round(clip.dur * 1000) };
    this.log.push(cat + ":" + (clip.file || clip.text)); if (this.log.length > 50) this.log.shift();
    if (this.bank.history) this.bank.history.played(clip.file || clip.text);
    this.onSpeak(this.current);
  }
  tick() {
    const t = this.now();
    if (this.current && t >= this.current.until + this.gap) this.current = null;
    this.queue = this.queue.filter(q => q.exp > t);
    if (!this.current && this.queue.length) { const q = this.queue.shift(); this._play(q.clip, q.who, q.cat, q.prio); }
    return this.current;
  }
  active() { return this.current && this.now() < this.current.until ? this.current : null; }
}

module.exports = { Bank, Speaker, FALLBACK };
