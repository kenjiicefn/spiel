'use strict';
// Spiellogik des Max-Live (reines Modul, ohne Netzwerk): Spielgeld, Rauswurf, Ziele, Entscheidungen A/B, Top-Spender.
// Alles hier ist Spielgeld und geht NICHT in die Story der Serie.
const { EventEmitter } = require('events');
const { Director } = require('./events');
const MILESTONES = [100, 1000, 10000, 100000, 1000000];

class Game extends EventEmitter {
  constructor(cfg, decisions, rng = Math.random, clock = Date.now) {
    super();
    this.clock = clock;
    this.cfg = cfg;
    this.goals = cfg.goals;                // gemeinsame Liste (goals.json), Reihenfolge = Reihenfolge der Wunschliste
    this.bought = new Set();
    this.targetId = null;
    this.sinceWish = 0;
    this.wishNo = 0;
    this.msDone = new Set();
    this.likeRest = 0;
    this.event = null;                     // Mini-Event "Doppel-Minute"
    this.nextEventAt = this.clock() + ((cfg.miniEvent && cfg.miniEvent.firstSec) || 300) * 1000;
    this.lastActivity = this.clock();
    this.decisions = decisions;
    this.rng = rng;
    this.record = cfg.startKonto;
    this.donors = new Map();
    this.feed = [];
    this.likes = 0;
    this.nextLikeEvent = cfg.likeEventEvery;
    this.round = 0;
    this.decisionNo = 0;
    this.viewers = 0;
    this.pending = {};           // Stimmen, die vor Beginn der naechsten Entscheidung kommen
    this.conn = 'wait';          // wait | live | sim
    this.chatCount = 0;
    this.lastChat = null;        // zuletzt empfangene Chat-Nachricht (Diagnose im Overlay)
    this.ev = {};                // Zaehler je TikTok-Ereignistyp (Diagnose)
    this.holdDecisions = false;      // Panel: Abstimmungen anhalten (z. B. damit ein Mini-Spiel ungestoert laeuft)
    this.dir = new Director(this);   // Zufalls-Events, Challenges, Mini-Spiele, Geschenk-Stufen (events.js)
    this.resetRound();
  }

  resetRound() {
    this.round += 1;
    this.konto = this.cfg.startKonto;
    this.rauswurf = this.cfg.startRauswurf;
    this.bought = new Set();
    this.targetId = null;
    this.sinceWish = 0;
    this.skipGoals();                 // Start-Kontostand ueber einem Ziel: Ziel gilt als erledigt, ohne Abbuchung
    this.peak = this.konto;
    this.msDone = new Set(MILESTONES.filter(m => this.konto >= m));
    this.decision = null;
    this.dir.reset();
    this.phase = 'pause';
    this.phaseEndsAt = this.clock() + 8000;
    this.lastDecisionIdx = -1;
    this.emitState();
  }

  isFinal(g) { return !!g && (g.final === true || g === this.goals[this.goals.length - 1]); }
  goalById(id) { return this.goals.find(g => g.id === id) || null; }
  openGoals() { return this.goals.filter(g => !this.isFinal(g) && !this.bought.has(g.id)); }
  // aktuelles Ziel: gewaehltes (Abstimmung/Panel), sonst das naechste ungekaufte der Liste, sonst das letzte (Multimillionaer)
  get goal() {
    const t = this.targetId && this.goalById(this.targetId);
    if (t && !this.bought.has(t.id) && !this.isFinal(t)) return t;
    return this.openGoals()[0] || this.goals[this.goals.length - 1];
  }
  touch() { this.lastActivity = this.clock(); }

  say(category, extra = {}) { this.emit('say', Object.assign({ category }, extra)); }
  emitState() { this.emit('state', this.snapshot()); }

