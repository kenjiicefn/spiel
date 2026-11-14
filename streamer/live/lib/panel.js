"use strict";
// Steuer-Panel (nur vom eigenen Rechner): /api/panel/state und /api/panel/action. Alle Eingaben werden geprueft.
const express = require("express");
const store = require("./store");
const { MOODS } = require("./game");

const LOCAL_ADDR = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const hostOnly = h => String(h || "").replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/:\d+$/, "").replace(/^\[|\]$/g, "").toLowerCase();
const isLocalHost = h => ["localhost", "127.0.0.1", "::1"].includes(hostOnly(h));

// Nur Anfragen von diesem Rechner: echte Adresse lokal, Host-Kopf lokal (gegen DNS-Rebinding), Origin (falls vorhanden) lokal, kein Proxy-Kopf
function isLocalRequest(req) {
  const addr = (req.socket && req.socket.remoteAddress) || req.ip || "";
  if (!LOCAL_ADDR.has(addr)) return false;
  const h = req.headers || {};
  if (h["x-forwarded-for"] || h.forwarded || h["x-real-ip"]) return false;
  if (!h.host || !isLocalHost(h.host)) return false;
  if (h.origin !== undefined && (h.origin === "null" || !isLocalHost(h.origin))) return false;
  return true;
}
const localOnly = (req, res, next) => isLocalRequest(req) ? next() : res.status(403).json({ ok: false, error: "Nur vom eigenen Rechner (localhost) erlaubt" });

const SAY_LABELS = {
  cta_follow: "Aufforderung: Folgen", cta_like: "Aufforderung: Liken", cta_share: "Aufforderung: Teilen", cta_gift: "Aufforderung: Geschenk", cta_vote: "Aufforderung: Abstimmen",
  idle: "Dauerreden-Spruch", goal_next: "Nächstes Ziel", quiet: "Stille ansprechen", event_start: "Doppel-Minute Start", event_end: "Doppel-Minute Ende",
  greet_morning: "Begrüßung Morgen", greet_day: "Begrüßung Tag", greet_evening: "Begrüßung Abend", greet_night: "Begrüßung Nacht",
  mood_gut: "Tagesform: gut", mood_muede: "Tagesform: müde", mood_hungrig: "Tagesform: hungrig", mood_nervoes: "Tagesform: nervös", wish_start: "Wunschliste Start",
  live_30: "Live-Dauer 30 Min", live_60: "Live-Dauer 60 Min", live_120: "Live-Dauer 120 Min",
  rush_start: "Like-Rush Start", rush_win: "Like-Rush geschafft", rush_fail: "Like-Rush verpasst", alarm_start: "Kowalski-Alarm Start", alarm_win: "Kowalski abgelenkt", wheel_start: "Glücksrad dreht", wheel_win: "Glücksrad Gewinn", wheel_jackpot: "Glücksrad Jackpot", wheel_niete: "Glücksrad Niete", follow_streak: "Follow-Serie", gift_mention: "Geschenk-Hinweis (weich)"
};
const sayable = bank => Object.keys(SAY_LABELS).filter(k => bank.has("max", k)).map(key => ({ key, label: SAY_LABELS[key] }));

