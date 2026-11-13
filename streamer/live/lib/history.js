"use strict";
// Verlauf gespielter Saetze (data/history.json): verhindert Wiederholungen ueber Neustarts und Tage hinweg.
const fs = require("fs");
const path = require("path");

class History {
  constructor(file, now = () => Date.now()) {
    this.file = file; this.now = now; this.clips = {}; this.lastMood = null; this.timer = null;
    let h = null;
    if (file) { try { h = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { h = null; } }
    if (h && typeof h === "object") {
      if (h.clips && typeof h.clips === "object") for (const k of Object.keys(h.clips)) {
        const v = h.clips[k]; if (k === "__proto__" || !v || !Number.isFinite(v.t) || !Number.isFinite(v.n)) continue;
        this.clips[k] = { t: v.t, n: v.n };
      }
      if (typeof h.lastMood === "string") this.lastMood = h.lastMood.slice(0, 20);
    }
  }
  get(file) { return Object.prototype.hasOwnProperty.call(this.clips, file) ? this.clips[file] : { t: 0, n: 0 }; }
  played(file) { const e = this.get(file); this.clips[file] = { t: this.now(), n: e.n + 1 }; this.save(); }
  setMood(m) { this.lastMood = m; this.save(); }
  save() {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 1500);
    if (this.timer.unref) this.timer.unref();
  }
  flush() {
    if (!this.file) return;
    try {
      const lim = this.now() - 30 * 86400000;
      for (const k of Object.keys(this.clips)) if (this.clips[k].t < lim) delete this.clips[k];
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file + ".tmp", JSON.stringify({ clips: this.clips, lastMood: this.lastMood })); fs.renameSync(this.file + ".tmp", this.file);
    } catch (e) { /* Verlauf ist nur ein Komfort */ }
  }
}
module.exports = { History };