  snapshot() {
    const d = this.decision;
    let votesA = 0, votesB = 0;
    if (d) for (const v of Object.values(d.votes)) { if (v === 'A') votesA++; else votesB++; }
    return {
      conn: this.conn, lastChat: this.lastChat, evTotal: Object.values(this.ev).reduce((a, b) => a + b, 0), evChat: this.ev.WebcastChatMessage || 0, chatCount: this.chatCount, viewers: this.viewers, round: this.round, record: Math.round(this.record), konto: Math.round(this.konto * 100) / 100,
      rauswurf: Math.round(this.rauswurf), goal: this.goal, goalId: this.goal.id, likes: this.likes,
      goals: this.goals.map(g => ({ id: g.id, name: g.name, cost: g.cost, icon: g.icon, bought: this.bought.has(g.id), final: this.isFinal(g) })),
      help: this.helpInfo(), event: this.event ? { endsAt: this.event.endsAt, mult: this.event.mult } : null,
      likeEvent: { at: this.nextLikeEvent, every: this.cfg.likeEventEvery }, viewers: this.viewers,
      topDonors: this.topDonors(3), feed: this.feed.slice(-4),
      phase: this.phase, phaseEndsAt: this.phaseEndsAt,
      decision: d ? { no: d.no, kind: d.kind || 'normal', title: d.title, a: d.a, b: d.b, votesA, votesB, result: d.result || null } : null,
      voters: d ? d.recent.slice(-5) : [], holdDecisions: this.holdDecisions,
      ...this.dir.snapshot()
    };
  }

  // Geldwerte fuers "So hilfst du"-Panel (immer aus der Konfiguration, nichts fest eingebaut)
  helpInfo() {
    const c = this.cfg;
    return { enabled: c.helpPanel !== false, like: c.likeEuro / (c.likePer || 1), likePer: c.likePer || 1, likeEuro: c.likeEuro, follow: c.followEuro, share: c.shareEuro,
      rose: c.euroPerDiamond * (c.roseDiamonds || 1), diamond: c.euroPerDiamond, mult: this.event ? this.event.mult : 1 };
  }

  boost(x) { return this.event ? x * this.event.mult : x; }

  topDonors(n) {
    return [...this.donors.values()].sort((x, y) => y.total - x.total).slice(0, n).map(x => ({ name: x.name, total: Math.round(x.total) }));
  }

  // ---------- Geld ----------
  addMoney(amount, label, user) {
    this.konto += amount;
    if (user) {
      const prevTop = this.topDonors(1)[0];
      const rec = this.donors.get(user.id) || { name: user.name, total: 0 };
      rec.name = user.name; rec.total += Math.max(amount, 0);
      this.donors.set(user.id, rec);
      const top = this.topDonors(1)[0];
      if (top && top.name === user.name && (!prevTop || prevTop.name !== user.name) && rec.total >= 200) {
        this.say('topdonor_new', { user: user.name, priority: 4, mood: 'joy' });
      }
    }
    if (label) { this.feed.push({ label, amount: Math.round(amount), at: this.clock() }); if (this.feed.length > 20) this.feed.shift(); }
    if (this.konto > this.record) this.record = this.konto;
    this.peak = Math.max(this.peak, this.konto);
    this.checkGoal();
    this.checkMilestones();
    this.emitState();
  }

  checkMilestones() {
    for (const m of MILESTONES) {
      if (this.peak >= m && !this.msDone.has(m)) { this.msDone.add(m); this.say('milestone_' + m, { priority: 4, mood: 'joy' }); }
    }
  }

  // Ziele, die unter dem aktuellen Kontostand liegen, ohne Abbuchung als erledigt markieren (bei gesetztem Start-/Test-Kontostand)
  skipGoals() {
    for (const g of this.goals) if (!this.isFinal(g) && this.konto >= g.cost) this.bought.add(g.id);
  }

  // Ziel kaufen: Geld abbuchen (free = Panel: nichts abbuchen), Rauswurf aendern, Animation + Satz
  buyGoal(g, free = false) {
    if (!g || this.isFinal(g) || this.bought.has(g.id)) return false;
    if (!free) this.konto -= g.cost;
    this.rauswurf = clamp(this.rauswurf + (g.rauswurfDelta || 0), 0, 100);
    this.bought.add(g.id);
    if (this.targetId === g.id) this.targetId = null;
    this.emit('buy', { goal: { id: g.id, name: g.name, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta || 0 } });
    this.say('buy_' + g.id, { priority: 5, mood: 'joy', fallback: 'goal_next', key: 'buy', fixedKeep: true });
    if (this.rng() < 0.4) this.say('goal_next', { priority: 3, mood: 'idle' });
    return true;
  }

