'use strict';
// Zufalls-Events, gemeinsame Chat-Challenges, Mini-Spiele im Chat und Geschenk-Stufen (reines Modul, ohne Netzwerk).
// Alles ist Spielgeld. Die Definitionen stehen in events.json, challenges.json und minigames.json (leicht erweiterbar)
// und werden beim Laden geprueft: kaputte Eintraege werden mit Warnung verworfen, Aufrufe zu Geschenken sind verboten.
const fs = require('fs');
const path = require('path');
const { cleanName } = require('./store');
const rules = require('./rules');

// Aufforderungen zu Geschenken und Glücksspiel-Muster duerfen in keiner Definition vorkommen (TikTok hat den Account schon einmal gesperrt).
// Die Sperrliste steht zentral in rules.js (gleiche Liste wie im Lint "npm run lint:rules").
const GIFT_RE = rules.FORBIDDEN;
const ANIMS = ['siren', 'rain', 'lightning', 'coins', 'birds', 'notes', 'phone', 'sparkle', 'shake'];
const SOUNDS = ['siren', 'rain', 'thunder', 'coin', 'cash', 'coo', 'guitar', 'phone', 'fanfare', 'fail', 'ding', 'whoosh', 'win', 'pop'];
const MOODS = ['idle', 'joy', 'think', 'worry', 'scream', 'shock'];
const CHALLENGE_TYPES = { likes: 'Likes', chat: 'Nachrichten', chatters: 'Leute', follows: 'Follower', shares: 'Mal geteilt' };
const MINI_TYPES = ['coin', 'number', 'word', 'riddle', 'poll', 'guess'];
const GIFT_TIERS = ['klein', 'mittel', 'groß', 'riesig'];
const PAUSE_PHASES = ['announce', 'vote', 'gameover'];   // waehrend einer Abstimmung pausieren Mini-Spiele
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- Pruefung der Definitionen ----------
function cleanText(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001F\u007F-\u009F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }
const numIn = (v, lo, hi, def) => { const n = Number(v); return typeof v !== 'object' && v !== '' && Number.isFinite(n) ? clamp(n, lo, hi) : def; };
const idOk = id => typeof id === 'string' && /^[a-z0-9_-]{1,32}$/.test(id);
const catOk = c => typeof c === 'string' && /^[a-z0-9_]{1,40}$/.test(c);

// Wirkung: { konto: 20 | [10,30], kontoPct: 2 (minus = Verlust), min, max, rauswurf: -3 }
function cleanEffect(e) {
  const o = {};
  if (!e || typeof e !== 'object') return o;
  if (Array.isArray(e.konto) && e.konto.length === 2) { const a = numIn(e.konto[0], -1e9, 1e9, 0), b = numIn(e.konto[1], -1e9, 1e9, 0); o.konto = [Math.min(a, b), Math.max(a, b)]; }
  else if (e.konto !== undefined) o.konto = numIn(e.konto, -1e9, 1e9, 0);
  if (e.kontoPct !== undefined) { o.kontoPct = numIn(e.kontoPct, -100, 100, 0); o.min = numIn(e.min, 0, 1e9, 0); o.max = numIn(e.max, 0, 1e9, 1e9); }
  if (e.rauswurf !== undefined) o.rauswurf = Math.round(numIn(e.rauswurf, -100, 100, 0));
  return o;
}
function giftFree(...texts) { return !texts.some(t => rules.find(t) || rules.findGamble(t)); }

function checkEvent(r) {
  if (!r || typeof r !== 'object' || !idOk(r.id)) return 'ungültige ID';
  const title = cleanText(r.title, 40), text = cleanText(r.text, 140);
  if (!title || !text) return 'Titel oder Text fehlt';
  if (!giftFree(title, text)) return 'Wort aus der Sperrliste (siehe rules.js)';
  const effect = cleanEffect(r.effect);
  const rw = effect.rauswurf || 0, k = Array.isArray(effect.konto) ? effect.konto[0] + effect.konto[1] : (effect.konto || 0) + (effect.kontoPct || 0);
  const tone = ['good', 'bad', 'neutral'].includes(r.tone) ? r.tone : (rw > 0 || k < 0 ? 'bad' : rw < 0 || k > 0 ? 'good' : 'neutral');
  const say = r.say && typeof r.say === 'object' ? r.say : {};
  const img = typeof r.image === 'string' && /^[\w][\w./-]{0,80}\.(png|jpe?g|gif|svg|webp)$/i.test(r.image) && !r.image.includes('..') ? r.image : null;
  return { ok: true, def: {
    id: r.id, title, text, icon: cleanText(r.icon, 8) || '✨', image: img, durSec: numIn(r.durSec, 3, 20, 7), weight: numIn(r.weight, 0, 100, 10), tone,
    anim: ANIMS.includes(r.anim) ? r.anim : 'sparkle', sound: SOUNDS.includes(r.sound) ? r.sound : (tone === 'bad' ? 'fail' : 'ding'), effect,
    say: { category: catOk(say.category) ? say.category : (tone === 'bad' ? 'outcome_bad' : 'outcome_good'), fallback: catOk(say.fallback) ? say.fallback : null, who: say.who === 'mama' ? 'mama' : 'max', mood: MOODS.includes(say.mood) ? say.mood : (tone === 'bad' ? 'worry' : 'joy') }
  } };
}

