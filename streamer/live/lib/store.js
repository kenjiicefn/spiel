"use strict";
// Einstellungen und Ziele laden/speichern (config/config.json, config/goals.json, data/settings.json) mit Pruefung aller Eingaben.
// Ungueltige Werte in den Dateien werden beim Laden ignoriert; gefaehrliche Schluessel (__proto__ ...) werden geblockt.
const fs = require("fs");
const path = require("path");

const ICON_KEYS = ["kaffee", "pizza", "energy", "stativ", "kopfhoerer", "ringlicht", "webcam", "tastatur", "monitor", "schreibtisch", "mikro", "stuhl", "kamera", "pc", "studio", "auto", "wohnung", "sportwagen", "villa", "multi", "led", "maus", "pflanze", "sofa", "drohne", "stern", "geschenk", "herz"];
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);

// Was das Steuer-Panel aendern darf: Schluessel -> Pruefung und Ort in der Konfiguration
const SETTINGS = {
  follow: { min: 0, max: 100000, path: ["values", "follow"] },
  share: { min: 0, max: 100000, path: ["values", "share"] },
  rose: { min: 0, max: 1000000, path: ["values", "rose"] },
  perDiamond: { min: 0, max: 100000, path: ["values", "perDiamond"] },
  likeEuro: { min: 0, max: 100000, path: ["likeEuro"] },
  likePer: { min: 1, max: 10000, int: true, path: ["likePer"] },
  likeEventEvery: { min: 10, max: 1000000, int: true, path: ["likes", "step"] },
  likeEventBonus: { min: 0, max: 1000000, path: ["likes", "bonusMin"], also: [["likes", "bonusMax"]] },
  voteSec: { min: 10, max: 300, int: true, path: ["timing", "voteSec"] },
  idleMode: { enum: ["aus", "leise", "normal", "viel"], path: ["idleMode"] },
  helpPanel: { bool: true, path: ["helpPanel"] }, safeMode: { bool: true, path: ["safeMode"] }, wheelGifts: { bool: true, path: ["wheelGifts"] }, strictMode: { bool: true, path: ["strictMode"] }, voice: { bool: true, path: ["voice"] }, giftsGiveMoney: { bool: true, path: ["giftsGiveMoney"] }, rushAuto: { bool: true, path: ["mini", "rush", "auto"] }, guessOn: { bool: true, path: ["mini", "guess", "enabled"] }, heartsOn: { bool: true, path: ["mini", "hearts", "enabled"] }, ctaMode: { enum: ["auto", "manual"], path: ["ctaMode"] },
  rushOn: { bool: true, path: ["mini", "rush", "enabled"] }, alarmOn: { bool: true, path: ["mini", "alarm", "enabled"] }, wheelOn: { bool: true, path: ["mini", "wheel", "enabled"] }
};

function checkSetting(key, v) {
  const d = typeof key === "string" && !BAD_KEYS.has(key) && Object.prototype.hasOwnProperty.call(SETTINGS, key) ? SETTINGS[key] : null;
  if (!d) return { ok: false, error: "Unbekannte Einstellung" };
  if (d.enum) return d.enum.includes(v) ? { ok: true, value: v } : { ok: false, error: "Ungültiger Wert" };
  if (d.bool) return typeof v === "boolean" ? { ok: true, value: v } : { ok: false, error: "Ja/Nein erwartet" };
  const n = Number(v);
  if (typeof v === "object" || v === "" || v === null || typeof v === "boolean" || !Number.isFinite(n) || n < d.min || n > d.max) return { ok: false, error: `Zahl zwischen ${d.min} und ${d.max} erwartet` };
  return { ok: true, value: d.int ? Math.round(n) : Math.round(n * 100) / 100 };
}
const getAt = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
const setAt = (o, p, v) => { let a = o; for (let i = 0; i < p.length - 1; i++) a = a[p[i]]; a[p[p.length - 1]] = v; };
const getSetting = (cfg, key) => getAt(cfg, SETTINGS[key].path);
function putSetting(cfg, key, value) { const d = SETTINGS[key]; setAt(cfg, d.path, value); for (const p of d.also || []) setAt(cfg, p, value); }
function settingsOf(cfg) { const o = {}; for (const k of Object.keys(SETTINGS)) o[k] = getSetting(cfg, k); return o; }