  checkGoal() {
    let n = 0;
    while (this.konto >= this.goal.cost && !this.isFinal(this.goal) && n++ < 50) this.buyGoal(this.goal);
  }

  gift(user, name, diamonds, repeat = 1) {
    const total = Math.max(1, diamonds) * Math.max(1, repeat);
    const euro = this.boost(total * this.cfg.euroPerDiamond);
    this.touch();
    const isRose = /rose|rosa/i.test(name || '');
    let cat = total >= 300 ? 'gift_huge' : total >= 30 ? 'gift_big' : isRose ? 'rose' : 'gift_small';
    this.rauswurf = clamp(this.rauswurf - (total >= 30 ? Math.min(3, Math.ceil(total / 100)) : 0), 0, 100);
    this.addMoney(euro, `${user.name}: ${repeat}× ${name || 'Geschenk'}`, user);
    this.emit('thanks', { kind: 'gift', name: user.name, text: `${repeat > 1 ? repeat + '× ' : ''}${name || 'Geschenk'}`, amount: Math.round(euro) });
    const fx = this.dir.giftFx(user, name, total, repeat, euro);
    if (fx) this.emit('giftfx', fx);
    this.say(cat, { user: user.name, priority: 4, mood: 'joy', key: 'gift:' + user.id });
    if (total >= 30 && this.rng() < 0.4) this.say('mama_gift', { priority: 3, mood: 'idle', who: 'mama', key: 'mamagift', coalesceMs: 60000 });
  }

  follow(user) { this.touch(); this.dir.onFollow(user); const e = this.boost(this.cfg.followEuro); this.addMoney(e, `${user.name}: Folgen`, null); this.emit('thanks', { kind: 'follow', name: user.name, text: 'folgt jetzt', amount: Math.round(e) }); this.say('follow', { user: user.name, priority: 3, mood: 'joy', key: 'follow:' + user.id }); }
  share(user) { this.touch(); this.dir.onShare(user); const e = this.boost(this.cfg.shareEuro); this.addMoney(e, `${user.name}: Teilen`, null); this.emit('thanks', { kind: 'share', name: user.name, text: 'teilt den Live', amount: Math.round(e) }); this.say('share', { user: user.name, priority: 3, mood: 'joy', key: 'share:' + user.id }); }
  join(user) { this.say('join', { user: user.name, priority: 2, mood: 'idle', key: 'join', coalesceMs: 8000 }); }

  like(count, total) {
    this.dir.onLike(count);
    this.likes = Math.max(this.likes, total || this.likes + count);
    // Geld je Like (config: likeEuro Euro je likePer Likes), Rest wird mitgezaehlt, kein Eintrag im Kontoauszug
    this.likeRest += Math.max(0, count) * this.cfg.likeEuro / (this.cfg.likePer || 1);
    const whole = Math.floor(this.likeRest);
    if (whole >= 1) { this.likeRest -= whole; this.konto += this.boost(whole); if (this.konto > this.record) this.record = this.konto; this.peak = Math.max(this.peak, this.konto); this.checkGoal(); this.checkMilestones(); }
    if (this.likes >= this.nextLikeEvent) {
      while (this.nextLikeEvent <= this.likes) this.nextLikeEvent += this.cfg.likeEventEvery;
      this.addMoney(this.cfg.likeEventBonus, 'Glücks-Event: +' + this.cfg.likeEventBonus + ' €', null);
      this.say('like_milestone', { priority: 4, mood: 'joy' });
    } else this.emitState();
  }

  // ---------- Entscheidungen ----------
  // Wunschlisten-Abstimmung: A/B zwischen zwei offenen Zielen (kein Geld, nur das naechste Ziel wird gewaehlt)
  wishCandidates() {
    const open = this.openGoals().slice(0, 5);
    if (open.length < 2) return null;
    const first = open[0];
    const rest = open.slice(1);
    const other = rest[Math.floor(this.rng() * rest.length)];
    return [first, other];
  }

