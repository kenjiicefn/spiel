"use strict";
// Satzbank: Zufall aus einer "Tuete" ohne Wiederholung, immer nur ein Satz gleichzeitig, Prioritaeten, Warteschlange,
// Ausweich-Kategorien. Die Zeiten kommen aus lines.json (Dauer je Clip).
const fs = require("fs");
const path = require("path");

const FALLBACK = {            // wenn es fuer eine Figur keine Clips in der Kategorie gibt
  gift_huge: ["gift_big", "gift_small"], gift_big: ["gift_small"], rose: ["gift_small"], buy: ["goal_reached"],
  vote_first: ["decision_start"], result_a: ["decision_end"], result_b: ["decision_end"]
};

class Bank {
  constructor(clips, opts = {}) {
    this.rng = opts.rng || Math.random;
    this.clips = clips;                       // [{file, who, cat, text, dur}]
    this.bags = new Map();
  }
  static load(dir, exclude = []) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, "lines.json"), "utf8"));
    const ex = new Set(exclude);
    return new Bank(j.clips.filter(c => !ex.has(c.file.replace(/\.mp3$/, ""))));
  }
  has(who, cat) { return this.clips.some(c => c.who === who && c.cat === cat); }
  // Zieht den naechsten Clip aus der Tuete; ist sie leer, wird sie neu gemischt (ohne dass derselbe Clip zweimal hintereinander kommt)
  pick(who, cat) {
    let cats = [cat, ...(FALLBACK[cat] || [])], useWho = who;
    let list = null;
    for (const c of cats) { list = this.clips.filter(x => x.who === useWho && x.cat === c); if (list.length) { cat = c; break; } }
    if (!list || !list.length) { if (useWho !== "max") return this.pick("max", cat); return null; }
    const key = useWho + "|" + cat;
    let bag = this.bags.get(key);
    if (!bag || !bag.length) {
      bag = list.map(x => x.file).sort(() => this.rng() - 0.5);
      const last = this.last && this.last[key];
      if (last && bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop());   // letzter Clip darf nicht gleich wieder kommen
      this.bags.set(key, bag);
    }
    const file = bag.pop();
    (this.last = this.last || {})[key] = file;
    return list.find(x => x.file === file);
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
  busy() { return !!this.current || this.queue.length > 0; }
  _play(clip, who, cat, prio) {
    const t = this.now(); this.id++;
    this.current = { id: this.id, who, cat, prio, file: clip.file, text: clip.text, dur: clip.dur, from: t, until: t + Math.round(clip.dur * 1000) };
    this.log.push(cat + ":" + clip.file); if (this.log.length > 50) this.log.shift();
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