// Anzeigename: Zierschrift normalisieren, Steuer-/HTML-Zeichen raus, hoechstens max Zeichen mit "…", nie leer
function cleanName(s, max = 28, fallback = "") {
  let t = String(s == null ? "" : s).normalize("NFKC").replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁤﻿<>&"'`\\]/g, "").replace(/\s+/g, " ").trim();
  const chars = [...t];
  if (chars.length > max) t = chars.slice(0, max - 1).join("") + "…";
  return t || fallback;
}

// Ziel pruefen/saeubern. partial = Teilaenderung (nur gesetzte Felder pruefen)
function checkGoal(g, partial) {
  const out = {};
  if (!g || typeof g !== "object") return { ok: false, error: "Kein Ziel" };
  if (!partial || g.name !== undefined) { const n = cleanName(g.name, 28); if (!n) return { ok: false, error: "Name fehlt" }; out.name = n; }
  if (!partial || g.cost !== undefined) { const c = Number(g.cost); if (typeof g.cost === "object" || g.cost === "" || !Number.isFinite(c) || c < 1 || c > 100000000) return { ok: false, error: "Preis: Zahl von 1 bis 100.000.000" }; out.cost = Math.round(c); }
  if (!partial || g.icon !== undefined) { if (!ICON_KEYS.includes(g.icon)) return { ok: false, error: "Unbekanntes Symbol" }; out.icon = g.icon; }
  if (!partial || g.rauswurfDelta !== undefined) { const r = g.rauswurfDelta === undefined || g.rauswurfDelta === "" ? 0 : Number(g.rauswurfDelta); if (typeof g.rauswurfDelta === "object" || !Number.isFinite(r) || r < -100 || r > 100) return { ok: false, error: "Risiko-Wirkung: -100 bis 100" }; out.rauswurfDelta = Math.round(r); }
  return { ok: true, goal: out };
}

function readJson(p, fallback) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return fallback; } }
function writeJson(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(data, null, 1)); fs.renameSync(tmp, p);
}
// Ziele aus der Datei: ungueltige Eintraege ignorieren, IDs eindeutig machen
function sanitizeGoals(raw) {
  const out = [], ids = new Set();
  for (const g of Array.isArray(raw) ? raw : []) {
    if (!g || typeof g !== "object") continue;
    const r = checkGoal(g, false); if (!r.ok) continue;
    let id = typeof g.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(g.id) && !BAD_KEYS.has(g.id) ? g.id : "g" + out.length;
    while (ids.has(id)) id += "x"; ids.add(id);
    out.push(Object.assign({ id }, r.goal, g.final === true ? { final: true } : {}));
  }
  return out;
}
function loadGoals(dir) { const j = readJson(path.join(dir, "config", "goals.json"), null); return sanitizeGoals(j && j.goals ? j.goals : j); }
function loadSettings(cfg, dir) {
  const saved = readJson(path.join(dir, "data", "settings.json"), {});
  if (saved && typeof saved === "object") for (const k of Object.keys(saved)) { const r = checkSetting(k, saved[k]); if (r.ok) putSetting(cfg, k, r.value); }
}
const saveSettings = (cfg, dir) => writeJson(path.join(dir, "data", "settings.json"), settingsOf(cfg));
const saveGoals = (goals, dir) => writeJson(path.join(dir, "config", "goals.json"), { goals });

module.exports = { ICON_KEYS, SETTINGS, checkSetting, getSetting, putSetting, settingsOf, checkGoal, cleanName, sanitizeGoals, loadGoals, loadSettings, saveSettings, saveGoals, readJson, writeJson };