  startWish(pair) {
    const opt = g => ({ label: g.name, goalId: g.id, cost: g.cost, icon: g.icon, rauswurfDelta: g.rauswurfDelta || 0 });
    this.wishNo += 1; this.sinceWish = 0;
    this.decision = { no: this.wishNo, kind: 'wish', title: 'Was soll Max als Nächstes kaufen?', a: opt(pair[0]), b: opt(pair[1]), votes: {}, recent: [], result: null, idx: -1, firstSaid: false };
    for (const [id, p] of Object.entries(this.pending)) { this.decision.votes[id] = p.choice; this.decision.recent.push({ id, name: p.name, choice: p.choice }); }
    if (this.decision.recent.length) this.decision.firstSaid = true;
    this.pending = {};
    this.lastSaid = false;
    this.phase = 'announce';
    this.phaseEndsAt = this.clock() + this.cfg.decision.announceSec * 1000;
    this.say('wish_start', { priority: 6, mood: 'think', fixedKeep: true, fallback: 'decision_start' });
    this.emitState();
  }

  startDecision() {
    if (this.cfg.wishEvery > 0 && ++this.sinceWish > this.cfg.wishEvery) { const pair = this.wishCandidates(); if (pair) { this.startWish(pair); return; } this.sinceWish = 0; }
    let idx;
    do { idx = Math.floor(this.rng() * this.decisions.length); } while (this.decisions.length > 1 && idx === this.lastDecisionIdx);
    this.lastDecisionIdx = idx;
    const d = this.decisions[idx];
    this.decisionNo += 1;
    this.decision = { no: this.decisionNo, kind: 'normal', title: d.title, a: Object.assign({}, d.a), b: Object.assign({}, d.b), votes: {}, recent: [], result: null, idx, firstSaid: false };
    for (const [id, p] of Object.entries(this.pending)) { this.decision.votes[id] = p.choice; this.decision.recent.push({ id, name: p.name, choice: p.choice }); }
    if (this.decision.recent.length) this.decision.firstSaid = true;   // Vorab-Stimmen: keine 'erste Stimme'-Ansage
    this.pending = {};
    this.lastSaid = false;
    this.phase = 'announce';
    this.phaseEndsAt = this.clock() + this.cfg.decision.announceSec * 1000;
    this.say('dq' + (idx + 1), { priority: 6, mood: 'think', fixedKeep: true, fallback: 'decision_start' });
    this.emitState();
  }

  vote(user, choice) {
    const d = this.decision;
    const c = String(choice).toUpperCase();
    if (c !== 'A' && c !== 'B') return false;
    if (!d || (this.phase !== 'vote' && this.phase !== 'announce')) {   // Pause/Ergebnis: Stimme gilt fuer die naechste Entscheidung
      if (this.phase === 'gameover') return false;
      this.pending[user.id] = { name: user.name, choice: c };
      return true;
    }
    this.touch();
    d.votes[user.id] = c;
    d.recent = d.recent.filter(v => v.id !== user.id);
    d.recent.push({ id: user.id, name: user.name, choice: c });
    if (!d.firstSaid) { d.firstSaid = true; this.say('vote_first', { priority: 3, mood: 'joy', key: 'votefirst', coalesceMs: 20000 }); }
    this.emitState();
    return true;
  }

  // Eine Chat-Nachricht verarbeiten: zaehlt fuer Challenges, kann ein Mini-Spiel-Tipp sein (dann keine A/B-Stimme), sonst A/B-Erkennung.
  // Gibt { game: true } zurueck, wenn die Nachricht ein Mini-Spiel-Tipp war, sonst { vote: 'A' | 'B' | null }.
  chat(user, text) {
    this.chatCount += 1; this.touch();
    if (this.dir.onChat(user, text)) { this.lastChat = { name: user.name, text: String(text).slice(0, 40), vote: null }; return { game: true, vote: null }; }
    const v = this.parseVote(text);
    this.lastChat = { name: user.name, text: String(text).slice(0, 40), vote: v || null };
    if (v) this.vote(user, v);
    return { game: false, vote: v || null };
  }

