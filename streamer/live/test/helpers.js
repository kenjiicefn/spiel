"use strict";
const fs = require("fs"), path = require("path");
const { Bank, Speaker } = require("../lib/sayings");
const { Game } = require("../lib/game");
const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/config.json"), "utf8"));
const goals = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/goals.json"), "utf8")).goals;
const decisions = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/decisions.json"), "utf8")).decisions;

function seeded(seed = 7) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function make(over = {}) {
  const clock = { t: 1000000 };
  const now = () => clock.t;
  const cfg = JSON.parse(JSON.stringify(config)); Object.assign(cfg, over.cfg || {});
  const clips = over.clips || JSON.parse(fs.readFileSync(path.join(__dirname, "../public/audio/lines.json"), "utf8")).clips;
  const rng = over.rng || seeded();
  const bank = new Bank(clips, { rng });
  const speaker = new Speaker(bank, { now, gapMs: 0 });
  const game = new Game({ config: cfg, goals: over.goals || goals, decisions: over.decisions || decisions, speaker, now, rng });
  const adv = sec => { for (let i = 0; i < sec; i++) { clock.t += 1000; game.tick(); } };
  return { game, speaker, bank, clock, adv, cfg };
}
module.exports = { make, seeded, config, goals, decisions };
