'use strict';
// Sprech-Planer: waehlt Saetze aus der vorab erzeugten Bank (public/clips/lines.json), spielt immer nur einen Satz gleichzeitig,
// priorisiert Ereignisse (Geschenk > Follower > Begruessung > Dauerreden) und fuellt Pausen mit Dauerreden, Tagesform-Sprueche
// und Aufforderungen an die Zuschauer. Ein Verlauf (data/history.json) verhindert Wiederholungen ueber Neustarts und Tage hinweg.
const fs = require('fs');
const path = require('path');
const rules = require('./rules');

const MOODS = { gut: 'in Topform', muede: 'müde', hungrig: 'hungrig', nervoes: 'nervös' };
// Aufforderungen: nur Liken, Folgen, Teilen, Chatten, Abstimmen (nie Geschenke; "cta_gift" ist gesperrt, siehe rules.js)
const CTA_KINDS = ['like', 'follow', 'share', 'chat', 'vote'];
const MODE_FACTOR = { leise: 2, normal: 1, viel: 0.5 };

class Speech {
  // cfg: { maxQueue, main (die Haupt-Konfiguration, wird live gelesen) }; opts: { historyPath, clock }
  constructor(cfg, send, rng = Math.random, opts = {}) {
    this.cfg = cfg; this.send = send; this.rng = rng;
    this.clock = opts.clock || Date.now;
    this.historyPath = opts.historyPath || null;
    this.main = cfg.main || { idleEverySec: cfg.idleEverySec };
    this.bank = {};
    this.queue = [];
    this.busyUntil = 0;
    this.recent = {};
    this.chatCooldownUntil = 0;
    this.phase = 'pause';
    this.boughtCount = 0;
    this.load();
    this.history = this.readHistory();
    const now = this.clock();
    this.liveStart = now;
    this.liveDone = {};
    this.lastEnd = now;
    this.nextIdleAt = now + 6000;
    this.nextCtaAt = now + 150000;
    this.nextHintAt = now + 240000;          // Hinweis zu Spielgeld/KI (selten)
    this.chatActive = true;                 // wird vom Server gesetzt: nur wenn im Chat etwas los ist, wird aufgefordert
    this.ctaBag = [];
    this.lastCta = null;
    this.mood = this.chooseMood();
  }