  // Chat-Text -> Stimme (A, B, "a)", "Option B" ...)
  parseVote(text) {
    // 1) Normalisieren: Sonderformen (vollbreit, eingekreist, fett) -> normal; unsichtbare Zeichen raus; aehnlich aussehende Buchstaben (kyrillisch/griechisch) -> A/B
    let t = String(text || '').normalize('NFKC').normalize('NFD').replace(/\p{M}+/gu, '')          // Zierschriften -> normal, Akzente/Zalgo-Zeichen entfernen
      .replace(/[\u200B-\u200F\u2060\uFEFF\uFE0E\uFE0F\u00AD\u180E\u2061-\u2064]/g, '')
      .replace(/[\u0410\u0430\u0391\u03B1\u1D00\u15E9\u13AA\u2C80\uA4EE\u{1F1E6}]/gu, 'A').replace(/[\u0412\u0432\u0392\u03B2\u0299\u15F7\u13F4\uA4D0\u{1F1E7}]/gu, 'B')
      .replace(/\u{1F170}/gu, 'A').replace(/\u{1F171}/gu, 'B')
      .replace(/@[^\s]+/g, ' ')                       // @Erwaehnungen (Antworten an andere) ignorieren
      .toUpperCase().trim();
    if (!t || t.length > 400) return null;
    const FILL = new Set(['OPTION', 'ICH', 'WÄHLE', 'WAEHLE', 'NEHME', 'VOTE', 'TEAM', 'ANTWORT', 'NR', 'NUMMER', 'FÜR', 'FUER', 'BITTE', 'JA', 'NUR', 'MAX', 'DANKE', 'LOS', 'NATÜRLICH', 'KLAR', 'DAS', 'DIE', 'DER', 'SAGE', 'STIMME', 'WÄHL', 'MEINE', 'MEIN', 'IST', 'WIRD', 'NEHM', 'DANN', 'NATUERLICH']);
    const all = t.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const toks = all.filter(x => !FILL.has(x));
    if (!toks.length) return null;
    const letter = x => (/^A{1,6}$/.test(x) ? 'A' : /^B{1,6}$/.test(x) ? 'B' : null);
    // 2) Streng: alles zusammen ist eine Stimme (A, B, 1, 2, "a!", "Option b" ...)
    const strict = toks.map(x => (x === '1' ? 'A' : x === '2' ? 'B' : letter(x) || x));
    if (strict.every(x => x === strict[0]) && (strict[0] === 'A' || strict[0] === 'B')) return strict[0];
    // 3) Grosszuegig: JEDE Nachricht wird geprueft. Kommt genau eine Wahl (A oder B als eigenes Wort) vor, zaehlt sie,
    //    egal wie lang der Satz ist oder welche Schrift benutzt wurde. Kommen A und B beide vor (z. B. "A oder B?"), ist es keine Stimme.
    const picks = toks.map(letter).filter(Boolean);
    if (picks.length >= 1 && picks.every(p => p === picks[0])) return picks[0];
    return null;
  }

