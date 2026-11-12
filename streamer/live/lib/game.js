"use strict";
// Spiellogik "Streamer oder Obdachlos LIVE". Reines Spielgeld, hat nichts mit echtem Geld oder den Videos zu tun.
// Alle Zeiten kommen von now() (testbar), alle Zufaelle von rng().
const { parseVote } = require("./votes");

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const eur = v => Math.round(v * 100) / 100;

class Game {
  constructor(o) {
    this.cfg = o.config; this.goals = o.goals; this.decisions = o.decisions;
    this.speaker = o.speaker; this.now = o.now || (() => Date.now()); this.rng = o.rng || Math.random;
    this.round = 1; this.bag = [];
    this.donors = {}; this.ticker = []; this.statement = [];
    this.likes = { count: 0, last: 0 }; this.viewers = 0; this.stats = { chat: 0, votes: 0, gifts: 0, follows: 0, shares: 0, joins: 0 };
    this.cool = {}; this.faceUntil = 0; this.face = "joy"; this.landlordUntil = 0; this.luck = null;
    this.newRound(true);
  }

  // ------------------------------------------------------------------ Runde
  newRound(first = false) {
    const t = this.now(), c = this.cfg;
    this.konto = c.startKonto; this.risk = 0; this.goalIndex = 0; this.rentsPaid = 0;
    this.rent = { amount: this.rentAmount(), nextAt: t + c.timing.rentIntervalSec * 1000 };
    this.statement = []; this.decision = null; this.result = null; this.votes = {}; this.pending = {};
    this.phase = "pause"; this.phaseEnd = t + c.timing.pauseSec * 1000; this.over = null; this.lastIdle = t;
    this.speakAt = { idle: t, pixel: t, kowalski: t };
    if (!first) { this.round++; this.speaker.say("max", "new_round", 90); }
  }
  rentAmount() { return Math.round(this.cfg.rent.base * Math.pow(1 + this.cfg.rent.growth, this.rentsPaid) / 10) * 10; }

  // ------------------------------------------------------------------ Geld, Risiko, Ziele
  addMoney(v, text, silent = false) {
    this.konto = Math.max(0, eur(this.konto + v));
    if (text) { this.statement.unshift({ t: text, v }); this.statement.length = Math.min(this.statement.length, 6); }
    this.checkGoals(silent);
  }
  addRisk(v) {
    const before = this.risk;
    this.risk = clamp(this.risk + v, 0, 100);
    const hi = this.cfg.risk.highAt;
    if (before < hi && this.risk >= hi && this.ready("riskhigh", 60000)) {
      this.speaker.say("kowalski", "risk_high", 60); this.speaker.say("max", "rauswurf_high", 59);
      this.landlordUntil = this.now() + 9000;
    }
    if (this.risk >= 100 && !this.over) this.gameOver();
  }
  checkGoals(silent) {
    while (this.goalIndex < this.goals.length && this.konto >= this.goals[this.goalIndex].target) {
      const g = this.goals[this.goalIndex]; this.goalIndex++;
      this.setFace("joy", 4000);
      if (!silent) {
        this.speaker.say("max", this.rng() < 0.6 ? "buy" : "goal_reached", 80, 15000);
        if (this.rng() < 0.3) this.speaker.say("kowalski", "bought", 40, 12000);
        else if (this.rng() < 0.3) this.speaker.say("pixel", "bought", 40, 12000);
      }
      this.lastGoal = { name: g.name, at: this.now() };
      if (this.goalIndex >= this.goals.length) { this.win(); break; }
    }
  }
  ready(key, ms) { const t = this.now(); if (this.cool[key] && t - this.cool[key] < ms) return false; this.cool[key] = t; return true; }
  setFace(f, ms) { this.face = f; this.faceUntil = this.now() + ms; }

  gameOver() {
    const t = this.now();
    this.over = { kind: "gameover", until: t + this.cfg.timing.gameOverSec * 1000, goals: this.goalIndex, konto: this.konto };
    this.phase = "gameover"; this.landlordUntil = this.over.until; this.setFace("scream", 6000);
    this.speaker.queue = [];
    this.speaker.say("kowalski", "game_over", 100, 20000); this.speaker.say("max", "game_over", 99, 25000);
  }
  win() {
    const t = this.now();
    this.over = { kind: "win", until: t + this.cfg.timing.gameOverSec * 1000, goals: this.goalIndex, konto: this.konto };
    this.phase = "gameover"; this.setFace("joy", 8000);
  }

