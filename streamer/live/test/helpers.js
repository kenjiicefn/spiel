"use strict";
const fs = require("fs"), path = require("path");
const { Bank, Speaker } = require("../lib/sayings");
const { Game } = require("../lib/game");
const { History } = require("../lib/history");
const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/config.json"), "utf8"));
const goals = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/goals.json"), "utf8")).goals;
const decisions = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/decisions.json"), "utf8")).decisions;

// Standard in Tests: sehr teure Ziele, damit nichts nebenbei gekauft wird (echte Ziele: make({ realGoals: true }))
const TEST_GOALS = [{ id: "t1", icon: "stern", name: "Teuer", cost: 1e8, rauswurfDelta: -3 }, { id: "t2", icon: "stern", name: "Endziel", cost: 2e8, rauswurfDelta: -100, final: true }];
function seeded(seed = 7) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function make(over = {}) {
  const clock = { t: 1000000 };
  const now = () => clock.t;
  const cfg = JSON.parse(JSON.stringify(config)); cfg.miniEvent.enabled = false; for (const k of Object.keys(cfg.mini)) cfg.mini[k].enabled = false; cfg.idleMode = "aus"; cfg.giftsGiveMoney = true; Object.assign(cfg, over.cfg || {});
  const clips = over.clips || JSON.parse(fs.readFileSync(path.join(__dirname, "../public/audio/lines.json"), "utf8")).clips;
  const rng = over.rng || seeded();
  const history = over.history === undefined ? new History(null, now) : over.history;
  const bank = new Bank(clips, { rng, history, now });
  const speaker = new Speaker(bank, { now, gapMs: 0 });
  const game = new Game({ config: cfg, goals: over.goals || (over.realGoals ? JSON.parse(JSON.stringify(goals)) : JSON.parse(JSON.stringify(TEST_GOALS))), decisions: over.decisions || decisions, speaker, now, rng });
  const adv = sec => { for (let i = 0; i < sec; i++) { clock.t += 1000; game.tick(); } };
  return { game, speaker, bank, clock, adv, cfg, history };
}
const clips = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/audio/lines.json"), "utf8")).clips;
module.exports = { make, seeded, config, goals, decisions, TEST_GOALS, clips };