  load() {
    const p = path.join(__dirname, 'public', 'clips', 'lines.json');
    try { this.bank = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { this.bank = {}; console.warn('Keine Satzbank gefunden:', p); }
  }

  // ---------- Verlauf (Wiederholungssperre ueber Neustarts) ----------
  readHistory() {
    let h = null;
    if (this.historyPath) { try { h = JSON.parse(fs.readFileSync(this.historyPath, 'utf8')); } catch (e) { h = null; } }
    if (!h || typeof h !== 'object') h = {};
    if (!h.clips || typeof h.clips !== 'object') h.clips = {};
    return h;
  }
  saveHistory() {
    if (!this.historyPath || this._saving) return;
    this._saving = setTimeout(() => {
      this._saving = null;
      try {
        // alte Eintraege (aelter als 30 Tage) aufraeumen
        const lim = this.clock() - 30 * 86400000;
        for (const [k, v] of Object.entries(this.history.clips)) if (v.t < lim) delete this.history.clips[k];
        fs.mkdirSync(path.dirname(this.historyPath), { recursive: true });
        fs.writeFileSync(this.historyPath + '.tmp', JSON.stringify(this.history)); fs.renameSync(this.historyPath + '.tmp', this.historyPath);
      } catch (e) { /* Verlauf ist nur ein Komfort */ }
    }, 1500);
    if (this._saving.unref) this._saving.unref();
  }
  markPlayed(file) {
    const e = this.history.clips[file] || { t: 0, n: 0 };
    e.t = this.clock(); e.n += 1; this.history.clips[file] = e;
    this.saveHistory();
  }

  // Satz waehlen: bevorzugt nie oder lange nicht gespielte; zuletzt gespielte (Sperrzeit) werden nur genommen, wenn nichts anderes da ist
  // Spielbar ist ein Satz nur, wenn er nicht abgeschaltet ist ("off": true in lines.json), die Kategorie nicht gesperrt ist
  // und (im Sicheren Modus) kein Wort der Sperrliste enthaelt. Dank-Kategorien (Danke nach einem Geschenk) sind davon ausgenommen.
  playable(category, x) {
    if (x.off || rules.BLOCKED_CATS.includes(category)) return false;
    if (this.main.safeMode !== false && !rules.isDankCat(category) && (rules.find(x.text) || rules.findGamble(x.text))) return false;
    return true;
  }
  pick(category, voice) {
    const items = (this.bank[category] || []).filter(x => (!voice || x.voice === voice) && this.playable(category, x));
    if (!items.length) return null;
    if (items.length === 1) return items[0];
    const now = this.clock();
    const block = (this.main.repeatBlockHours == null ? 12 : this.main.repeatBlockHours) * 3600000;
    const h = f => this.history.clips[f] || { t: 0, n: 0 };
    let pool = items.filter(x => now - h(x.file).t >= block);
    if (!pool.length) {                                   // alles kuerzlich gespielt: die am laengsten ruhenden
      const oldest = Math.min(...items.map(x => h(x.file).t));
      pool = items.filter(x => h(x.file).t <= oldest + 1);
    }
    const fresh = pool.filter(x => h(x.file).n === 0);
    const use = fresh.length ? fresh : pool;
    return use[Math.floor(this.rng() * use.length)];
  }

  // ---------- Tagesform ----------
  chooseMood() {
    const keys = Object.keys(MOODS).filter(k => (this.bank['mood_' + k] || []).length);
    if (!keys.length) return null;
    const cand = keys.length > 1 ? keys.filter(k => k !== this.history.lastMood) : keys;
    const m = cand[Math.floor(this.rng() * cand.length)];
    this.history.lastMood = m; this.saveHistory();
    return m;
  }
  setMood(m) { if (m === 'auto') this.mood = this.chooseMood(); else if (MOODS[m]) this.mood = m; }
  moodLabel() { return this.mood ? MOODS[this.mood] : ''; }

  // ---------- Ereignisse ----------
  // Ereignis anmelden: { category, priority, user, mood, who, key, coalesceMs, fixedKeep, fallback }
  enqueue(ev) {
    const now = this.clock();
    if (ev.key && ev.coalesceMs && this.recent[ev.key] && now - this.recent[ev.key] < ev.coalesceMs) return;
    if (ev.key) this.recent[ev.key] = now;
    let clip = this.pick(ev.category, ev.who);
    for (const f of [].concat(ev.fallback || [])) { if (clip) break; clip = this.pick(f, ev.who); }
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
    const now = this.clock();
    if (now < this.busyUntil) return;
    // veraltete Ereignisse (Join, Follow) nach 15 s verwerfen
    this.queue = this.queue.filter(q => q.fixedKeep || now - q.at < 15000 || q.priority >= 4);
    const item = this.queue.shift();
    if (!item) return;
    this.play(item);
  }

  play(item) {
    const c = item.clip;
    this.markPlayed(c.file);
    this.send({
      type: 'say', who: c.voice, url: '/clips/' + c.file, text: bubble(item, c.text), mood: item.mood || 'idle', dur: c.dur, category: item.category
    });
    this.busyUntil = this.clock() + c.dur * 1000 + 450;
    this.lastEnd = this.busyUntil;
    this.scheduleIdle();
  }

  factor() { return MODE_FACTOR[this.main.idleMode || 'normal'] || 1; }

  scheduleIdle() {
    const [lo, hi] = this.main.idleEverySec || [20, 34];
    this.nextIdleAt = this.busyUntil + (lo + this.rng() * (hi - lo)) * 1000 * this.factor();
  }

  // Begruessung beim Start: Startsatz + passend zur Tageszeit
  greet() {
    const h = new Date(this.clock()).getHours();
    const slot = h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : h >= 17 && h < 22 ? 'evening' : 'night';
    this.liveStart = this.clock();
    this.enqueue({ category: 'start', priority: 7, mood: 'joy', fixedKeep: true });
    this.enqueue({ category: 'greet_' + slot, priority: 6, mood: 'joy', fixedKeep: true });
  }

  // Chat-Text beantworten (Schluesselwoerter), mit globaler Abklingzeit
  chat(user, text) {
    const now = this.clock();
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

  // naechste Aufforderung: abwechselnd, nie zweimal dasselbe hintereinander; Abstimmen nur ausserhalb einer Abstimmung
  nextCta() {
    for (let tries = 0; tries < 12; tries++) {
      if (!this.ctaBag.length) this.ctaBag = shuffle(CTA_KINDS.slice(), this.rng);
      const k = this.ctaBag.pop();
      if (k === this.lastCta) continue;
      if (k === 'vote' && (this.phase === 'announce' || this.phase === 'vote')) continue;
      if (!(this.bank['cta_' + k] || []).some(x => this.playable('cta_' + k, x))) continue;
      this.lastCta = k;
      return 'cta_' + k;
    }
    return null;
  }

  // Dauerreden: Tagesform-Spruch, Regal-Hinweis oder normaler Spruch
  idleCategory() {
    const r = this.rng();
    if (this.mood && r < 0.3) return 'mood_' + this.mood;
    if (this.boughtCount > 0 && r < 0.4) return 'regal_hint';
    if (r < 0.6 && (this.bank.idle_story || []).some(x => this.playable('idle_story', x))) return 'idle_story';
    return 'idle';
  }

  tick(now = this.clock()) {
    this.pump();
    if (now < this.busyUntil || this.queue.length) return;
    const mode = this.main.idleMode || 'normal';
    if (mode === 'aus') return;
    // Meilensteine der Live-Dauer
    for (const [min, cat] of [[30, 'live_30'], [60, 'live_60'], [120, 'live_120']]) {
      if (!this.liveDone[cat] && now - this.liveStart >= min * 60000) { this.liveDone[cat] = true; this.enqueue({ category: cat, priority: 3, mood: 'joy' }); return; }
    }
    // Hinweis zu Spielgeld / KI-Stimme (selten, ehrlich, ohne Aufforderung)
    if (now >= this.nextHintAt && this.phase !== 'announce' && this.phase !== 'vote') {
      const [hl, hh] = this.main.hintEverySec || [420, 720];
      this.nextHintAt = now + (hl + this.rng() * (hh - hl)) * 1000;
      this.hintFlip = !this.hintFlip;
      const hc = this.hintFlip ? 'hint_spielgeld' : 'hint_ki';
      if ((this.bank[hc] || []).some(x => this.playable(hc, x))) { this.enqueue({ category: hc, priority: 2, mood: 'idle' }); return; }
    }
    // Aufforderung an die Zuschauer (selten, abwechselnd, nur wenn im Chat etwas los ist)
    if (now >= this.nextCtaAt && this.phase !== 'announce' && this.phase !== 'vote' && this.chatActive !== false) {
      const cat = this.nextCta();
      const [lo, hi] = this.main.ctaEverySec || [240, 420];
      this.nextCtaAt = now + (lo + this.rng() * (hi - lo)) * 1000 * this.factor();
      if (cat) { this.enqueue({ category: cat, priority: 2, mood: 'joy' }); return; }
    }
    if (now >= this.nextIdleAt) {
      this.enqueue({ category: this.idleCategory(), priority: 1, mood: 'idle', fallback: 'idle' });
      if (now >= this.busyUntil) this.scheduleIdle();
    }
  }
}

function bubble(item, text) {
  const u = item.user ? '@' + item.user + ': ' : '';
  return ['gift_small', 'gift_big', 'gift_huge', 'rose', 'follow', 'share', 'join', 'newviewer', 'returning', 'stammgast'].includes(item.category) ? u + text : text;
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

module.exports = { Speech, MOODS, CTA_KINDS };