  // ------------------------------------------------------------------ Zuschauer-Ereignisse
  chat(userId, text) {
    this.stats.chat++;
    const v = parseVote(text);
    if (v) { this.vote(userId, v); return; }
    const s = String(text || "").toLowerCase();
    if (/^(hi|hallo|hey|moin|servus|yo)\b/.test(s) && this.ready("kw_hallo", 25000)) this.speaker.say("max", "kw_hallo", 15, 6000);
    else if (/(liebe|❤|💚|💜|♥)/.test(s) && this.ready("kw_liebe", 30000)) this.speaker.say("max", "kw_liebe", 15, 6000);
    else if (s.includes("?") && this.ready("kw_frage", 30000)) this.speaker.say("max", "kw_frage", 14, 6000);
  }
  vote(userId, v) {
    if (this.phase === "vote" && this.decision) {
      const first = Object.keys(this.votes).length === 0;
      this.votes[userId] = v; this.stats.votes++;
      if (first) this.speaker.say("max", "vote_first", 55, 6000);
    } else if (this.phase !== "gameover") {
      this.pending[userId] = v;                    // Stimmen aus der Pause gelten fuer die naechste Abstimmung
    }
  }
  counts() {
    let a = 0, b = 0;
    for (const k in this.votes) this.votes[k] === "A" ? a++ : b++;
    return { a, b };
  }
  gift(userId, name, gift, diamonds, repeat = 1) {
    if (this.over) return;
    const v = this.cfg.values; this.stats.gifts++;
    const isRose = /^(rose|rosa|ros[ée])$/i.test(gift);
    let amount = isRose ? v.rose * repeat : Math.max(1, diamonds) * repeat * v.perDiamond;
    amount = Math.min(amount, v.maxPerGift);
    const before = this.leader();
    this.donors[userId] = this.donors[userId] || { name, amount: 0 };
    this.donors[userId].name = name; this.donors[userId].amount += amount;
    this.ticker.unshift({ name, what: (repeat > 1 ? repeat + "× " : "") + gift, amount }); this.ticker.length = Math.min(this.ticker.length, 5);
    this.addMoney(amount, (repeat > 1 ? repeat + "× " : "") + gift);
    const after = this.leader();
    const cat = isRose ? "rose" : amount >= 5000 ? "gift_huge" : amount >= 1000 ? "gift_big" : "gift_small";
    if (after && (!before || before !== after) && this.donors[after].amount > 0 && Object.keys(this.donors).length > 1 && this.ready("topdonor", 8000)) this.speaker.say("max", "topdonor_new", 50, 10000);
    else this.speaker.say("max", cat, cat === "gift_huge" ? 45 : 35, 9000);
    if (cat === "gift_huge") this.setFace("shock", 3500);
  }
  leader() { let id = null, m = -1; for (const k in this.donors) if (this.donors[k].amount > m) { m = this.donors[k].amount; id = k; } return id; }
  topDonors() { return Object.values(this.donors).sort((a, b) => b.amount - a.amount).slice(0, 3); }
  follow(userId, name) {
    if (this.over) return; this.stats.follows++;
    this.addMoney(this.cfg.values.follow, "Follower " + (name ? name : ""));
    this.ticker.unshift({ name: name || "Neu", what: "Follow", amount: this.cfg.values.follow }); this.ticker.length = Math.min(this.ticker.length, 5);
    if (this.ready("sayfollow", 7000)) this.speaker.say("max", "follow", 30, 6000);
  }
  share(userId, name) {
    if (this.over) return; this.stats.shares++;
    this.addMoney(this.cfg.values.share, "Teilen");
    if (this.ready("sayshare", 9000)) this.speaker.say("max", "share", 28, 6000);
  }
  join() { this.stats.joins++; if (this.ready("sayjoin", 20000)) this.speaker.say("max", this.rng() < 0.5 ? "join" : "join", 10, 5000); }
  like(count, total) {
    const step = this.cfg.likes.step;
    const prevTotal = this.likes.count;
    this.likes.count = total && total > prevTotal ? total : prevTotal + count;
    if (Math.floor(this.likes.count / step) > Math.floor(prevTotal / step) && !this.over) {
      const l = this.cfg.likes; const bonus = Math.round((l.bonusMin + this.rng() * (l.bonusMax - l.bonusMin)) / 10) * 10;
      this.addMoney(bonus, "Glücks-Event");
      this.luck = { amount: bonus, until: this.now() + 8000 };
      this.ticker.unshift({ name: "GLÜCKS-EVENT", what: "Likes-Ziel", amount: bonus }); this.ticker.length = Math.min(this.ticker.length, 5);
      this.speaker.say("max", "like_milestone", 65, 12000);
    }
  }
  setViewers(n) { this.viewers = n; }