  resolveDecision() {
    const d = this.decision;
    let a = 0, b = 0;
    for (const v of Object.values(d.votes)) { if (v === 'A') a++; else b++; }
    let pick, how;
    if (a + b === 0) { pick = this.rng() < 0.5 ? 'A' : 'B'; how = 'novotes'; }
    else if (a === b) { pick = this.rng() < 0.5 ? 'A' : 'B'; how = 'tie'; }
    else { pick = a > b ? 'A' : 'B'; how = 'vote'; }
    const opt = pick === 'A' ? d.a : d.b;
    if (d.kind === 'wish') {
      d.result = { pick, how, win: true, wish: true, goal: opt.label, money: 0, rw: 0, votesA: a, votesB: b };
      this.targetId = opt.goalId;
      this.phase = 'result';
      this.phaseEndsAt = this.clock() + this.cfg.decision.resultSec * 1000;
      this.say('wish_result', { priority: 6, mood: 'joy', fixedKeep: true });
      this.checkGoal();
      this.emitState();
      return;
    }
    const base = Math.max(this.konto, 200);
    const win = this.rng() * 100 < opt.chance;
    let money = 0, rw = 0;
    if (win) { money = Math.round(opt.gain > 0 ? opt.gain : 0); rw = opt.rauswurf < 0 ? opt.rauswurf : Math.round(opt.rauswurf / 2); }
    else { money = -Math.round(opt.loss); rw = Math.abs(opt.rauswurf) + 6; }
    if (win && opt.rauswurf > 0 && opt.chance === 100) rw = opt.rauswurf;
    void base;
    d.result = { pick, how, win, money, rw, votesA: a, votesB: b };
    this.konto = Math.max(0, this.konto + money);
    this.rauswurf = clamp(this.rauswurf + rw, 0, 100);
    if (this.konto > this.record) this.record = this.konto;
    if (money !== 0) this.feed.push({ label: 'Entscheidung ' + pick + (win ? ' ✓' : ' ✗'), amount: money, at: this.clock() });
    this.phase = 'result';
    this.phaseEndsAt = this.clock() + this.cfg.decision.resultSec * 1000;
    this.say(how === 'novotes' ? 'result_novotes' : how === 'tie' ? 'result_tie' : 'dr' + (d.idx + 1) + pick, { priority: 6, mood: 'think', fixedKeep: true, fallback: pick === 'A' ? 'result_a' : 'result_b' });
    this.say(win ? 'outcome_good' : 'outcome_bad', { priority: 6, mood: win ? 'joy' : 'worry', fixedKeep: true });
    if (win && this.rng() < 0.3) this.say('mama_win', { priority: 4, mood: 'idle', who: 'mama' });
    this.checkGoal();
    if (this.rauswurf >= 100) { this.gameOver(); return; }
    if (this.rauswurf >= this.cfg.rauswurfHigh) { this.say('rauswurf_high', { priority: 5, mood: 'worry', who: this.rng() < 0.4 ? 'mama' : 'max' }); }
    else if (this.rauswurf <= this.cfg.rauswurfLow) { this.say('rauswurf_low', { priority: 3, mood: 'joy' }); }
    this.emitState();
  }

  gameOver() {
    this.say('gameover', { priority: 7, mood: 'scream', who: this.rng() < 0.5 ? 'mama' : 'max', fixedKeep: true });
    this.phase = 'gameover';
    this.phaseEndsAt = this.clock() + 9000;
    this.emitState();
  }

  // Zustandsmaschine, wird jede Sekunde aufgerufen
  tick(now = this.clock()) {
    this.maybeQuiet(now); this.maybeEvent(now); this.dir.tick(now);
    if (now < this.phaseEndsAt) { this.maybeHalf(now); return; }
    switch (this.phase) {
      case 'pause': if (this.holdDecisions || this.dir.holdsStage(now)) { this.phaseEndsAt = now + 1000; break; } this.startDecision(); break;
      case 'announce': this.phase = 'vote'; this.phaseEndsAt = now + this.cfg.decision.voteSec * 1000; this.halfSaid = false; this.lastSaid = false; this.emitState(); break;
      case 'vote': { const t = this.tally(); const clear = t.total >= 6 && Math.abs(t.a - t.b) >= Math.max(4, Math.ceil(t.total * 0.4)); this.say(clear ? 'vote_clear' : 'decision_end', { priority: 6, mood: 'think', fixedKeep: true, fallback: 'decision_end' }); this.resolveDecision(); break; }
      case 'result': this.decision = null; this.phase = 'pause'; this.phaseEndsAt = now + this.cfg.decision.pauseSec * 1000; this.emitState(); break;
      case 'gameover': this.resetRound(); break;
      default: this.phase = 'pause'; this.phaseEndsAt = now + 5000;
    }
  }

  // lange Stille: lange nichts im Chat / keine Geschenke -> Max spricht die Zuschauer an
  maybeQuiet(now) {
    const q = (this.cfg.quietSec || 150) * 1000;
    if (this.phase === 'gameover' || now - this.lastActivity < q) return;
    this.lastActivity = now;
    this.say('quiet', { priority: 2, mood: 'worry' });
  }