function checkChallenge(r) {
  if (!r || typeof r !== 'object' || !idOk(r.id)) return 'ungültige ID';
  if (!Object.prototype.hasOwnProperty.call(CHALLENGE_TYPES, r.type)) return 'unbekannte Art (erlaubt: ' + Object.keys(CHALLENGE_TYPES).join(', ') + ')';
  const title = cleanText(r.title, 60), hint = cleanText(r.hint, 90);
  if (!title) return 'Titel fehlt';
  if (!giftFree(title, hint)) return 'Wort aus der Sperrliste (siehe rules.js)';
  return { ok: true, def: {
    id: r.id, title, hint, type: r.type, unit: CHALLENGE_TYPES[r.type], target: Math.round(numIn(r.target, 1, 100000, 10)), durSec: Math.round(numIn(r.durSec, 15, 900, 60)),
    weight: numIn(r.weight, 0, 100, 10), icon: cleanText(r.icon, 8) || '🎯', reward: cleanEffect(r.reward), penalty: cleanEffect(r.penalty)
  } };
}

function checkMini(r) {
  if (!r || typeof r !== 'object' || !idOk(r.id)) return 'ungültige ID';
  if (!MINI_TYPES.includes(r.type)) return 'unbekannte Art (erlaubt: ' + MINI_TYPES.join(', ') + ')';
  const title = cleanText(r.title, 40), prompt = cleanText(r.prompt, 90);
  if (!title) return 'Titel fehlt';
  const def = { id: r.id, type: r.type, title, prompt, icon: cleanText(r.icon, 8) || '🎲', durSec: Math.round(numIn(r.durSec, 15, 120, 35)), weight: numIn(r.weight, 0, 100, 10), reward: cleanEffect(r.reward) };
  if (r.type === 'number') {
    def.min = Math.round(numIn(r.min, 1, 98, 1)); def.max = Math.round(numIn(r.max, def.min + 2, 99, 10));
  }
  if (r.type === 'word') {
    const words = (Array.isArray(r.words) ? r.words : []).map(w => cleanText(w, 20).toUpperCase()).filter(w => /^[A-ZÄÖÜß]{3,20}$/.test(w));
    if (!words.length) return 'keine gültigen Wörter (3 bis 20 Buchstaben)';
    def.words = [...new Set(words)];
  }
  if (r.type === 'riddle') {      // Wort-Quiz: Rätsel (q) mit Lösungswort (a)
    const items = (Array.isArray(r.items) ? r.items : []).map(x => ({ q: cleanText(x && x.q, 90), a: cleanText(x && x.a, 20).toUpperCase() })).filter(x => x.q && /^[A-ZÄÖÜß]{3,20}$/.test(x.a));
    if (!items.length) return 'keine gültigen Rätsel (Frage q und Lösungswort a mit 3 bis 20 Buchstaben)';
    def.items = items;
  }
  if (r.type === 'poll') {        // Ja/Nein-Umfrage "Sollte Max ...?"
    const items = (Array.isArray(r.items) ? r.items : []).map(x => ({ q: cleanText(x && x.q, 90) })).filter(x => x.q);
    if (!items.length) return 'keine Fragen (items mit q)';
    def.items = items;
  }
  if (!giftFree(title, prompt, ...(def.words || []), ...(def.items || []).flatMap(x => [x.q, x.a]))) return 'Wort aus der Sperrliste (siehe rules.js)';
  return { ok: true, def };
}

function loadList(dir, file, check, warn) {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') warn(`${file}: nicht lesbar (${e.message})`); return []; }
  if (raw && !Array.isArray(raw)) raw = raw.items || raw.events || raw.challenges || raw.minigames || [];
  if (!Array.isArray(raw)) return [];
  const out = [], ids = new Set();
  raw.slice(0, 200).forEach((r, i) => {
    const c = check(r);
    if (c.ok && ids.has(c.def.id)) { warn(`${file}: Eintrag ${i + 1} übersprungen (doppelte ID ${c.def.id})`); return; }
    if (c.ok) { ids.add(c.def.id); out.push(c.def); } else warn(`${file}: Eintrag ${i + 1}${r && r.id ? ' (' + r.id + ')' : ''} übersprungen: ${c}`);
  });
  return out;
}

