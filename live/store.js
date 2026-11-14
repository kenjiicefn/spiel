'use strict';
// Laden/Speichern von Einstellungen und Zielen (config.json + goals.json + data/settings.json) mit Pruefung aller Eingaben.
const fs = require('fs');
const path = require('path');
const rules = require('./rules');

const ICON_KEYS = ['kaffee', 'pizza', 'stativ', 'ringlicht', 'kopfhoerer', 'webcam', 'miete', 'tastatur', 'monitor', 'schreibtisch', 'mikro', 'stuhl', 'kamera', 'pc', 'studio', 'auto', 'wohnung', 'sportwagen', 'villa', 'multi', 'stern', 'herz',
  // v1.13: neue Wunschobjekte
  'schlafsack', 'bewerbungsfoto', 'rucksack', 'monatskarte', 'kaffeemaschine', 'skateboard', 'mikrowelle', 'winterjacke', 'gitarre', 'fahrrad', 'handy', 'matratze', 'laptop', 'waschmaschine', 'wohnungsdepot', 'fuehrerschein', 'kueche'];

// Einstellungen, die das Steuer-Panel aendern darf: Schluessel -> Pruefung
const SETTINGS = {
  followEuro: { min: 0, max: 100000 }, shareEuro: { min: 0, max: 100000 },
  likeEuro: { min: 0, max: 100000 }, likePer: { min: 1, max: 10000, int: true },
  likeEventEvery: { min: 10, max: 1000000, int: true }, likeEventBonus: { min: 0, max: 1000000 },
  voteSec: { min: 10, max: 300, int: true, path: ['decision', 'voteSec'] },
  idleMode: { enum: ['aus', 'leise', 'normal', 'viel'] }, helpPanel: { bool: true },
  // v1.12: Events, Challenges, Mini-Spiele, Geschenk-Effekte, ruhiger Modus
  eventsOn: { bool: true, path: ['zufallsEvents', 'enabled'] }, eventMinMin: { min: 1, max: 120, int: true, path: ['zufallsEvents', 'minMin'] }, eventMaxMin: { min: 1, max: 120, int: true, path: ['zufallsEvents', 'maxMin'] },
  challengesOn: { bool: true, path: ['challenges', 'enabled'] }, miniOn: { bool: true, path: ['miniSpiele', 'enabled'] },
  dankFxOn: { bool: true, path: ['giftFx', 'enabled'] }, dankFxScale: { min: 0.25, max: 3, path: ['giftFx', 'scale'] }, calm: { bool: true },
  // v1.13: Sicherer Modus (Standard an), Dank-Optionen, Tagesziel, Stammgäste
  safeMode: { bool: true }, dankGeld: { bool: true, path: ['giftsGiveMoney'] }, dankMeldungen: { bool: true, path: ['giftMessages'] },
  dankBonus: { min: 0, max: 1000, path: ['giftBonusEuro'] }, dankRate: { min: 0, max: 100000, path: ['dankProEinheit'] },
  // v1.14: Like-Rush, Töne
  rushOn: { bool: true, path: ['likeRush', 'enabled'] }, rushTarget: { min: 10, max: 100000, int: true, path: ['likeRush', 'target'] }, rushDur: { min: 15, max: 600, int: true, path: ['likeRush', 'durSec'] },
  soundOn: { bool: true, path: ['sounds', 'enabled'] }, volFollow: { min: 0, max: 1, path: ['sounds', 'follow'] }, volLike: { min: 0, max: 1, path: ['sounds', 'like'] }, volShare: { min: 0, max: 1, path: ['sounds', 'share'] },
  volMilestone: { min: 0, max: 1, path: ['sounds', 'milestone'] }, volEvent: { min: 0, max: 1, path: ['sounds', 'event'] }, volBuy: { min: 0, max: 1, path: ['sounds', 'buy'] },
  dailyOn: { bool: true, path: ['dailyGoal', 'enabled'] }, dailyChat: { min: 5, max: 10000, int: true, path: ['dailyGoal', 'chat'] }, audienceOn: { bool: true, path: ['audience', 'enabled'] }
};