  // ------------------------------------------------------------------ Entscheidungen
  nextDecision() {
    if (!this.bag.length) {
      this.bag = this.decisions.map((_, i) => i).sort(() => this.rng() - 0.5);
      if (this.lastDecision !== undefined && this.bag.length > 1 && this.bag[this.bag.length - 1] === this.lastDecision) this.bag.unshift(this.bag.pop());
    }
    const i = this.bag.pop(); this.lastDecision = i; this.counter = (this.counter || 0) + 1;
    return Object.assign({ no: this.counter }, this.decisions[i]);
  }
  startDecision() {
    const t = this.now(), T = this.cfg.timing;
    this.decision = this.nextDecision(); this.result = null;
    this.votes = Object.assign({}, this.pending); this.pending = {};
    this.phase = "announce"; this.phaseEnd = t + T.announceSec * 1000;
    this.voteEnd = this.phaseEnd + T.voteSec * 1000; this.flags = {};
    this.speaker.say("max", "decision_start", 60, 6000);
  }
  resolve() {
    const t = this.now(), T = this.cfg.timing, d = this.decision, { a, b } = this.counts();
    let win, kind = "normal";
    if (a + b === 0) { win = this.rng() < 0.5 ? "A" : "B"; kind = "novotes"; }
    else if (a === b) { win = this.rng() < 0.5 ? "A" : "B"; kind = "tie"; }
    else win = a > b ? "A" : "B";
    const o = win === "A" ? d.a : d.b;
    const ok = this.rng() * 100 < o.chance;
    this.result = { winner: win, ok, kind, a, b, text: ok ? o.textWin : o.textLose, delta: ok ? o.win : o.lose, riskDelta: ok ? o.riskWin : o.riskLose };
    this.phase = "result"; this.phaseEnd = t + T.resultSec * 1000;
    this.speaker.say("max", "decision_end", 62, 4000);
    this.speaker.say("max", kind === "tie" ? "result_tie" : kind === "novotes" ? "result_novotes" : win === "A" ? "result_a" : "result_b", 61, 8000);
    this.addMoney(this.result.delta, d.question.slice(0, 22) + "…", true);
    this.addRisk(this.result.riskDelta);
    this.checkGoals(false);
    if (!this.over) this.speaker.say("max", ok ? "outcome_good" : "outcome_bad", 58, 12000);
    this.setFace(ok ? "joy" : "worry", 5000);
  }

  // ------------------------------------------------------------------ Miete
  doRent() {
    const t = this.now(), r = this.rent;
    this.landlordUntil = t + 8000;
    this.speaker.say("kowalski", "rent_due", 90, 20000);
    this.speaker.say("max", "rent_due", 89, 20000);
    if (this.konto >= r.amount) {
      this.konto = eur(this.konto - r.amount); this.statement.unshift({ t: "Miete bezahlt", v: -r.amount }); this.statement.length = Math.min(this.statement.length, 6);
      this.rentsPaid++; this.addRisk(this.cfg.rent.riskOnPaid);
      this.speaker.say("max", "rent_paid", 88, 25000); this.lastRent = { ok: true, amount: r.amount, at: t };
    } else {
      this.addRisk(this.cfg.rent.riskOnFail); this.setFace("scream", 4000);
      this.speaker.say("max", "outcome_bad", 87, 25000); this.lastRent = { ok: false, amount: r.amount, at: t };
    }
    this.rent = { amount: this.rentAmount(), nextAt: t + this.cfg.timing.rentIntervalSec * 1000 };
  }