function loadDefs(dir = __dirname, warn = m => console.warn('Warnung:', m)) {
  return {
    events: loadList(dir, 'events.json', checkEvent, warn),
    challenges: loadList(dir, 'challenges.json', checkChallenge, warn),
    minigames: loadList(dir, 'minigames.json', checkMini, warn)
  };
}

// Standardwerte, falls config.json (aelterer Stand) die neuen Abschnitte nicht kennt
const DEFAULTS = {
  zufallsEvents: { enabled: true, firstSec: 150, minMin: 3, maxMin: 6 },
  challenges: { enabled: true, firstSec: 240, minMin: 4, maxMin: 7 },
  miniSpiele: { enabled: false, firstSec: 180, minMin: 4, maxMin: 7 },   // seit 1.14 standardmäßig aus (Code bleibt, im Panel nur als Option)
  likeRush: { enabled: true, firstSec: 240, minMin: 4, maxMin: 8, durSec: 60, target: 300, mult: 2, rewardEuro: 150, rewardRw: -5 },
  sounds: { enabled: true, follow: 0.8, like: 0.35, share: 0.7, milestone: 0.7, event: 0.7, buy: 0.8 },
  giftFx: { enabled: true, scale: 1, tiers: [1, 10, 100, 500] },
  dailyGoal: { enabled: true, chat: 60 },
  audience: { enabled: true },
  safeMode: true, giftMessages: true, giftsGiveMoney: true, giftBonusEuro: 5, dankProEinheit: 100, dankMax: 100000,
  calm: false
};
function applyDefaults(cfg) {
  for (const [k, v] of Object.entries(DEFAULTS)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (!cfg[k] || typeof cfg[k] !== 'object') cfg[k] = {}; for (const [kk, vv] of Object.entries(v)) if (cfg[k][kk] === undefined) cfg[k][kk] = vv; }
    else if (cfg[k] === undefined) cfg[k] = v;
  }
  return cfg;
}

const KIND_CFG = { event: 'zufallsEvents', challenge: 'challenges', mini: 'miniSpiele', rush: 'likeRush' };

class Director {
  constructor(game) {
    this.g = game;
    this.seq = 0;
    this.ev = null; this.ch = null; this.mini = null; this.rush = null;
    this.next = { event: null, challenge: null, mini: null, rush: null };
    this.recent = { event: [], challenge: [], mini: [] };
    this.lastEndAt = 0;
    this.lastTickAt = null;
    this.wins = new Map();            // Nutzer-ID -> { name, wins, at } (Ehrenplatz auf der Fan-Wand)
    this.msgAt = new Map();           // Nutzer-ID -> Zeit der letzten gezaehlten Chat-Nachricht (Challenge)
    this.holdFrom = null;
    this.usedItems = {};              // Mini-Spiele mit Fragenliste: schon gestellte Fragen (Abwechslung)
  }

  get cfg() { return this.g.cfg; }
  now() { return this.g.clock(); }
  defs(kind) { const c = this.cfg; return (kind === 'event' ? c.eventDefs : kind === 'challenge' ? c.challengeDefs : c.minigameDefs) || []; }
  section(kind) { return this.cfg[KIND_CFG[kind]] || DEFAULTS[KIND_CFG[kind]]; }
  calm() { return !!this.cfg.calm; }
  enabled(kind) { return this.section(kind).enabled !== false && !this.calm(); }
  paused() { return PAUSE_PHASES.includes(this.g.phase); }
  voting() { return this.g.phase === 'announce' || this.g.phase === 'vote'; }

  // ---------- Zeitplan ----------
  schedule(kind, now, first) {
    const c = this.section(kind);
    if (first) { this.next[kind] = now + (c.firstSec || 120) * 1000; return; }
    const lo = Math.max(30, (c.minMin || 3) * 60), hi = Math.max(lo, (c.maxMin || 6) * 60);
    this.next[kind] = now + (lo + this.g.rng() * (hi - lo)) * 1000;
  }

  tick(now = this.now()) {
    const dt = this.lastTickAt == null ? 0 : Math.max(0, now - this.lastTickAt);
    this.lastTickAt = now;
    if (this.ev && now >= this.ev.endsAt) { this.ev = null; this.lastEvEnd = now; this.g.emitState(); }
    if (this.ch) {
      if (this.ch.state === 'run' && now >= this.ch.endsAt) this.finishChallenge(false, now);
      else if (this.ch.state === 'done' && now >= this.ch.holdUntil) { this.ch = null; this.g.emitState(); }
    }
    if (this.rush) {
      if (this.rush.state === 'run' && now >= this.rush.endsAt) this.finishRush(false, now);
      else if (this.rush.state === 'done' && now >= this.rush.holdUntil) { this.rush = null; this.g.emitState(); }
    }
    if (this.mini) {
      const m = this.mini;
      if (m.state === 'open') {
        const p = this.paused();
        if (p) m.endsAt += dt;                                // Uhr steht still, solange abgestimmt wird
        if (p !== m.paused) { m.paused = p; this.g.emitState(); }
        if (!p && now >= m.endsAt) this.finishMini(now, null);
      } else if (now >= m.holdUntil) { this.mini = null; this.g.emitState(); }
    }
    this.autoStart(now);
  }