function checkSetting(key, v) {
  const d = Object.prototype.hasOwnProperty.call(SETTINGS, key) ? SETTINGS[key] : null;
  if (!d) return { ok: false, error: 'Unbekannte Einstellung' };
  if (d.enum) return d.enum.includes(v) ? { ok: true, value: v } : { ok: false, error: 'Ungültiger Wert' };
  if (d.bool) return typeof v === 'boolean' ? { ok: true, value: v } : { ok: false, error: 'Ja/Nein erwartet' };
  const n = Number(v);
  if (typeof v === 'object' || v === '' || v === null || !Number.isFinite(n) || n < d.min || n > d.max) return { ok: false, error: `Zahl zwischen ${d.min} und ${d.max} erwartet` };
  return { ok: true, value: d.int ? Math.round(n) : Math.round(n * 100) / 100 };
}
function getSetting(cfg, key) { const d = SETTINGS[key]; if (!d || !d.path) return cfg[key]; return d.path.reduce((o, k) => (o == null ? undefined : o[k]), cfg); }
function putSetting(cfg, key, value) { const d = SETTINGS[key]; if (!d.path) { cfg[key] = value; return; } let o = cfg; for (const k of d.path.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; } o[d.path[d.path.length - 1]] = value; }
function settingsOf(cfg) { const o = {}; for (const k of Object.keys(SETTINGS)) o[k] = getSetting(cfg, k); return o; }

function cleanName(s) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001F\u007F-\u009F<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28);
}
// Ziel pruefen/saeubern. partial = Teilaenderung (nur gesetzte Felder pruefen)
function checkGoal(g, partial, safe) {
  const out = {};
  if (!g || typeof g !== 'object') return { ok: false, error: 'Kein Ziel' };
  if (!partial || g.name !== undefined) { const n = cleanName(g.name); if (!n) return { ok: false, error: 'Name fehlt' }; if (safe && (rules.find(n) || rules.findGamble(n))) return { ok: false, error: 'Sicherer Modus: Dieses Wort ist nicht erlaubt' }; out.name = n; }
  if (!partial || g.cost !== undefined) { const c = Number(g.cost); if (typeof g.cost === 'object' || !Number.isFinite(c) || c < 1 || c > 100000000) return { ok: false, error: 'Preis: Zahl von 1 bis 100.000.000' }; out.cost = Math.round(c); }
  if (!partial || g.icon !== undefined) { if (!ICON_KEYS.includes(g.icon)) return { ok: false, error: 'Unbekanntes Symbol' }; out.icon = g.icon; }
  if (!partial || g.rauswurfDelta !== undefined) { const r = g.rauswurfDelta === undefined || g.rauswurfDelta === '' ? 0 : Number(g.rauswurfDelta); if (typeof g.rauswurfDelta === 'object' || !Number.isFinite(r) || r < -100 || r > 100) return { ok: false, error: 'Rauswurf-Wirkung: -100 bis 100' }; out.rauswurfDelta = Math.round(r); }
  return { ok: true, goal: out };
}

function readJson(p, fallback) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return fallback; } }
function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data, null, 2)); fs.renameSync(tmp, p);
}

function loadConfig(dir = __dirname) {
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
  let goals = readJson(path.join(dir, 'goals.json'), null);
  if (goals && !Array.isArray(goals)) goals = goals.goals;
  if (!Array.isArray(goals) || !goals.length) goals = cfg.goals || [];
  cfg.goals = goals.map((g, i) => Object.assign({ id: 'g' + i, icon: 'stern', rauswurfDelta: 0 }, g));
  const ex = require('./events');
  ex.applyDefaults(cfg);
  const defs = ex.loadDefs(dir);
  cfg.texts = readJson(path.join(dir, 'texts.json'), {});
  cfg.eventDefs = defs.events; cfg.challengeDefs = defs.challenges; cfg.minigameDefs = defs.minigames;
  const saved = readJson(path.join(dir, 'data', 'settings.json'), {});
  for (const [k, v] of Object.entries(saved)) { const r = checkSetting(k, v); if (r.ok) putSetting(cfg, k, r.value); }
  return cfg;
}
function saveSettings(cfg, dir = __dirname) { writeJson(path.join(dir, 'data', 'settings.json'), settingsOf(cfg)); }
function saveGoals(goals, dir = __dirname) { writeJson(path.join(dir, 'goals.json'), goals); }

module.exports = { ICON_KEYS, SETTINGS, checkSetting, getSetting, putSetting, settingsOf, checkGoal, cleanName, loadConfig, saveSettings, saveGoals, readJson, writeJson };
