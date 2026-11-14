'use strict';
// Steuer-Panel (nur localhost): Endpunkte /api/panel/state und /api/panel/action. Alle Eingaben werden geprueft.
const express = require('express');
const store = require('./store');
const rules = require('./rules');

const LOCAL_ADDR = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const hostOnly = h => String(h || '').replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase();
const isLocalHost = h => ['localhost', '127.0.0.1', '::1'].includes(hostOnly(h));

// Nur Anfragen von diesem Rechner: echte Adresse lokal, Host-Kopf lokal (gegen DNS-Rebinding), Origin (falls vorhanden) lokal, kein Proxy-Kopf
function isLocalRequest(req) {
  const addr = (req.socket && req.socket.remoteAddress) || req.ip || '';
  if (!LOCAL_ADDR.has(addr)) return false;
  const h = req.headers || {};
  if (h['x-forwarded-for'] || h.forwarded) return false;
  if (!h.host || !isLocalHost(h.host)) return false;
  if (h.origin && h.origin !== 'null' && !isLocalHost(h.origin)) return false;
  if (h.origin === 'null') return false;
  return true;
}

const SAY_LABELS = {
  cta_follow: 'Bitte: Folgen', cta_like: 'Bitte: Liken', cta_share: 'Bitte: Teilen', cta_chat: 'Bitte: Chatten', cta_vote: 'Bitte: Abstimmen',
  idle: 'Dauerreden-Spruch', idle_story: 'Dauerreden: Geschichte', regal_hint: 'Hinweis aufs Regal', goal_next: 'Nächstes Ziel', quiet: 'Stille ansprechen', event_start: 'Bonus-Minute Start', event_end: 'Bonus-Minute Ende',
  hint_spielgeld: 'Hinweis: Spielgeld', hint_ki: 'Hinweis: KI-Stimme', bye: 'Abschied',
  greet_morning: 'Begrüßung Morgen', greet_day: 'Begrüßung Tag', greet_evening: 'Begrüßung Abend', greet_night: 'Begrüßung Nacht',
  mood_gut: 'Tagesform: gut', mood_muede: 'Tagesform: müde', mood_hungrig: 'Tagesform: hungrig', mood_nervoes: 'Tagesform: nervös', wish_start: 'Wunschliste Start'
};
const sayable = (bank, safe) => Object.keys(SAY_LABELS).filter(k => (bank[k] || []).some(x => !x.off) && !rules.BLOCKED_CATS.includes(k)).map(k => ({ key: k, label: SAY_LABELS[k] }));