  autoStart(now) {
    const g = this.g;
    for (const kind of ['event', 'challenge', 'mini', 'rush']) {
      if (!this.enabled(kind)) { this.next[kind] = null; continue; }
      if (this.next[kind] == null) this.schedule(kind, now, true);
    }
    if (g.phase === 'gameover' || this.calm()) return;
    const gap = now - this.lastEndAt >= 20000;
    const calmPhase = g.phase === 'pause' || g.phase === 'result';
    const miniPhase = g.phase === 'result' || (g.phase === 'pause' && g.holdDecisions);   // Mini-Spiele starten nach einer Abstimmung (12 s Ergebnis), nie mitten in der Pause davor
    if (this.next.event != null && now >= this.next.event && !this.ev && calmPhase && !(this.mini && this.mini.state === 'result')) {
      this.schedule('event', now); this.startEvent(null, {}, now);
    }
    if (this.next.challenge != null && now >= this.next.challenge && !this.ch && !this.mini && !this.rush && gap) {
      this.schedule('challenge', now); this.startChallenge(null, {}, now);
    }
    if (this.next.rush != null && now >= this.next.rush && !this.rush && !this.ch && gap && g.chatActive(now) && g.phase !== 'announce') {
      this.schedule('rush', now); this.startRush({ }, now);
    }
    if (this.next.mini != null && now >= this.next.mini && !this.mini && !this.ch && gap && miniPhase && !this.ev) {
      this.schedule('mini', now); this.startMini(null, {}, now);
    }
  }

  pickDef(kind, id) {
    const list = this.defs(kind);
    if (id) return list.find(d => d.id === id) || null;
    const recent = this.recent[kind];
    let pool = list.filter(d => d.weight > 0 && !recent.includes(d.id));
    if (!pool.length) pool = list.filter(d => d.weight > 0);
    if (!pool.length) return null;
    let r = this.g.rng() * pool.reduce((a, d) => a + d.weight, 0);
    for (const d of pool) { r -= d.weight; if (r < 0) return d; }
    return pool[pool.length - 1];
  }
  remember(kind, id) { const r = this.recent[kind]; r.push(id); while (r.length > Math.min(3, Math.max(0, this.defs(kind).length - 1))) r.shift(); }

  // ---------- Wirkung auf Konto / Rauswurf ----------
  // Rauswurf-Anstieg durch Events/Challenges laesst den Lauf nie enden (hoechstens 99 %): nur Entscheidungen koennen Game Over ausloesen
  applyEffect(eff, label) {
    const g = this.g, e = eff || {};
    let k = 0;
    if (Array.isArray(e.konto)) k += e.konto[0] + this.g.rng() * (e.konto[1] - e.konto[0]);
    else if (typeof e.konto === 'number') k += e.konto;
    if (e.kontoPct) { const v = clamp(Math.abs(g.konto * e.kontoPct / 100), e.min || 0, e.max == null ? 1e9 : e.max); k += e.kontoPct < 0 ? -v : v; }
    k = Math.round(k);
    let dk = 0;
    if (k > 0) { dk = k; g.addMoney(k, label, null); }
    else if (k < 0) { dk = -Math.min(-k, Math.floor(g.konto)); if (dk < 0) { g.konto += dk; g.feed.push({ label, amount: dk, at: g.clock() }); if (g.feed.length > 20) g.feed.shift(); } }
    let dr = 0;
    if (e.rauswurf) { const before = g.rauswurf; g.rauswurf = clamp(before + e.rauswurf, 0, Math.max(before, 99)); dr = Math.round(g.rauswurf - before); }
    g.emitState();
    return { konto: dk, rauswurf: dr };
  }

