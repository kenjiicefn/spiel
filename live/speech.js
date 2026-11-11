'use strict';
// Sprech-Planer: waehlt Sätze aus der vorab erzeugten Bank (public/clips/lines.json), spielt immer nur einen Satz gleichzeitig,
// priorisiert Ereignisse (Geschenk > Follower > Begrüßung > Dauerreden) und füllt Pausen mit Dauerreden.
const fs = require('fs');
const path = require('path');

class Speech {
  constructor(cfg, send, rng = Math.random) {
    this.cfg = cfg; this.send = send; this.rng = rng;
    this.bank = {};
    this.bag = {};
    this.queue = [];
    this.busyUntil = 0;
    this.lastEnd = Date.now();
    this.nextIdleAt = Date.now() + 6000;
    this.recent = {};
    this.chatCooldownUntil = 0;
    this.load();
  }

  load() {
    const p = path.join(__dirname, 'public', 'clips', 'lines.json');
    try { this.bank = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { this.bank = {}; console.warn('Keine Satzbank gefunden:', p); }
  }

  pick(category, voice) {
    const items = (this.bank[category] || []).filter(x => !voice || x.voice === voice);
    if (!items.length) return null;
    const key = category + ':' + (voice || '');
    if (!this.bag[key] || !this.bag[key].length) this.bag[key] = shuffle(items.slice(), this.rng);
    return this.bag[key].pop();
  }

  // Ereignis anmelden: { category, priority, user, mood, who, key, coalesceMs, fixedKeep }
  enqueue(ev) {
    const now = Date.now();
    if (ev.key && ev.coalesceMs && this.recent[ev.key] && now - this.recent[ev.key] < ev.coalesceMs) return;
    if (ev.key) this.recent[ev.key] = now;
    const clip = this.pick(ev.category, ev.who) || (ev.fallback ? this.pick(ev.fallback, ev.who) : null);
    if (!clip) return;
    const item = { ...ev, clip, at: now };
    this.queue.push(item);
    this.queue.sort((a, b) => b.priority - a.priority || a.at - b.at);
    while (this.queue.length > this.cfg.maxQueue) {
      // niedrigste Prioritaet (zuletzt) verwerfen, Entscheidungsablauf nie
      const idx = [...this.queue].reverse().findIndex(q => !q.fixedKeep);
      if (idx < 0) break;
      this.queue.splice(this.queue.length - 1 - idx, 1);
    }
    this.pump();
  }

  pump() {
    const now = Date.now();
    if (now < this.busyUntil) return;
    // veraltete Ereignisse (Join, Follow) nach 15 s verwerfen
    this.queue = this.queue.filter(q => q.fixedKeep || now - q.at < 15000 || q.priority >= 4);
    const item = this.queue.shift();
    if (!item) return;
    this.play(item);
  }

  play(item) {
    const c = item.clip;
    this.send({
      type: 'say', who: c.voice, url: '/clips/' + c.file, text: bubble(item, c.text), mood: item.mood || 'idle', dur: c.dur, category: item.category
    });
    this.busyUntil = Date.now() + c.dur * 1000 + 450;
    this.lastEnd = this.busyUntil;
    this.scheduleIdle();
  }

  scheduleIdle() {
    const [lo, hi] = this.cfg.idleEverySec;
    this.nextIdleAt = this.busyUntil + (lo + this.rng() * (hi - lo)) * 1000;
  }

  // Chat-Text beantworten (Schluesselwörter), mit globaler Abklingzeit
  chat(user, text) {
    const now = Date.now();
    if (now < this.chatCooldownUntil) return;
    const t = String(text || '').toLowerCase();
    let cat = null;
    if (/\b(hallo|hi|hey|moin|servus|huhu)\b/.test(t)) cat = 'kw_hallo';
    else if (/\bmama\b/.test(t)) cat = 'kw_mama';
    else if (/\b(geld|konto|reich|euro)\b/.test(t)) cat = 'kw_geld';
    else if (/(wie alt|alter)/.test(t)) cat = 'kw_alter';
    else if (/(liebe|love|❤|geil|krass|stark|top)/.test(t)) cat = 'kw_liebe';
    else if (/\?/.test(t)) cat = 'kw_frage';
    if (!cat) return;
    this.chatCooldownUntil = now + 25000;
    this.enqueue({ category: cat, priority: 2, mood: 'idle', user: user && user.name });
  }

  tick(now = Date.now()) {
    this.pump();
    if (now >= this.busyUntil && !this.queue.length && now >= this.nextIdleAt) {
      this.enqueue({ category: 'idle', priority: 1, mood: 'idle' });
      if (now >= this.busyUntil) this.scheduleIdle();
    }
  }
}

function bubble(item, text) {
  const u = item.user ? '@' + item.user + ': ' : '';
  return ['gift_small', 'gift_big', 'gift_huge', 'rose', 'follow', 'share', 'join', 'topdonor_new'].includes(item.category) ? u + text : text;
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

module.exports = { Speech };