  // ------------------------------------------------------------------ Takt (jede Sekunde)
  tick() {
    const t = this.now(), T = this.cfg.timing;
    if (this.faceUntil && t > this.faceUntil) { this.face = this.risk >= 60 ? "worry" : "joy"; this.faceUntil = 0; }
    if (this.over) {
      if (t >= this.over.until) { const wasWin = this.over.kind === "win"; this.newRound(); if (wasWin) this.statement = []; }
      this.speaker.tick(); return;
    }
    if (t >= this.rent.nextAt) this.doRent();
    if (this.phase === "pause" && t >= this.phaseEnd) this.startDecision();
    else if (this.phase === "announce" && t >= this.phaseEnd) { this.phase = "vote"; this.phaseEnd = this.voteEnd; }
    else if (this.phase === "vote") {
      const left = (this.voteEnd - t) / 1000, half = T.voteSec / 2;
      if (!this.flags.half && left <= half) {
        this.flags.half = true;
        const { a, b } = this.counts(), tot = a + b;
        if (tot < 3) this.speaker.say("max", "vote_low", 54, 5000);
        else if (Math.abs(a - b) <= 1) this.speaker.say("max", "vote_close", 54, 5000);
        else if (Math.abs(a - b) / tot >= 0.6) this.speaker.say("max", "vote_clear", 54, 5000);
        else this.speaker.say("max", "decision_half", 54, 5000);
      }
      if (!this.flags.last && left <= 5) { this.flags.last = true; this.speaker.say("max", "vote_last", 56, 4000); }
      if (t >= this.voteEnd) this.resolve();
    } else if (this.phase === "result" && t >= this.phaseEnd) { this.phase = "pause"; this.phaseEnd = t + T.pauseSec * 1000; this.decision = this.decision; }
    // Leerlauf: Max, ab und zu Pixel und Kowalski
    const S = this.cfg.speech;
    if (!this.speaker.busy()) {
      if (t - this.speakAt.idle > S.idleEverySec * 1000) { this.speakAt.idle = t; this.speaker.say("max", "idle", 5, 3000); }
      else if (t - this.speakAt.pixel > S.pixelIdleEverySec * 1000) { this.speakAt.pixel = t; this.speaker.say("pixel", this.rng() < 0.5 ? "idle" : "lag", 4, 3000); }
      else if (t - this.speakAt.kowalski > S.kowalskiIdleEverySec * 1000) { this.speakAt.kowalski = t; this.speaker.say("kowalski", "idle", 4, 3000); this.landlordUntil = t + 6000; }
    }
    this.speaker.tick();
  }

  // ------------------------------------------------------------------ Zustand fuer das Overlay
  snapshot(debug = false) {
    const t = this.now(), d = this.decision, sp = this.speaker.active();
    const left = this.phase === "vote" ? Math.max(0, Math.ceil((this.voteEnd - t) / 1000)) : this.phase === "announce" ? Math.ceil((this.voteEnd - t) / 1000) : null;
    const cur = this.goals[Math.min(this.goalIndex, this.goals.length - 1)];
    const wait = Math.max(0, Math.ceil((this.phaseEnd - t) / 1000));
    const empty = { title: "…", win: 0, lose: 0, chance: 0 };
    const snap = {
      round: this.round, konto: this.konto, risk: this.risk, goals: this.goals, goalIndex: Math.min(this.goalIndex, this.goals.length - 1), goalsDone: this.goalIndex,
      values: this.cfg.values, statement: this.statement.slice(0, 3),
      rent: { amount: this.rent.amount, seconds: Math.max(0, Math.ceil((this.rent.nextAt - t) / 1000)) },
      landlordAtDoor: t < this.landlordUntil || this.risk >= this.cfg.risk.doorAt || !!(sp && sp.who === "kowalski"),
      phase: this.phase, waitSeconds: wait,
      decision: d && this.phase !== "pause" ? { no: d.no, question: d.question, secondsLeft: left, winner: this.result ? this.result.winner : null, votes: this.counts(), a: d.a, b: d.b, result: this.result }
        : { no: d ? d.no + 1 : 1, question: this.phase === "gameover" ? "" : "Nächste Entscheidung in " + wait + " s", secondsLeft: null, winner: null, votes: this.counts(), a: empty, b: empty, waiting: true },
      max: { face: this.face, mouth: null },
      speech: sp ? { id: sp.id, who: sp.who, text: sp.text, file: sp.file, dur: sp.dur } : null,
      topDonors: this.topDonors(), ticker: this.ticker.slice(0, 3),
      likes: { count: this.likes.count, step: this.cfg.likes.step },
      luck: this.luck && t < this.luck.until ? this.luck : null,
      over: this.over ? { kind: this.over.kind, goals: this.over.goals, konto: this.over.konto, seconds: Math.ceil((this.over.until - t) / 1000) } : null,
      viewers: this.viewers
    };
    if (debug) snap.debug = { stats: this.stats, pending: Object.keys(this.pending).length, votes: this.counts(), queue: this.speaker.queue.map(q => q.cat), log: this.speaker.log.slice(-6) };
    return snap;
  }
  // Zustand speichern/laden (damit ein Neustart die Runde nicht loescht)
  dump() { return { round: this.round, konto: this.konto, risk: this.risk, goalIndex: this.goalIndex, rentsPaid: this.rentsPaid, donors: this.donors, likes: this.likes, counter: this.counter }; }
  load(s) { if (!s) return; Object.assign(this, { round: s.round, konto: s.konto, risk: s.risk, goalIndex: s.goalIndex, rentsPaid: s.rentsPaid, donors: s.donors || {}, likes: s.likes || this.likes, counter: s.counter || 0 }); this.rent = { amount: this.rentAmount(), nextAt: this.now() + this.cfg.timing.rentIntervalSec * 1000 }; }
}

module.exports = { Game };