  // ---------- Zufalls-Events ----------
  startEvent(id, opts = {}, now = this.now()) {
    if (this.calm() && opts.manual) return { ok: false, error: 'Ruhiger Modus ist an' };
    if (this.ev) return { ok: false, error: 'Es läuft schon ein Event' };
    if (!this.defs('event').length) return { ok: false, error: 'Keine Events in events.json' };
    const def = this.pickDef('event', id);
    if (!def) return { ok: false, error: 'Unbekanntes Event' };
    this.remember('event', def.id);
    const delta = this.applyEffect(def.effect, def.title);
    this.ev = { seq: ++this.seq, def, startedAt: now, endsAt: now + def.durSec * 1000, delta, manual: !!opts.manual };
    this.holdFrom = null;
    const s = def.say;
    this.g.say('ev_' + def.id, { priority: 5, mood: s.mood, who: s.who, fixedKeep: true, fallback: [s.category, s.fallback, 'outcome_good'].filter(Boolean) });
    this.g.emitState();
    return { ok: true, id: def.id };
  }

  // ---------- Challenges ----------
  startChallenge(id, opts = {}, now = this.now()) {
    if (this.calm() && opts.manual) return { ok: false, error: 'Ruhiger Modus ist an' };
    if (this.ch || this.mini) return { ok: false, error: 'Es läuft schon eine Challenge oder ein Mini-Spiel' };
    if (!this.defs('challenge').length) return { ok: false, error: 'Keine Challenges in challenges.json' };
    const def = this.pickDef('challenge', id);
    if (!def) return { ok: false, error: 'Unbekannte Challenge' };
    this.remember('challenge', def.id);
    this.msgAt.clear();
    this.ch = { seq: ++this.seq, def, state: 'run', startedAt: now, endsAt: now + def.durSec * 1000, progress: 0, users: new Set(), ok: null, delta: null, holdUntil: 0 };
    this.g.say('challenge_start', { priority: 4, mood: 'joy', fallback: [] });
    this.g.emitState();
    return { ok: true, id: def.id };
  }
  stopChallenge() { if (!this.ch) return false; this.ch = null; this.g.emitState(); return true; }
  chProgress(n) {
    const c = this.ch;
    if (!c || c.state !== 'run') return;
    c.progress = Math.min(c.def.target, c.progress + n);
    if (c.progress >= c.def.target) this.finishChallenge(true, this.now()); else this.g.emitState();
  }
  finishChallenge(ok, now) {
    const c = this.ch, g = this.g;
    if (!c || c.state !== 'run') return;
    c.state = 'done'; c.ok = ok; c.holdUntil = now + 7000;
    c.delta = this.applyEffect(ok ? c.def.reward : c.def.penalty, ok ? 'Challenge geschafft' : 'Challenge verpasst');
    this.lastEndAt = now;
    if (ok) { g.say('challenge_ok', { priority: 5, mood: 'joy', fixedKeep: true, fallback: 'outcome_good' }); if (g.rng() < 0.3) g.say('mama_win', { priority: 4, mood: 'idle', who: 'mama' }); }
    else g.say('challenge_fail', { priority: 5, mood: 'worry', fixedKeep: true, fallback: 'outcome_bad' });
    g.emitState();
  }
  onLike(n) { if (this.ch && this.ch.def.type === 'likes') this.chProgress(Math.max(0, n | 0)); this.rushProgress(Math.max(0, n | 0)); }

  // ---------- Like-Rush (v1.14): zeitlich begrenzte Runde, nur Likes zaehlen, jeder Like zaehlt doppelt Spiel-€ ----------
  rushCfg() { const c = this.cfg.likeRush || DEFAULTS.likeRush, d = DEFAULTS.likeRush; return { durSec: clamp(Number(c.durSec) || d.durSec, 15, 600), target: Math.round(clamp(Number(c.target) || d.target, 10, 100000)), mult: clamp(Number(c.mult) || d.mult, 1, 10), rewardEuro: clamp(Number(c.rewardEuro) || 0, 0, 1e6), rewardRw: Math.min(0, Math.round(Number(c.rewardRw) || 0)) }; }
  rushMult() { return this.rush && this.rush.state === 'run' ? this.rush.mult : 1; }
  startRush(opts = {}, now = this.now()) {
    if (this.calm() && opts.manual) return { ok: false, error: 'Ruhiger Modus ist an' };
    if (this.rush) return { ok: false, error: 'Der Like-Rush läuft schon' };
    if (this.g.phase === 'gameover') return { ok: false, error: 'Gerade Game Over' };
    const c = this.rushCfg();
    this.rush = { seq: ++this.seq, state: 'run', startedAt: now, endsAt: now + c.durSec * 1000, durSec: c.durSec, target: c.target, mult: c.mult, reward: { euro: c.rewardEuro, rw: c.rewardRw }, progress: 0, ok: null, delta: null, holdUntil: 0, manual: !!opts.manual };
    this.g.say('challenge_start', { priority: 4, mood: 'joy', fallback: [] });
    this.g.emitState();
    return { ok: true };
  }
  stopRush() { if (!this.rush) return false; this.rush = null; this.g.emitState(); return true; }
  rushProgress(n) {
    const r = this.rush;
    if (!r || r.state !== 'run' || !(n > 0)) return;
    r.progress = Math.min(r.target, r.progress + n);
    if (r.progress >= r.target) this.finishRush(true, this.now()); else this.g.emitState();
  }
  finishRush(ok, now) {
    const r = this.rush, g = this.g;
    if (!r || r.state !== 'run') return;
    r.state = 'done'; r.ok = ok; r.holdUntil = now + 7000; this.lastEndAt = now;
    if (ok) {
      r.delta = this.applyEffect({ konto: r.reward.euro, rauswurf: r.reward.rw }, 'Like-Rush geschafft');   // Rauswurf wird nur gesenkt, nie ueber 99 % erhoeht
      g.say('challenge_ok', { priority: 5, mood: 'joy', fixedKeep: true, fallback: 'outcome_good' });
    } else g.say('challenge_fail', { priority: 4, mood: 'worry', fallback: 'outcome_bad' });
    g.emitState();
  }
  onFollow() { if (this.ch && this.ch.def.type === 'follows') this.chProgress(1); }
  onShare() { if (this.ch && this.ch.def.type === 'shares') this.chProgress(1); }

