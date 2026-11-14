'use strict';
// Zuschauer-Gedächtnis (nur lokal, nur Name und Zähler, kein Chattext): erkennt neue Zuschauer, Wiederkehrer und Stammchatter.
// Die Datei data/audience.json darf jederzeit gelöscht werden. Ohne Pfad arbeitet das Modul nur im Speicher (Tests).
const fs = require('fs');
const path = require('path');

const SESSION_GAP = 6 * 3600 * 1000;      // so lange weg = "wieder da"
const REGULAR_CHATS = 15, REGULAR_VISITS = 3;

class Audience {
  constructor(opts = {}) {
    this.file = opts.path || null;
    this.clock = opts.clock || Date.now;
    this.users = new Map();
    this.session = new Set();       // in diesem Live schon begrüßt
    this.dirty = false;
    this.max = opts.max || 5000;
    if (this.file) { try { const o = JSON.parse(fs.readFileSync(this.file, 'utf8')); for (const [k, v] of Object.entries(o.users || {})) if (v && typeof v === 'object') this.users.set(k, v); } catch (e) { /* neu anfangen */ } }
  }
  key(u) { return u && u.id ? String(u.id).slice(0, 60) : null; }
  rec(u) {
    const k = this.key(u); if (!k) return null;
    let r = this.users.get(k);
    if (!r) { r = { n: String(u.name || '').slice(0, 28), first: this.clock(), last: 0, visits: 0, chats: 0, said: 0 }; this.users.set(k, r); }
    return r;
  }
  // Jemand betritt den Live oder schreibt zum ersten Mal in diesem Live. Gibt 'new' | 'back' | 'regular' | null zurück (pro Live höchstens einmal je Person).
  seen(u) {
    const k = this.key(u), r = this.rec(u);
    if (!r) return null;
    if (this.session.has(k)) return null;
    this.session.add(k);
    const now = this.clock(), fresh = r.visits === 0;
    const away = now - (r.last || now);
    r.visits += 1; r.last = now; if (u.name) r.n = String(u.name).slice(0, 28);
    this.touch();
    if (fresh) return 'new';
    if (r.chats >= REGULAR_CHATS && r.visits >= REGULAR_VISITS) return 'regular';
    if (away >= SESSION_GAP) return 'back';
    return null;
  }
  chatted(u) { const r = this.rec(u); if (!r) return; r.chats += 1; r.last = this.clock(); this.touch(); }
  touch() {
    this.dirty = true;
    if (!this.file || this._t) return;
    this._t = setTimeout(() => { this._t = null; this.save(); }, 5000);
    if (this._t.unref) this._t.unref();
  }
  save() {
    if (!this.file || !this.dirty) return;
    this.dirty = false;
    try {
      if (this.users.size > this.max) {       // älteste Einträge entfernen
        const keep = [...this.users.entries()].sort((a, b) => b[1].last - a[1].last).slice(0, this.max);
        this.users = new Map(keep);
      }
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const o = { users: Object.fromEntries(this.users) };
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(o)); fs.renameSync(this.file + '.tmp', this.file);
    } catch (e) { /* Komfort, kein Muss */ }
  }
}

module.exports = { Audience, SESSION_GAP, REGULAR_CHATS, REGULAR_VISITS };