const num = (v, lo, hi) => { const n = Number(v); return typeof v !== "object" && typeof v !== "boolean" && v !== "" && v !== null && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const err = e => ({ ok: false, error: e });
const ok = () => ({ ok: true });

// Ein Panel-Befehl. ctx = { game, speaker, bank, cfg, persist: { goals(), settings() }, log }
function runAction(ctx, b) {
  const { game, cfg } = ctx;
  if (!b || typeof b !== "object" || Array.isArray(b) || typeof b.a !== "string") return err("Ungültiger Befehl");
  const gid = () => (typeof b.id === "string" && game.goalById(b.id) ? b.id : null);
  switch (b.a) {
    case "goal.add": {
      if (game.goals.length >= 60) return err("Höchstens 60 Ziele");
      const r = store.checkGoal(b, false); if (!r.ok) return err(r.error);
      let id = "g" + Date.now().toString(36); while (game.goalById(id)) id += "x";
      const fin = game.goals.findIndex(x => game.isFinal(x));              // vor dem Endziel einsortieren
      game.goals.splice(fin < 0 ? game.goals.length : fin, 0, Object.assign({ id }, r.goal));
      game.goalsChanged(); ctx.persist.goals(); return Object.assign(ok(), { id });
    }
    case "goal.update": {
      const id = gid(); if (!id) return err("Ziel nicht gefunden");
      const r = store.checkGoal(b, true); if (!r.ok) return err(r.error);
      Object.assign(game.goalById(id), r.goal); game.goalsChanged(); ctx.persist.goals(); return ok();
    }
    case "goal.delete": {
      const id = gid(); if (!id) return err("Ziel nicht gefunden");
      if (game.goals.length <= 2) return err("Mindestens zwei Ziele müssen bleiben");
      if (game.isFinal(game.goalById(id))) return err("Das Endziel kann nicht gelöscht werden");
      game.goals.splice(game.goals.findIndex(g => g.id === id), 1); game.goalsChanged(); ctx.persist.goals(); return ok();
    }
    case "goal.move": {
      const id = gid(); if (!id) return err("Ziel nicht gefunden");
      const i = game.goals.findIndex(g => g.id === id), j = i + (b.dir === -1 ? -1 : 1);
      if (j < 0 || j >= game.goals.length || game.isFinal(game.goals[j]) || game.isFinal(game.goals[i])) return err("Geht nicht weiter");
      [game.goals[i], game.goals[j]] = [game.goals[j], game.goals[i]]; game.goalsChanged(); ctx.persist.goals(); return ok();
    }
    case "goal.target": { const id = gid(); if (!id || !game.setTarget(id)) return err("Dieses Ziel kann nicht Ziel sein"); return ok(); }
    case "goal.buy": { if (!game.buyNow(b.id ? gid() : null)) return err("Nichts zu kaufen"); return ok(); }
    case "goal.skip": { if (!game.skipGoal(b.id ? gid() : null)) return err("Nichts zu überspringen"); return ok(); }
    case "goal.reset": game.resetGoals(); return ok();
    case "konto.set": { const v = num(b.v, 0, 1e9); if (v === null) return err("Zahl von 0 bis 1.000.000.000"); game.setKonto(v); return ok(); }
    case "konto.add": { const v = num(b.v, -1e9, 1e9); if (v === null) return err("Ungültige Zahl"); game.addMoney(v, "Panel"); return ok(); }
    case "risk.set": { const v = num(b.v, 0, 100); if (v === null) return err("0 bis 100"); game.addRisk(Math.round(v) - game.risk); return ok(); }
    case "decision.start": return game.startDecisionNow() ? ok() : err("Läuft schon");
    case "decision.skip": game.skipDecision(); return ok();
    case "event.start": return game.startEvent() ? ok() : err("Läuft schon");
    case "mini.rush": return game.startRush() ? ok() : err("Läuft schon oder geht gerade nicht");
    case "mini.alarm": return game.startAlarm() ? ok() : err("Nur in der Pause und wenn nichts anderes läuft");
    case "preset.safe": {              // Maximal sicher: alles aus, was mit Geschenken zu tun hat oder Zufallsbelohnung ist
      for (const [k, v] of [["strictMode", true], ["safeMode", true], ["ctaMode", "manual"], ["giftsGiveMoney", false], ["wheelGifts", false], ["wheelOn", false], ["rushAuto", false]]) { const r = store.checkSetting(k, v); if (r.ok) store.putSetting(cfg, k, r.value); }
      ctx.persist.settings(); return ok();
    }
    case "mini.guess": return game.startGuess() ? ok() : err("Nur in der Pause und wenn nichts anderes läuft");
    case "mini.hearts": return game.startHearts() ? ok() : err("Nur in der Pause und wenn nichts anderes läuft");
    case "bubble": { if (typeof b.text !== "string" || !b.text.trim() || b.text.length > 200) return err("Text fehlt oder ist zu lang (höchstens 140 Zeichen)"); return game.bubble(b.text) ? ok() : err("Kein Text"); }
    case "mini.wheel": return game.maybeWheel("Panel", true) ? ok() : err("Geht gerade nicht");
    case "say": {
      const k = typeof b.category === "string" ? b.category : "";
      if (!sayable(ctx.bank).some(x => x.key === k)) return err("Unbekannte Kategorie");
      game.speaker.say("max", k, 95, 15000); return ok();
    }
    case "mood.set": { if (b.v !== "auto" && !Object.prototype.hasOwnProperty.call(MOODS, b.v)) return err("Unbekannte Stimmung"); game.setMood(b.v); return ok(); }
    case "setting.set": {
      const r = store.checkSetting(b.key, b.v); if (!r.ok) return err(r.error);
      store.putSetting(cfg, b.key, r.value); ctx.persist.settings(); return ok();
    }
    case "round.new": game.newRound(); return ok();
    case "round.gameover": if (!game.over) game.gameOver(); return ok();
    default: return err("Unbekannter Befehl");
  }
}

function panelState(ctx) {
  const { game, cfg } = ctx;
  return {
    state: game.snapshot(), settings: store.settingsOf(cfg), mood: game.mood, moodLabel: game.moodLabel(), moods: MOODS,
    icons: store.ICON_KEYS, say: sayable(ctx.bank), idleMode: cfg.idleMode || "normal"
  };
}

function createPanelRouter(ctx) {
  const r = express.Router();
  r.use(localOnly);
  r.get("/state", (req, res) => res.json(panelState(ctx)));
  r.post("/action", express.json({ limit: "8kb" }), (req, res) => {
    if (!/^application\/json/i.test(req.headers["content-type"] || "")) return res.status(415).json({ ok: false, error: "JSON erwartet" });
    let out;
    try { out = runAction(ctx, req.body); } catch (e) { out = err("Fehler: " + (e && e.message)); }
    if (ctx.log) ctx.log("Panel:", req.body && req.body.a, out.ok ? "ok" : out.error);
    if (ctx.after) ctx.after();
    res.status(out.ok ? 200 : 400).json(out);
  });
  r.use((e, req, res, next) => res.status(400).json({ ok: false, error: "Ungültige Anfrage" }));
  return r;
}

module.exports = { isLocalRequest, localOnly, runAction, panelState, createPanelRouter, sayable };