  // ---------- Mini-Spiele ----------
  startMini(id, opts = {}, now = this.now()) {
    if (this.calm() && opts.manual) return { ok: false, error: 'Ruhiger Modus ist an' };
    if (this.mini || this.ch) return { ok: false, error: 'Es läuft schon eine Challenge oder ein Mini-Spiel' };
    if (this.voting() && !opts.manual) return { ok: false, error: 'Während einer Abstimmung' };
    if (!this.defs('mini').length) return { ok: false, error: 'Keine Mini-Spiele in minigames.json' };
    const def = this.pickDef('mini', id);
    if (!def) return { ok: false, error: 'Unbekanntes Mini-Spiel' };
    this.remember('mini', def.id);
    const m = { seq: ++this.seq, def, state: 'open', startedAt: now, endsAt: now + def.durSec * 1000, paused: this.paused(), answers: new Map(), holdUntil: 0, result: null, word: null, secret: null, item: null };
    if (def.type === 'number') m.secret = def.min + Math.floor(this.g.rng() * (def.max - def.min + 1));
    if (def.type === 'word') m.word = def.words[Math.floor(this.g.rng() * def.words.length)];
    if (def.type === 'riddle' || def.type === 'poll') {          // Frage ziehen, dieselbe nicht gleich nochmal
      const used = this.usedItems[def.id] || [];
      const left = def.items.filter(x => !used.includes(x.q));
      const pool = left.length ? left : def.items;
      m.item = pool[Math.floor(this.g.rng() * pool.length)];
      this.usedItems[def.id] = left.length ? used.concat(m.item.q) : [m.item.q];
      if (def.type === 'riddle') m.word = m.item.a;
    }
    this.mini = m;
    this.g.say(({ riddle: 'quiz_start', poll: 'poll_start', guess: 'guess_start' })[def.type] || 'mini_start', { priority: 4, mood: 'think', fallback: [] });
    this.g.emitState();
    return { ok: true, id: def.id };
  }
  stopMini() { if (!this.mini) return false; this.mini = null; this.g.emitState(); return true; }

  // Chat-Nachricht: zaehlt fuer die Challenge, kann ein Mini-Spiel-Tipp sein. Gibt true zurueck, wenn die Nachricht ein Tipp war
  // (dann ist sie keine A/B-Stimme: "1" und "2" beim Zahlenraten).
  onChat(user, text) {
    const now = this.now(), c = this.ch;
    if (c && c.state === 'run' && (c.def.type === 'chat' || c.def.type === 'chatters')) {
      const last = this.msgAt.get(user.id) || 0;
      if (now - last >= 2000) {                               // je Person hoechstens eine Nachricht je 2 s (gegen Spam)
        this.msgAt.set(user.id, now); if (this.msgAt.size > 5000) this.msgAt.clear();
        if (c.def.type === 'chat') this.chProgress(1); else if (!c.users.has(user.id)) { c.users.add(user.id); this.chProgress(1); }
      }
    }
    const m = this.mini;
    if (!m || m.state !== 'open' || this.paused()) return false;
    return this.miniAnswer(m, user, String(text == null ? '' : text), now);
  }