const num = (v, lo, hi) => { const n = Number(v); return typeof v !== 'object' && v !== '' && v !== null && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const err = e => ({ ok: false, error: e });
const ok = () => ({ ok: true });

// Ein Panel-Befehl. ctx = { game, speech, cfg, persist: { goals(), settings() }, log }
function runAction(ctx, b) {
  const { game, speech, cfg } = ctx;
  if (!b || typeof b !== 'object' || typeof b.a !== 'string') return err('Ungültiger Befehl');
  const gid = () => (typeof b.id === 'string' && game.goalById(b.id) ? b.id : null);
  switch (b.a) {
    case 'goal.add': {
      if (game.goals.length >= 60) return err('Höchstens 60 Ziele');
      const r = store.checkGoal(b, false, cfg.safeMode !== false); if (!r.ok) return err(r.error);
      let id = 'g' + Date.now().toString(36); while (game.goalById(id)) id += 'x';
      const g = Object.assign({ id }, r.goal);
      const fin = game.goals.findIndex(x => game.isFinal(x));            // vor dem letzten Ziel (Multimillionär) einfügen
      game.goals.splice(fin < 0 ? game.goals.length : fin, 0, g);
      game.goalsChanged(); ctx.persist.goals(); return Object.assign(ok(), { id });
    }
    case 'goal.update': {
      const id = gid(); if (!id) return err('Ziel nicht gefunden');
      const r = store.checkGoal(b, true, cfg.safeMode !== false); if (!r.ok) return err(r.error);
      Object.assign(game.goalById(id), r.goal); game.goalsChanged(); ctx.persist.goals(); return ok();
    }
    case 'goal.delete': {
      const id = gid(); if (!id) return err('Ziel nicht gefunden');
      if (game.goals.length <= 2) return err('Mindestens zwei Ziele müssen bleiben');
      game.goals.splice(game.goals.findIndex(g => g.id === id), 1); game.goalsChanged(); ctx.persist.goals(); return ok();
    }
    case 'goal.move': {
      const id = gid(); if (!id) return err('Ziel nicht gefunden');
      const i = game.goals.findIndex(g => g.id === id), j = i + (b.dir === -1 ? -1 : 1);
      if (j < 0 || j >= game.goals.length) return err('Geht nicht weiter');
      [game.goals[i], game.goals[j]] = [game.goals[j], game.goals[i]]; game.goalsChanged(); ctx.persist.goals(); return ok();
    }
    case 'goal.target': { const id = gid(); if (!id || !game.setTarget(id)) return err('Dieses Ziel kann nicht Ziel sein'); return ok(); }
    case 'goal.buy': { if (!game.buyNow(b.id ? gid() : null)) return err('Nichts zu kaufen'); return ok(); }
    case 'goal.skip': { if (!game.skipGoal(b.id ? gid() : null)) return err('Nichts zu überspringen'); return ok(); }
    case 'goal.reset': game.resetGoals(); return ok();
    case 'konto.set': { const v = num(b.v, 0, 1e9); if (v === null) return err('Zahl von 0 bis 1.000.000.000'); game.setKonto(v); return ok(); }
    case 'konto.add': { const v = num(b.v, -1e9, 1e9); if (v === null) return err('Ungültige Zahl'); if (v >= 0) game.addMoney(v, 'Panel', null); else game.setKonto(game.konto + v); return ok(); }
    case 'rauswurf.set': { const v = num(b.v, 0, 100); if (v === null) return err('0 bis 100'); game.setRauswurf(Math.round(v)); return ok(); }
    case 'decision.start': return game.startDecisionNow() ? ok() : err('Läuft schon');
    case 'decision.skip': game.skipDecision(); return ok();
    case 'decision.hold': game.holdDecision(b.v === 1 || b.v === true); return ok();
    case 'rules.check': return Object.assign(ok(), { rules: ruleCheck(true) });
    case 'event.start': return game.startEvent() ? ok() : err('Läuft schon');
    case 'zevent.start': case 'challenge.start': case 'mini.start': {
      const id = typeof b.id === 'string' && b.id ? b.id : null;
      const r = b.a === 'zevent.start' ? game.dir.startEvent(id, { manual: true }) : b.a === 'challenge.start' ? game.dir.startChallenge(id, { manual: true }) : game.dir.startMini(id, { manual: true });
      return r.ok ? ok() : err(r.error);
    }
    case 'rush.start': { const r = game.dir.startRush({ manual: true }); return r.ok ? ok() : err(r.error); }
    case 'rush.stop': return game.dir.stopRush() ? ok() : err('Kein Like-Rush aktiv');
    case 'challenge.stop': return game.dir.stopChallenge() ? ok() : err('Keine Challenge aktiv');
    case 'mini.stop': return game.dir.stopMini() ? ok() : err('Kein Mini-Spiel aktiv');
    case 'say': {
      const k = typeof b.category === 'string' ? b.category : '';
      if (!sayable(speech.bank).some(x => x.key === k)) return err('Unbekannte Kategorie');
      speech.enqueue({ category: k, priority: 6, mood: 'joy', fixedKeep: true }); return ok();
    }
    case 'mood.set': { if (b.v !== 'auto' && !Object.keys(require('./speech').MOODS).includes(b.v)) return err('Unbekannte Stimmung'); speech.setMood(b.v); return ok(); }
    case 'setting.set': {
      const r = store.checkSetting(b.key, b.v); if (!r.ok) return err(r.error);
      store.putSetting(cfg, b.key, r.value); ctx.persist.settings(); game.emitState(); return ok();
    }
    case 'round.new': game.newRound(); return ok();
    case 'round.gameover': game.forceGameOver(); return ok();
    default: return err('Unbekannter Befehl');
  }
}

// Regel-Check (Lint) mit kurzem Zwischenspeicher, damit das Panel nicht jede Sekunde alle Dateien liest
let ruleCache = null;
function ruleCheck(force, dir) {
  if (!force && ruleCache && Date.now() - ruleCache.at < 20000) return ruleCache;
  try { ruleCache = rules.lint(dir); } catch (e) { ruleCache = { ok: false, checks: [{ id: 'fehler', label: 'Regel-Check konnte nicht laufen: ' + e.message, ok: false }], findings: [], stats: {}, at: Date.now() }; }
  return ruleCache;
}

function panelState(ctx) {
  const { game, speech, cfg } = ctx;
  return {
    state: game.snapshot(), settings: store.settingsOf(cfg), mood: speech.mood, moodLabel: speech.moodLabel(), moods: require('./speech').MOODS,
    goals: game.goals.map(g => ({ id: g.id, name: g.name, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta || 0, bought: game.bought.has(g.id), final: game.isFinal(g) })),
    icons: store.ICON_KEYS, say: sayable(speech.bank), rules: (() => { const r = ruleCheck(false); return { ok: r.ok, at: r.at, checks: r.checks, findings: r.findings.slice(0, 12), stats: r.stats, safeMode: cfg.safeMode !== false }; })(), lists: game.dir.lists(), idleMode: cfg.idleMode || 'normal'
  };
}

function createPanelRouter(ctx) {
  const r = express.Router();
  r.use((req, res, next) => { if (!isLocalRequest(req)) return res.status(403).json({ ok: false, error: 'Nur vom eigenen Rechner (localhost) erlaubt' }); next(); });
  r.get('/state', (req, res) => res.json(panelState(ctx)));
  r.post('/action', express.json({ limit: '8kb' }), (req, res) => {
    if (!/^application\/json/i.test(req.headers['content-type'] || '')) return res.status(415).json({ ok: false, error: 'JSON erwartet' });
    let out;
    try { out = runAction(ctx, req.body); } catch (e) { out = err('Fehler: ' + (e && e.message)); }
    if (ctx.log) ctx.log('Panel:', req.body && req.body.a, out.ok ? 'ok' : out.error);
    res.status(out.ok ? 200 : 400).json(out);
  });
  return r;
}

module.exports = { isLocalRequest, runAction, panelState, createPanelRouter, ruleCheck };