  // Mini-Event "Doppel-Minute": alles Geld aus Geschenken, Folgen, Teilen und Likes zaehlt mehrfach
  startEvent(now = this.clock()) {
    const c = this.cfg.miniEvent || {};
    if (this.event) return false;
    this.event = { endsAt: now + (c.durSec || 60) * 1000, mult: c.mult || 2 };
    this.say('event_start', { priority: 5, mood: 'joy', fixedKeep: true });
    this.emitState();
    return true;
  }
  maybeEvent(now) {
    const c = this.cfg.miniEvent;
    if (!c || c.enabled === false) return;
    if (this.event) {
      if (now >= this.event.endsAt) {
        this.event = null;
        const [lo, hi] = c.everySec || [600, 900];
        this.nextEventAt = now + (lo + this.rng() * (hi - lo)) * 1000;
        this.say('event_end', { priority: 4, mood: 'idle' });
        this.emitState();
      }
    } else if (now >= this.nextEventAt && this.phase !== 'gameover') this.startEvent(now);
  }

  // ---------- Steuer-Panel ----------
  setKonto(v) { this.konto = Math.max(0, v); this.peak = Math.max(this.peak, this.konto); if (this.konto > this.record) this.record = this.konto; this.skipGoals(); for (const m of MILESTONES) if (this.konto >= m) this.msDone.add(m); this.emitState(); }
  setRauswurf(v) { this.rauswurf = clamp(v, 0, 100); if (this.rauswurf >= 100) this.gameOver(); else this.emitState(); }
  setTarget(id) { const g = this.goalById(id); if (!g || this.isFinal(g) || this.bought.has(id)) return false; this.targetId = id; this.emitState(); return true; }
  buyNow(id) { const g = id ? this.goalById(id) : this.goal; const ok = this.buyGoal(g, true); this.emitState(); return ok; }
  skipGoal(id) { const g = id ? this.goalById(id) : this.goal; if (!g || this.isFinal(g)) return false; this.bought.add(g.id); if (this.targetId === g.id) this.targetId = null; this.emitState(); return true; }
  resetGoals() { this.bought = new Set(); this.targetId = null; this.skipGoals(); this.emitState(); }
  skipDecision() {
    if (this.phase === 'gameover') return;
    this.decision = null; this.pending = {};
    this.phase = 'pause'; this.phaseEndsAt = this.clock() + 1000; this.emitState();
  }
  startDecisionNow() { if (this.phase === 'pause' || this.phase === 'result') { this.decision = null; this.phaseEndsAt = 0; this.tick(this.clock()); return true; } return false; }
  holdDecision(on) { this.holdDecisions = !!on; this.emitState(); }
  newRound() { this.resetRound(); }
  forceGameOver() { if (this.phase !== 'gameover') this.gameOver(); }
  // Zielliste geaendert (Panel): ungueltige IDs aus "gekauft" entfernen
  goalsChanged() {
    const ids = new Set(this.goals.map(g => g.id));
    for (const id of [...this.bought]) if (!ids.has(id)) this.bought.delete(id);
    if (this.targetId && !ids.has(this.targetId)) this.targetId = null;
    this.skipGoals(); this.emit('goals-changed', this.goals); this.emitState();
  }

  tally() {
    let a = 0, b = 0;
    if (this.decision) for (const v of Object.values(this.decision.votes)) { if (v === 'A') a++; else b++; }
    return { a, b, total: a + b };
  }

  maybeHalf(now) {
    if (this.phase !== 'vote') return;
    if (!this.halfSaid && this.phaseEndsAt - now <= (this.cfg.decision.voteSec * 1000) / 2) {
      this.halfSaid = true;
      const t = this.tally();
      const cat = t.total < 3 ? 'vote_low' : (t.total >= 4 && Math.abs(t.a - t.b) <= 1) ? 'vote_close' : 'decision_half';
      this.say(cat, { priority: 5, mood: 'think', fallback: 'decision_half' });
    }
    if (!this.lastSaid && this.phaseEndsAt - now <= 5000) {
      this.lastSaid = true;
      this.say('vote_last', { priority: 5, mood: 'scream' });
    }
  }
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

module.exports = { Game };