  miniAnswer(m, user, text, now) {
    const t = text.normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const type = m.def.type;
    let val = null;
    if (type === 'coin') { if (t === 'KOPF' || t === 'ZAHL') val = t; }
    else if (type === 'number') { if (/^\d{1,2}$/.test(t)) { const n = Number(t); if (n >= m.def.min && n <= m.def.max) val = n; } }
    else if (type === 'word' || type === 'riddle') { if (t.replace(/ /g, '') === m.word) val = m.word; }
    else if (type === 'poll') { if (t === 'JA' || t === 'NEIN') val = t; }
    else if (type === 'guess') { const d = t.replace(/ /g, ''); if (/^\d{1,9}$/.test(d)) val = Number(d); else if (/^\d{1,3}(\.\d{3})+$/.test(text.trim())) val = Number(text.trim().replace(/\./g, '')); }
    if (val === null) return false;
    if (type === 'word' || type === 'riddle') { this.finishMini(now, { id: user.id, name: user.name }); return true; }
    if (!m.answers.has(user.id)) { m.answers.set(user.id, { id: user.id, name: user.name, val, at: now }); this.g.emitState(); }
    return true;
  }

  finishMini(now, early) {
    const m = this.mini, g = this.g;
    if (!m || m.state !== 'open') return;
    const list = [...m.answers.values()].sort((a, b) => a.at - b.at);
    let winner = null, info = '', others = 0, poll = null;
    if (m.def.type === 'coin') {
      const side = g.rng() < 0.5 ? 'KOPF' : 'ZAHL';
      info = 'Es fiel ' + side;
      const right = list.filter(a => a.val === side);
      winner = right[0] || null; others = Math.max(0, right.length - 1);
    } else if (m.def.type === 'number') {
      info = 'Gesucht war die ' + m.secret;
      let best = Infinity;
      for (const a of list) best = Math.min(best, Math.abs(a.val - m.secret));
      const near = list.filter(a => Math.abs(a.val - m.secret) === best);
      winner = near[0] || null; others = Math.max(0, near.length - 1);
      if (winner && best > 0) info += ' · am nächsten dran';
    } else if (m.def.type === 'poll') {
      const ja = list.filter(a => a.val === 'JA').length, nein = list.length - ja;
      info = ja === nein ? `Unentschieden ${ja} : ${nein}` : `Mehrheit sagt ${ja > nein ? 'JA' : 'NEIN'} (${Math.max(ja, nein)} : ${Math.min(ja, nein)})`;
      poll = ja === nein ? 'tie' : ja > nein ? 'yes' : 'no';
    } else if (m.def.type === 'guess') {
      const target = Math.round(g.konto);
      info = 'Kontostand war ' + target.toLocaleString('de-DE');
      let best = Infinity;
      for (const a of list) best = Math.min(best, Math.abs(a.val - target));
      const near = list.filter(a => Math.abs(a.val - target) === best);
      winner = near[0] || null; others = Math.max(0, near.length - 1);
      if (winner && best > 0) info += ' · am nächsten dran';
    } else {
      info = 'Das Wort war ' + m.word;
      winner = early || null;
    }
    m.state = 'result'; m.holdUntil = now + 9000; this.lastEndAt = now;
    m.result = { winner: winner ? { id: winner.id, name: cleanName(winner.name) || 'Zuschauer' } : null, info, others, players: m.answers.size + (early ? 1 : 0), delta: null, poll: poll || null };
    for (const a of list) g.addPoints({ id: a.id, name: a.name }, 1, 'mini');        // Mitmachen zählt für die Fan-Wand
    if (poll) {
      // Umfrage: kein Sieger. Kleine Spielgeld-Belohnung, wenn mindestens 3 mitgemacht haben.
      if (m.answers.size >= 3) m.result.delta = this.applyEffect(m.def.reward, 'Umfrage: ' + info.slice(0, 18));
      g.say(poll === 'tie' ? 'poll_result_tie' : poll === 'yes' ? 'poll_result_yes' : 'poll_result_no', { priority: 4, mood: 'think', fallback: [] });
    } else if (winner) {
      const nm = m.result.winner.name;
      m.result.delta = this.applyEffect(m.def.reward, 'Mini-Spiel: ' + nm);
      const w = this.wins.get(winner.id) || { name: nm, wins: 0, at: 0 };
      w.name = nm; w.wins += 1; w.at = now; this.wins.set(winner.id, w);
      g.addPoints({ id: winner.id, name: nm }, 5, 'win');
      m.result.rank = g.rankOf(winner.id);
      g.say(({ riddle: 'quiz_win', guess: 'guess_win' })[m.def.type] || 'mini_win', { priority: 5, mood: 'joy', fixedKeep: true, fallback: 'outcome_good' });
    } else if (m.result.players === 0) g.say('quiet', { priority: 3, mood: 'worry' });
    else g.say('mini_nowin', { priority: 4, mood: 'worry', fallback: 'outcome_bad' });
    g.emitState();
  }

  honor() {
    let best = null;
    for (const w of this.wins.values()) if (!best || w.wins > best.wins || (w.wins === best.wins && w.at > best.at)) best = w;
    return best ? { name: best.name, wins: best.wins } : null;
  }

