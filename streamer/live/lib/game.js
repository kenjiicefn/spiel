"use strict";
// Spiellogik "Streamer oder Obdachlos LIVE". Reines Spielgeld, hat nichts mit echtem Geld oder den Videos zu tun.
// Alle Zeiten kommen von now() (testbar), alle Zufaelle von rng().
const { parseVote } = require("./votes");
const { cleanName } = require("./store");

const MILESTONES = [100, 1000, 10000, 100000, 1000000];
const MOODS = { gut: "in Topform", muede: "müde", hungrig: "hungrig", nervoes: "nervös" };
const CTA_KINDS = ["like", "follow", "share", "gift", "vote"];
const MODE_FACTOR = { aus: 0, leise: 2, normal: 1, viel: 0.5 };
const showName = n => cleanName(n, 16, "Zuschauer");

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
    this.history = o.history || (this.speaker.bank && this.speaker.bank.history) || null;
    this.mini = null; this.followCount = 0; this.wheelAt = 0;
    this.thanks = []; this.thanksId = 0; this.buyFx = null; this.event = null; this.likeRest = 0; this.sinceWish = 0; this.wishNo = 0;
    const t0 = this.now();
    this.liveStart = t0; this.liveDone = {}; this.greeted = false; this.lastActivity = t0; this.ctaBag = []; this.lastCta = null;
    const M = this.cfg.mini || {}; this.nextRushAt = t0 + ((M.rush && M.rush.firstSec) || 420) * 1000; this.nextAlarmAt = t0 + ((M.alarm && M.alarm.firstSec) || 600) * 1000; this.nextGuessAt = t0 + ((M.guess && M.guess.firstSec) || 600) * 1000; this.nextHeartsAt = t0 + ((M.hearts && M.hearts.firstSec) || 900) * 1000;
    const GM = this.cfg.giftMention || { everySec: [900, 1500], showSec: 20 }; this.nextGiftAt = t0 + (GM.everySec[0] + this.rng() * (GM.everySec[1] - GM.everySec[0])) * 1000; this.giftShowUntil = 0;
    this.nextCtaAt = t0 + 60000; this.nextEventAt = t0 + ((this.cfg.miniEvent && this.cfg.miniEvent.firstSec) || 300) * 1000;
    this.mood = this.chooseMood();
    this.newRound(true);
  }

  // ------------------------------------------------------------------ Runde
  newRound(first = false) {
    const t = this.now(), c = this.cfg;
    this.konto = c.startKonto; this.risk = 0; this.rentsPaid = 0; this.bought = new Set(); this.targetId = null; this.sinceWish = 0; this.buyFx = null;
    this.peak = this.konto; this.msDone = new Set(MILESTONES.filter(m => this.konto >= m)); this.skipGoals();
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
    this.peak = Math.max(this.peak || 0, this.konto);
    if (text) { this.statement.unshift({ t: text, v }); this.statement.length = Math.min(this.statement.length, 6); }
    this.checkGoals(silent); this.checkMilestones();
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

  // ---- Ziele zum Kaufen: kleine Schritte, Betrag wird abgebucht, das Endziel nie
  isFinal(g) { return !!g && (g.final === true || g === this.goals[this.goals.length - 1]); }
  goalById(id) { return this.goals.find(g => g.id === id) || null; }
  openGoals() { return this.goals.filter(g => !this.isFinal(g) && !this.bought.has(g.id)); }
  get goal() {
    const t = this.targetId && this.goalById(this.targetId);
    if (t && !this.bought.has(t.id) && !this.isFinal(t)) return t;
    return this.openGoals()[0] || this.goals[this.goals.length - 1];
  }
  // Ziele, die unter dem Kontostand liegen, ohne Abbuchung als erledigt markieren (Startgeld, vom Panel gesetzter Kontostand)
  skipGoals() { for (const g of this.goals) if (!this.isFinal(g) && this.konto >= g.cost) this.bought.add(g.id); }
  buyGoal(g, free = false, silent = false) {
    if (!g || this.isFinal(g) || this.bought.has(g.id)) return false;
    if (!free) { this.konto = Math.max(0, eur(this.konto - g.cost)); this.statement.unshift({ t: "Gekauft: " + g.name, v: -g.cost }); this.statement.length = Math.min(this.statement.length, 6); }
    this.bought.add(g.id); if (this.targetId === g.id) this.targetId = null;
    this.risk = clamp(this.risk + (g.rauswurfDelta || 0), 0, 100);
    this.buyFx = { id: ++this.thanksId, goal: { id: g.id, name: g.name, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta || 0 }, until: this.now() + 4500 };
    this.setFace("joy", 4500); this.lastGoal = { name: g.name, at: this.now() };
    if (!silent) {
      this.speaker.say("max", "buy_" + g.id, 80, 15000);
      if (this.rng() < 0.3) this.speaker.say("kowalski", "bought", 40, 12000);
      else if (this.rng() < 0.3) this.speaker.say("pixel", "bought", 40, 12000);
      else if (this.rng() < 0.4) this.speaker.say("max", "goal_next", 30, 12000);
    }
    return true;
  }
  checkGoals(silent) {
    let n = 0;
    while (!this.over && n++ < 60 && this.goal && !this.isFinal(this.goal) && this.konto >= this.goal.cost) this.buyGoal(this.goal, false, silent);
    const fin = this.goals[this.goals.length - 1];
    if (!this.over && fin && this.konto >= fin.cost) this.win();
  }
  checkMilestones() {
    for (const m of MILESTONES) if ((this.peak || 0) >= m && !this.msDone.has(m)) { this.msDone.add(m); this.speaker.say("max", "milestone_" + m, 70, 15000); }
  }
  ready(key, ms) { const t = this.now(); if (this.cool[key] && t - this.cool[key] < ms) return false; this.cool[key] = t; return true; }
  setFace(f, ms) { this.face = f; this.faceUntil = this.now() + ms; }

  gameOver() {
    const t = this.now();
    this.over = { kind: "gameover", until: t + this.cfg.timing.gameOverSec * 1000, goals: this.bought.size, konto: this.konto };
    this.phase = "gameover"; this.landlordUntil = this.over.until; this.setFace("scream", 6000);
    this.speaker.queue = [];
    this.speaker.say("kowalski", "game_over", 100, 20000); this.speaker.say("max", "game_over", 99, 25000);
  }
  win() {
    const t = this.now();
    this.over = { kind: "win", until: t + this.cfg.timing.gameOverSec * 1000, goals: this.bought.size, konto: this.konto };
    this.phase = "gameover"; this.setFace("joy", 8000); this.speaker.queue = []; this.speaker.say("max", "win", 100, 20000);
  }

  // ------------------------------------------------------------------ Zuschauer-Ereignisse
  touch() { this.lastActivity = this.now(); }
  boost(x) { return this.event ? x * this.event.mult : x; }
  addThanks(kind, name, text, amount) {
    this.thanksId++; this.thanks.unshift({ id: this.thanksId, kind, name: showName(name), text, amount: Math.round(amount), at: this.now() }); this.thanks.length = Math.min(this.thanks.length, 6);
  }
  noteChat(name, text) { (this.lastChats = this.lastChats || []).unshift({ name: String(name || "").slice(0, 20), text: String(text || "").slice(0, 40), vote: parseVote(text) || null }); this.lastChats.length = Math.min(this.lastChats.length, 8); }
  chat(userId, text, userName) {
    this.stats.chat++;
    const m0 = this.mini;
    if (m0 && m0.state === "run" && m0.kind === "hearts" && /[❤💚💜♥🧡💛💙🤍🖤💖💗💓💞]/u.test(String(text || ""))) { this.heartHit(userId); return; }
    if (m0 && m0.state === "run" && m0.kind === "guess" && /^(10|[1-9])$/.test(String(text || "").normalize("NFKC").trim())) { this.guessHit(userId, userName, Number(String(text).normalize("NFKC").trim())); return; }
    const v = parseVote(text);
    if (v && this.mini && this.mini.kind === "alarm" && this.mini.state === "run") { this.alarmHit(userId); return; }     // A/B ablenken zaehlt nicht als Stimme
    if (v) { this.stats.voteMsgs = (this.stats.voteMsgs || 0) + 1; this.vote(userId, v); return; }
    const s = String(text || "").toLowerCase();
    if (/^(hi|hallo|hey|moin|servus|yo)\b/.test(s) && this.ready("kw_hallo", 25000)) this.speaker.say("max", "kw_hallo", 15, 6000);
    else if (/(liebe|❤|💚|💜|♥)/.test(s) && this.ready("kw_liebe", 30000)) this.speaker.say("max", "kw_liebe", 15, 6000);
    else if (s.includes("?") && this.ready("kw_frage", 30000)) this.speaker.say("max", "kw_frage", 14, 6000);
  }
  vote(userId, v) {
    if ((this.phase === "vote" || this.phase === "announce") && this.decision) {     // auch waehrend der Ansage zaehlt jede Stimme
      const first = Object.keys(this.votes).length === 0;
      this.votes[userId] = v; this.stats.votes++; this.touch();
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
    const v = this.cfg.values; this.stats.gifts++; this.touch();
    name = showName(name);
    const isRose = /^(rose|rosa|ros[ée])$/i.test(gift);
    const what = (repeat > 1 ? repeat + "× " : "") + cleanName(gift, 20, "Geschenk");
    if (this.cfg.giftsGiveMoney === false) {                       // Maximal-sicher (Standard): Geschenke geben KEIN Spielgeld und keine Rangliste, nur ein Danke
      this.addThanks("gift", name, what, 0);
      this.speaker.say("max", isRose ? "rose" : "gift_small", 35, 9000); this.setFace("joy", 3000);
      return;
    }
    let amount = isRose ? v.rose * repeat : Math.max(1, diamonds) * repeat * v.perDiamond;
    amount = this.boost(Math.min(amount, v.maxPerGift));
    const before = this.leader();
    this.donors[userId] = this.donors[userId] || { name, amount: 0 };
    this.donors[userId].name = name; this.donors[userId].amount += amount;
    this.ticker.unshift({ name, what, amount: Math.round(amount) }); this.ticker.length = Math.min(this.ticker.length, 5);
    this.addThanks("gift", name, what, amount);
    this.addMoney(amount, what);
    const after = this.leader();
    const cat = isRose ? "rose" : amount >= 5000 ? "gift_huge" : amount >= 1000 ? "gift_big" : "gift_small";
    if (after && (!before || before !== after) && this.donors[after].amount > 0 && Object.keys(this.donors).length > 1 && this.ready("topdonor", 8000)) this.speaker.say("max", "topdonor_new", 50, 10000);
    else this.speaker.say("max", cat, cat === "gift_huge" ? 45 : 35, 9000);
    if (cat === "gift_huge") this.setFace("shock", 3500);
    if (this.cfg.strictMode === false && (this.cfg.wheelGifts === true || this.cfg.safeMode === false) && (isRose || amount >= 500)) this.maybeWheel(name, false, "gift");   // Rad fuer Geschenke: nur wenn eingeschaltet (Panel)
  }
  leader() { let id = null, m = -1; for (const k in this.donors) if (this.donors[k].amount > m) { m = this.donors[k].amount; id = k; } return id; }
  topDonors() { return Object.values(this.donors).sort((a, b) => b.amount - a.amount).slice(0, 3); }
  follow(userId, name) {
    if (this.over) return; this.stats.follows++; this.touch();
    const e = this.boost(this.cfg.values.follow);
    this.addMoney(e, "Follower " + showName(name || "")); this.addThanks("follow", name, "folgt jetzt", e);
    const fs = this.cfg.followStreak; this.followCount++;
    if (fs && fs.every > 0 && this.followCount % fs.every === 0) { this.addMoney(this.boost(fs.bonus), "Follow-Serie ×" + this.followCount); this.addThanks("follow", "FOLLOW-SERIE", this.followCount + " neue Follower", this.boost(fs.bonus)); this.speaker.say("max", "follow_streak", 42, 8000); }
    this.ticker.unshift({ name: showName(name || "Neu"), what: "Follow", amount: Math.round(e) }); this.ticker.length = Math.min(this.ticker.length, 5);
    if (this.ready("sayfollow", 7000)) this.speaker.say("max", "follow", 30, 6000);
  }
  share(userId, name) {
    if (this.over) return; this.stats.shares++; this.touch();
    const e = this.boost(this.cfg.values.share);
    this.addMoney(e, "Teilen"); this.addThanks("share", name, "teilt den Live", e); this.maybeWheel(name);
    if (this.ready("sayshare", 9000)) this.speaker.say("max", "share", 28, 6000);
  }
  join() { this.stats.joins++; if (this.ready("sayjoin", 20000)) this.speaker.say("max", "join", 10, 5000); }
  like(count, total) {
    const step = this.cfg.likes.step;
    const prevTotal = this.likes.count;
    this.likes.count = total && total > prevTotal ? total : prevTotal + count;
    if (this.mini && this.mini.kind === "rush" && this.mini.state === "run") { this.mini.count += Math.max(0, count || 0); if (this.mini.count >= this.mini.target) this.endRush(true); }
    // Geld je Like (config: likeEuro Euro je likePer Likes); der Rest wird mitgezaehlt, kein Eintrag im Kontoauszug
    const c = this.cfg, per = Math.max(1, c.likePer || 1);
    this.likeRest += Math.max(0, count || 0) * (c.likeEuro || 0) / per;
    const whole = Math.floor(this.likeRest);
    if (whole >= 1 && !this.over) { this.likeRest -= whole; this.addMoney(this.boost(whole), null); }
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
  wishCandidates() {
    const open = this.openGoals().slice(0, 5);
    if (open.length < 2) return null;
    const rest = open.slice(1);
    return [open[0], rest[Math.floor(this.rng() * rest.length)]];
  }
  startDecision() {
    const t = this.now(), T = this.cfg.timing;
    const w = this.cfg.wishEvery > 0 && ++this.sinceWish > this.cfg.wishEvery ? this.wishCandidates() : null;
    if (w) {
      const opt = g => ({ title: g.name, goalId: g.id, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta || 0 });
      this.sinceWish = 0; this.wishNo++;
      this.decision = { no: "W" + this.wishNo, kind: "wish", question: "Was soll Max als Nächstes kaufen?", a: opt(w[0]), b: opt(w[1]) };
    } else { if (this.cfg.wishEvery > 0 && this.sinceWish > this.cfg.wishEvery) this.sinceWish = 0; this.decision = this.nextDecision(); }
    this.result = null;
    this.votes = Object.assign({}, this.pending); this.pending = {};
    this.phase = "announce"; this.phaseEnd = t + T.announceSec * 1000;
    this.voteEnd = this.phaseEnd + T.voteSec * 1000; this.flags = {};
    this.speaker.say("max", this.decision.kind === "wish" ? "wish_start" : "decision_start", 60, 6000);
  }
  resolve() {
    const t = this.now(), T = this.cfg.timing, d = this.decision, { a, b } = this.counts();
    let win, kind = "normal";
    if (a + b === 0) { win = this.rng() < 0.5 ? "A" : "B"; kind = "novotes"; }
    else if (a === b) { win = this.rng() < 0.5 ? "A" : "B"; kind = "tie"; }
    else win = a > b ? "A" : "B";
    const o = win === "A" ? d.a : d.b;
    if (d.kind === "wish") {                         // Wunschlisten-Abstimmung: kein Geld, nur das naechste Ziel wird gewaehlt
      this.targetId = o.goalId;
      this.result = { winner: win, ok: true, kind, a, b, wish: true, text: o.title, delta: 0, riskDelta: 0 };
      this.phase = "result"; this.phaseEnd = t + T.resultSec * 1000;
      this.speaker.say("max", "wish_result", 62, 8000); this.setFace("joy", 4000); this.checkGoals(false);
      return;
    }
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
    if (this.phase === "pause" && t >= this.phaseEnd) { if (!(this.mini && (this.mini.kind === "alarm" || this.mini.kind === "guess" || this.mini.kind === "hearts"))) this.startDecision(); }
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
    this.maybeMini(t); this.maybeEvent(t);
    this.director(t);
    this.speaker.tick();
  }

  // ------------------------------------------------------------------ Sprech-Regie (Dauerreden, Aufforderungen, Begruessung ...)
  chooseMood() {
    const bank = this.speaker.bank, ok = k => bank && bank.has("max", "mood_" + k);
    const keys = Object.keys(MOODS).filter(ok);
    if (!keys.length) return null;
    const last = this.history ? this.history.lastMood : null;
    const cand = keys.length > 1 ? keys.filter(k => k !== last) : keys;
    const m = cand[Math.floor(this.rng() * cand.length)];
    if (this.history) this.history.setMood(m);
    return m;
  }
  setMood(m) { if (m === "auto") this.mood = this.chooseMood(); else if (Object.prototype.hasOwnProperty.call(MOODS, m)) this.mood = m; }
  moodLabel() { return this.mood ? MOODS[this.mood] : ""; }
  factor() { const f = MODE_FACTOR[this.cfg.idleMode || "normal"]; return f === undefined ? 1 : f; }
  nextCta() {
    const bank = this.speaker.bank;
    for (let tries = 0; tries < 12; tries++) {
      if (!this.ctaBag.length) this.ctaBag = CTA_KINDS.slice().sort(() => this.rng() - 0.5);
      const k = this.ctaBag.pop();
      if (k === this.lastCta) continue;
      if (k === "gift" && (this.cfg.safeMode !== false || this.cfg.strictMode !== false)) continue;                                    // TikTok-sicher: keine Geschenk-Aufforderungen
      if (k === "vote" && (this.phase === "announce" || this.phase === "vote")) continue;       // "Abstimmen" nie waehrend einer Abstimmung
      if (!bank.has("max", "cta_" + k)) continue;
      this.lastCta = k; return "cta_" + k;
    }
    return null;
  }
  director(t) {
    this.speaker.tick();
    if (this.speaker.busy()) return;
    const f = this.factor(), S = this.cfg.speech;
    if (f === 0) return;                                           // ruhiger Modus: die Figur spricht nur bei Ereignissen
    if (!this.greeted && t - this.liveStart > 6000) {              // Tageszeit-Begruessung
      this.greeted = true; const h = new Date(t).getHours();
      this.speaker.say("max", "greet_" + (h >= 5 && h < 11 ? "morning" : h >= 11 && h < 17 ? "day" : h >= 17 && h < 22 ? "evening" : "night"), 20, 10000); return;
    }
    for (const [min, cat] of [[30, "live_30"], [60, "live_60"], [120, "live_120"]]) {   // Live-Dauer
      if (!this.liveDone[cat] && t - this.liveStart >= min * 60000) { this.liveDone[cat] = true; this.speaker.say("max", cat, 18, 12000); return; }
    }
    const q = (this.cfg.quietSec || 150) * 1000 * f;               // lange Stille
    if (t - this.lastActivity > q) { this.lastActivity = t; this.speaker.say("max", "quiet", 12, 8000); return; }
    if (t >= this.nextGiftAt && this.cfg.strictMode === false && this.phase !== "announce" && this.phase !== "vote") {          // seltener, weicher Hinweis auf Geschenke (nicht dauernd)
      const GM = this.cfg.giftMention || { everySec: [900, 1500], showSec: 20 };
      this.nextGiftAt = t + (GM.everySec[0] + this.rng() * (GM.everySec[1] - GM.everySec[0])) * 1000 * Math.max(1, f);
      if (this.speaker.say("max", "gift_mention", 9, 6000)) { this.giftShowUntil = t + (GM.showSec || 20) * 1000; return; }
    }
    if (t >= this.nextCtaAt && this.cfg.ctaMode !== "manual" && this.phase !== "announce" && this.phase !== "vote") {   // Aufforderung an die Zuschauer (nur im Auto-Modus)
      const cat = this.nextCta(), [lo, hi] = this.cfg.ctaEverySec || [90, 150];
      this.nextCtaAt = t + (lo + this.rng() * (hi - lo)) * 1000 * f;
      if (cat) { this.speaker.say("max", cat, 10, 6000); return; }
    }
    if (t - this.speakAt.idle > S.idleEverySec * 1000 * f) {
      this.speakAt.idle = t;
      const r = this.rng();
      this.speaker.say("max", this.mood && r < 0.25 ? "mood_" + this.mood : this.bought.size > 0 && r < 0.4 ? "regal_hint" : "idle", 5, 3000);
    } else if (t - this.speakAt.pixel > S.pixelIdleEverySec * 1000 * f) { this.speakAt.pixel = t; this.speaker.say("pixel", this.rng() < 0.5 ? "idle" : "lag", 4, 3000); }
    else if (t - this.speakAt.kowalski > S.kowalskiIdleEverySec * 1000 * f) { this.speakAt.kowalski = t; this.speaker.say("kowalski", "idle", 4, 3000); this.landlordUntil = t + 6000; }
  }

  miniSnap(t) {
    const m = this.mini; if (!m) return null;
    const o = { kind: m.kind, state: m.state };
    if (m.kind === "rush") Object.assign(o, { count: m.count, target: m.target, seconds: Math.max(0, Math.ceil((m.endsAt - t) / 1000)), bonus: m.bonus });
    else if (m.kind === "guess") Object.assign(o, { seconds: Math.max(0, Math.ceil((m.endsAt - t) / 1000)), winner: m.winner || null, target: m.state === "run" ? null : m.target, bonus: m.bonus });
    else if (m.kind === "hearts") Object.assign(o, { count: m.count, target: m.need, seconds: Math.max(0, Math.ceil((m.endsAt - t) / 1000)), bonus: m.bonus });
    else if (m.kind === "alarm") Object.assign(o, { count: m.count, target: m.need, seconds: Math.max(0, Math.ceil((m.endsAt - t) / 1000)) });
    else Object.assign(o, { name: m.name, label: m.label, id: m.id, key: m.until });
    return o;
  }
  // Mini-Event "Doppel-Minute": Geld aus Geschenken, Folgen, Teilen und Likes zaehlt mehrfach
  startEvent(t = this.now()) {
    const c = this.cfg.miniEvent || {};
    if (this.event || this.over) return false;
    this.event = { endsAt: t + (c.durSec || 60) * 1000, mult: c.mult || 2 };
    this.speaker.say("max", "event_start", 75, 8000);
    return true;
  }
  maybeEvent(t) {
    const c = this.cfg.miniEvent;
    if (!c) return;
    if (this.event) {
      if (t >= this.event.endsAt) {
        this.event = null; const [lo, hi] = c.everySec || [600, 900];
        this.nextEventAt = t + (lo + this.rng() * (hi - lo)) * 1000;
        this.speaker.say("max", "event_end", 40, 8000);
      }
    } else if (c.enabled !== false && t >= this.nextEventAt && !this.over && this.phase !== "announce" && this.phase !== "vote") this.startEvent(t);
  }

  // ------------------------------------------------------------------ Mini-Spiele (Like-Rush, Kowalski-Alarm, Gluecksrad)
  rnd(lo, hi) { return lo + this.rng() * (hi - lo); }
  startRush(t = this.now()) {
    const c = ((this.cfg.mini || {}).rush) || {};
    if (this.mini || this.over) return false;
    this.mini = { kind: "rush", state: "run", count: 0, target: c.target || 120, endsAt: t + (c.durSec || 30) * 1000, bonus: c.bonus || 500 };
    this.speaker.say("max", "rush_start", 78, 8000); return true;
  }
  endRush(win) {
    const m = this.mini; if (!m || m.kind !== "rush") return;
    m.state = win ? "win" : "fail"; m.resultUntil = this.now() + 6000;
    if (win) { this.addMoney(this.boost(m.bonus), "Like-Rush geschafft"); this.addThanks("gift", "LIKE-RUSH", "geschafft!", this.boost(m.bonus)); this.speaker.say("max", "rush_win", 76, 8000); this.setFace("joy", 4000); }
    else this.speaker.say("max", "rush_fail", 60, 8000);
    const c = ((this.cfg.mini || {}).rush) || {}; this.nextRushAt = this.now() + this.rnd(...(c.everySec || [480, 720])) * 1000;
  }
  startAlarm(t = this.now()) {
    const c = ((this.cfg.mini || {}).alarm) || {};
    if (this.mini || this.over || this.phase !== "pause") return false;
    this.mini = { kind: "alarm", state: "run", users: new Set(), count: 0, need: c.need || 5, endsAt: t + (c.durSec || 25) * 1000, c };
    this.landlordUntil = t + (c.durSec || 25) * 1000 + 3000; this.setFace("worry", 4000);
    this.speaker.say("kowalski", "alarm_start", 85, 8000); this.speaker.say("max", "alarm_start", 84, 8000); return true;
  }
  alarmHit(userId) { const m = this.mini; if (!m || m.users.has(userId)) return; m.users.add(userId); m.count = m.users.size; this.touch(); if (m.count >= m.need) this.endAlarm(true); }
  endAlarm(win) {
    const m = this.mini; if (!m || m.kind !== "alarm") return; const c = m.c, t = this.now();
    m.state = win ? "win" : "fail"; m.resultUntil = t + 6000;
    if (win) { this.addRisk(c.riskWin == null ? -8 : c.riskWin); this.rent.nextAt += (c.postponeSec == null ? 300 : c.postponeSec) * 1000; this.speaker.say("max", "alarm_win", 80, 8000); this.setFace("joy", 4000); }
    else { this.addRisk(c.riskFail == null ? 12 : c.riskFail); this.speaker.say("kowalski", "alarm_fail", 80, 8000); this.setFace("scream", 3000); }
    this.nextAlarmAt = t + this.rnd(...(c.everySec || [720, 1080])) * 1000;
  }
  startGuess(t = this.now()) {
    const c = ((this.cfg.mini || {}).guess) || {};
    if (this.mini || this.over || this.phase !== "pause") return false;
    this.mini = { kind: "guess", state: "run", target: 1 + Math.floor(this.rng() * 10), endsAt: t + (c.durSec || 25) * 1000, bonus: c.bonus || 100, tried: new Set(), c };
    this.speaker.say("max", "guess_start", 78, 8000); return true;
  }
  guessHit(userId, name, n) {
    const m = this.mini; if (!m || m.tried.has(userId)) return; m.tried.add(userId); this.touch();
    if (n === m.target) {
      m.state = "win"; m.winner = showName(name || ""); m.resultUntil = this.now() + 7000;
      this.addMoney(m.bonus, "Zahl erraten"); this.addThanks("share", m.winner, "hat die Zahl erraten!", m.bonus);
      this.speaker.say("max", "guess_win", 76, 8000); this.setFace("joy", 4000);
      this.nextGuessAt = this.now() + this.rnd(...(m.c.everySec || [900, 1200])) * 1000;
    }
  }
  endGuess() {
    const m = this.mini; if (!m || m.kind !== "guess") return;
    m.state = "fail"; m.resultUntil = this.now() + 6000; this.speaker.say("max", "guess_none", 60, 8000);
    this.nextGuessAt = this.now() + this.rnd(...(m.c.everySec || [900, 1200])) * 1000;
  }
  startHearts(t = this.now()) {
    const c = ((this.cfg.mini || {}).hearts) || {};
    if (this.mini || this.over || this.phase !== "pause") return false;
    this.mini = { kind: "hearts", state: "run", count: 0, perUser: {}, need: c.need || 20, endsAt: t + (c.durSec || 30) * 1000, bonus: c.bonus || 150, c };
    this.speaker.say("max", "hearts_start", 78, 8000); return true;
  }
  heartHit(userId) {
    const m = this.mini; if (!m) return; m.perUser[userId] = (m.perUser[userId] || 0) + 1; if (m.perUser[userId] > 3) return;
    m.count++; this.touch();
    if (m.count >= m.need) this.endHearts(true);
  }
  endHearts(win) {
    const m = this.mini; if (!m || m.kind !== "hearts") return; const t = this.now();
    m.state = win ? "win" : "fail"; m.resultUntil = t + 6000;
    if (win) { this.addMoney(m.bonus, "Herzchen-Welle"); this.addThanks("share", "HERZCHEN-WELLE", "geschafft!", m.bonus); this.speaker.say("max", "hearts_win", 76, 8000); this.setFace("joy", 4000); }
    else this.speaker.say("max", "hearts_fail", 60, 8000);
    this.nextHeartsAt = t + this.rnd(...(m.c.everySec || [900, 1200])) * 1000;
  }
  maybeWheel(name, force = false, source = "other") {
    const c = ((this.cfg.mini || {}).wheel) || {}, t = this.now();
    if (!force && (c.enabled === false || t - this.wheelAt < (c.minGapSec || 90) * 1000)) return false;
    if (this.over || (this.mini && this.mini.state === "run" && this.mini.kind !== "wheel")) return false;
    this.wheelAt = t;
    const OUT = [["cash100", 28, "+100 €"], ["cash250", 24, "+250 €"], ["cash500", 14, "+500 €"], ["jackpot", 3, "JACKPOT +2.000 €"], ["risk", 14, "RAUSWURF −10 %"], ["double", 10, "DOPPEL-MINUTE"], ["niete", 7, "NIETE"]];
    let r = this.rng() * OUT.reduce((a, x) => a + x[1], 0), pick = OUT[0];
    for (const o of OUT) { if (r < o[1]) { pick = o; break; } r -= o[1]; }
    const id = pick[0], label = pick[2];
    this.mini = { kind: "wheel", state: "win", name: showName(name || ""), label, id, until: t + 6500, resultUntil: t + 6500 };
    const G = source === "gift" ? "_gift" : "";                       // nur bei einem Geschenk duerfen die Saetze "Danke fuers Geschenk" sagen
    this.speaker.say("max", "wheel_start" + G, 83, 6000);
    if (id.startsWith("cash")) { this.addMoney(this.boost(Number(id.slice(4))), "Glücksrad"); this.speaker.say("max", "wheel_win" + G, 70, 9000); }
    else if (id === "jackpot") { this.addMoney(this.boost(2000), "Glücksrad JACKPOT"); this.speaker.say("max", "wheel_jackpot" + G, 72, 9000); this.setFace("shock", 4000); }
    else if (id === "risk") { this.addRisk(-10); this.speaker.say("max", "wheel_risk" + G, 70, 9000); }
    else if (id === "double") { if (!this.event) { this.event = { endsAt: t + 30000, mult: (this.cfg.miniEvent && this.cfg.miniEvent.mult) || 2 }; } this.speaker.say("max", "wheel_double" + G, 70, 9000); }
    else this.speaker.say("max", "wheel_niete" + G, 60, 9000);
    return true;
  }
  maybeMini(t) {
    const M = this.cfg.mini || {}, m = this.mini;
    if (m) {
      if (m.kind === "rush" && m.state === "run" && t >= m.endsAt) this.endRush(false);
      else if (m.kind === "alarm" && m.state === "run" && t >= m.endsAt) this.endAlarm(false);
      else if (m.kind === "guess" && m.state === "run" && t >= m.endsAt) this.endGuess();
      else if (m.kind === "hearts" && m.state === "run" && t >= m.endsAt) this.endHearts(false);
      else if (m.state !== "run" && t >= m.resultUntil) this.mini = null;
      return;
    }
    if (this.over || this.event) return;
    if (M.alarm && M.alarm.enabled !== false && t >= this.nextAlarmAt && this.phase === "pause") this.startAlarm(t);
    else if (M.guess && M.guess.enabled !== false && t >= this.nextGuessAt && this.phase === "pause") this.startGuess(t);
    else if (M.hearts && M.hearts.enabled !== false && t >= this.nextHeartsAt && this.phase === "pause") this.startHearts(t);
    else if (M.rush && M.rush.enabled !== false && M.rush.auto !== false && t >= this.nextRushAt && this.phase !== "gameover") this.startRush(t);
  }

  // Der Streamer tippt einen Satz in Echtzeit, Max sagt ihn in der Sprechblase (echte, nicht aufgezeichnete Interaktion)
  bubble(text, who = "max") { return this.speaker.sayText(who, cleanName(text, 140, "")); }
  // ------------------------------------------------------------------ Steuer-Panel
  setKonto(v) { this.konto = Math.max(0, eur(v)); this.peak = Math.max(this.peak || 0, this.konto); this.skipGoals(); for (const m of MILESTONES) if (this.konto >= m) this.msDone.add(m); this.checkGoals(true); }
  setTarget(id) { const g = this.goalById(id); if (!g || this.isFinal(g) || this.bought.has(id)) return false; this.targetId = id; return true; }
  buyNow(id) { const g = id ? this.goalById(id) : this.goal; return this.buyGoal(g, true); }
  skipGoal(id) { const g = id ? this.goalById(id) : this.goal; if (!g || this.isFinal(g)) return false; this.bought.add(g.id); if (this.targetId === g.id) this.targetId = null; return true; }
  resetGoals() { this.bought = new Set(); this.targetId = null; this.skipGoals(); }
  skipDecision() { if (this.phase === "gameover") return; this.decision = null; this.result = null; this.votes = {}; this.pending = {}; this.phase = "pause"; this.phaseEnd = this.now() + 1000; }
  startDecisionNow() { if (this.phase === "pause" || this.phase === "result") { this.startDecision(); return true; } return false; }
  // Zielliste geaendert (Panel): ungueltige IDs aus "gekauft" entfernen
  goalsChanged() {
    const ids = new Set(this.goals.map(g => g.id));
    for (const id of [...this.bought]) if (!ids.has(id)) this.bought.delete(id);
    if (this.targetId && !ids.has(this.targetId)) this.targetId = null;
    this.skipGoals();
  }

  // ------------------------------------------------------------------ Zustand fuer das Overlay
  snapshot(debug = false) {
    const t = this.now(), d = this.decision, sp = this.speaker.active();
    const left = this.phase === "vote" ? Math.max(0, Math.ceil((this.voteEnd - t) / 1000)) : this.phase === "announce" ? Math.ceil((this.voteEnd - t) / 1000) : null;
    const cur = this.goal;
    const wait = Math.max(0, Math.ceil((this.phaseEnd - t) / 1000));
    const empty = { title: "…", win: 0, lose: 0, chance: 0 };
    const snap = {
      round: this.round, konto: this.konto, risk: this.risk,
      goals: this.goals.map(g => ({ id: g.id, name: g.name, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta || 0, bought: this.bought.has(g.id), final: this.isFinal(g) })),
      goalId: cur.id, goalsDone: this.bought.size,
      buy: this.buyFx && t < this.buyFx.until ? this.buyFx : null,
      help: { enabled: this.cfg.helpPanel !== false, safe: this.cfg.safeMode !== false || this.cfg.strictMode !== false, strict: this.cfg.strictMode !== false, giftShow: this.cfg.strictMode === false && t < this.giftShowUntil, like: (this.cfg.likeEuro || 0) / Math.max(1, this.cfg.likePer || 1), likeEuro: this.cfg.likeEuro || 0, likePer: Math.max(1, this.cfg.likePer || 1), follow: this.cfg.values.follow, share: this.cfg.values.share, rose: this.cfg.values.rose, mult: this.event ? this.event.mult : 1 },
      event: this.event ? { endsAt: this.event.endsAt, seconds: Math.max(0, Math.ceil((this.event.endsAt - t) / 1000)), mult: this.event.mult } : null,
      mood: this.mood, moodLabel: this.moodLabel(), thanks: this.thanks.slice(0, 3), mini: this.miniSnap(t),
      values: this.cfg.values, statement: this.statement.slice(0, 3),
      rent: { amount: this.rent.amount, seconds: Math.max(0, Math.ceil((this.rent.nextAt - t) / 1000)) },
      landlordAtDoor: t < this.landlordUntil || this.risk >= this.cfg.risk.doorAt || !!(sp && sp.who === "kowalski"),
      phase: this.phase, waitSeconds: wait,
      decision: d && this.phase !== "pause" ? { no: d.no, kind: d.kind || "normal", question: d.question, secondsLeft: left, winner: this.result ? this.result.winner : null, votes: this.counts(), a: d.a, b: d.b, result: this.result }
        : { no: d ? d.no + 1 : 1, question: this.phase === "gameover" ? "" : "Nächste Entscheidung in " + wait + " s", secondsLeft: null, winner: null, votes: this.counts(), a: empty, b: empty, waiting: true },
      max: { face: this.face, mouth: null },
      speech: sp ? { id: sp.id, who: sp.who, text: sp.text, file: this.cfg.voice === true ? sp.file : null, dur: sp.dur } : null, voice: this.cfg.voice === true,
      topDonors: this.topDonors(), ticker: this.ticker.slice(0, 3),
      likes: { count: this.likes.count, step: this.cfg.likes.step },
      luck: this.luck && t < this.luck.until ? this.luck : null,
      over: this.over ? { kind: this.over.kind, goals: this.over.goals, konto: this.over.konto, seconds: Math.ceil((this.over.until - t) / 1000) } : null,
      viewers: this.viewers
    };
    if (debug) snap.debug = { lastChats: this.lastChats || [], stats: this.stats, pending: Object.keys(this.pending).length, votes: this.counts(), queue: this.speaker.queue.map(q => q.cat), log: this.speaker.log.slice(-6) };
    return snap;
  }
  // Zustand speichern/laden (damit ein Neustart die Runde nicht loescht)
  dump() { return { round: this.round, konto: this.konto, risk: this.risk, bought: [...this.bought], targetId: this.targetId, rentsPaid: this.rentsPaid, donors: this.donors, likes: this.likes, counter: this.counter }; }
  load(s) {
    if (!s) return;
    Object.assign(this, { round: s.round, konto: s.konto, risk: s.risk, rentsPaid: s.rentsPaid, donors: s.donors || {}, likes: s.likes || this.likes, counter: s.counter || 0 });
    const ids = new Set(this.goals.map(g => g.id));
    this.bought = new Set(Array.isArray(s.bought) ? s.bought.filter(id => ids.has(id)) : []); this.targetId = s.targetId && ids.has(s.targetId) ? s.targetId : null;
    this.peak = Math.max(this.peak || 0, this.konto); this.skipGoals(); this.rent = { amount: this.rentAmount(), nextAt: this.now() + this.cfg.timing.rentIntervalSec * 1000 }; }
}

module.exports = { Game, MOODS, CTA_KINDS, MILESTONES };