  // Solange ein grosser Einblendungs-Moment laeuft (Event, Sieger), startet die naechste Abstimmung erst danach (hoechstens 20 s Aufschub)
  holdsStage(now = this.now()) {
    const busy = !!this.ev || !!(this.mini && this.mini.state === 'result');
    if (!busy) { this.holdFrom = null; return false; }
    if (this.holdFrom == null) this.holdFrom = now;
    return now - this.holdFrom < 20000;
  }

  reset() { this.ev = null; this.ch = null; this.mini = null; this.rush = null; this.holdFrom = null; }

  // ---------- Geschenk-Stufen ----------
  // Nur eine Reaktion auf ein Geschenk (Danke-Animation), nie eine Aufforderung. Stufen nach Diamanten: klein / mittel / groß / riesig.
  // Im Bild stehen weder der Geschenk-Name noch ein Wert oder Betrag (nur Danke und der Name der Person).
  giftFx(user, giftName, diamonds, repeat, euro) {
    const c = this.cfg.giftFx || DEFAULTS.giftFx;
    if (this.calm() || c.enabled === false) return null;
    const tiers = (Array.isArray(c.tiers) && c.tiers.length === 4 ? c.tiers : DEFAULTS.giftFx.tiers).map(Number);
    let tier = 0;
    for (let i = 0; i < 4; i++) if (diamonds >= tiers[i]) tier = i;
    return { tier, tierName: GIFT_TIERS[tier], name: cleanName(user && user.name) || 'Zuschauer', scale: clamp(Number(c.scale) || 1, 0.25, 3) };
  }

  // ---------- Zustand fuers Overlay ----------
  snapshot() {
    const e = this.ev, c = this.ch, m = this.mini, now = this.now();
    let mini = null;
    if (m) {
      const counts = m.def.type === 'coin' ? { KOPF: 0, ZAHL: 0 } : m.def.type === 'poll' ? { JA: 0, NEIN: 0 } : null;
      if (counts) for (const a of m.answers.values()) counts[a.val]++;
      // Frage (Wort-Quiz, Umfrage): Lösungswort wird nie mitgeschickt, nur die Anzahl Buchstaben
      const q = m.item ? m.item.q : null;
      mini = { seq: m.seq, id: m.def.id, type: m.def.type, title: m.def.title, prompt: m.def.prompt, q, letters: m.def.type === 'riddle' ? m.word.length : null, icon: m.def.icon, state: m.state, paused: !!m.paused, endsAt: m.endsAt, left: Math.max(0, m.endsAt - now), durSec: m.def.durSec,
        players: m.answers.size, counts, min: m.def.min || null, max: m.def.max || null, word: m.def.type === 'word' ? m.word : null, result: m.state === 'result' ? m.result : null };
    }
    return {
      zevent: e ? { seq: e.seq, id: e.def.id, title: e.def.title, text: e.def.text, icon: e.def.icon, image: e.def.image, tone: e.def.tone, anim: e.def.anim, sound: e.def.sound, durSec: e.def.durSec, endsAt: e.endsAt, delta: e.delta, manual: e.manual } : null,
      challenge: c ? { seq: c.seq, id: c.def.id, title: c.def.title, hint: c.def.hint, icon: c.def.icon, type: c.def.type, unit: c.def.unit, target: c.def.target, progress: c.progress, state: c.state, ok: c.ok, endsAt: c.endsAt, durSec: c.def.durSec, delta: c.delta } : null,
      rush: this.rush ? { seq: this.rush.seq, state: this.rush.state, ok: this.rush.ok, target: this.rush.target, progress: this.rush.progress, endsAt: this.rush.endsAt, durSec: this.rush.durSec, mult: this.rush.mult, reward: this.rush.reward, delta: this.rush.delta } : null,
      mini, honor: this.honor(),
      fxCfg: { calm: this.calm(), thanksOn: (this.cfg.giftFx || {}).enabled !== false, thanksScale: clamp(Number((this.cfg.giftFx || {}).scale) || 1, 0.25, 3), eventsOn: this.section('event').enabled !== false, challengesOn: this.section('challenge').enabled !== false, miniOn: this.section('mini').enabled !== false }
    };
  }

  // Listen fuers Steuer-Panel
  lists() {
    const l = k => this.defs(k).map(d => ({ id: d.id, title: d.title, icon: d.icon }));
    return { events: l('event'), challenges: l('challenge'), minis: l('mini') };
  }
}

module.exports = { Director, loadDefs, applyDefaults, DEFAULTS, GIFT_RE, ANIMS, SOUNDS, MINI_TYPES, CHALLENGE_TYPES, GIFT_TIERS, checkEvent, checkChallenge, checkMini, cleanEffect };
