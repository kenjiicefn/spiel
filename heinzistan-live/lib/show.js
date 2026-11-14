// Zustandsmaschine des Live-Ablaufs: pause → ansage → abstimmung → ergebnis → pause …
import { VoteBox } from './votes.js';

export class Show {
  constructor(game, decisions, cfg, rng = Math.random) {
    this.game = game;
    this.decisions = decisions;
    this.cfg = cfg.ablauf;
    this.rng = rng;
    this.votes = new VoteBox(this.cfg.stimmenModus || 'last');
    this.phase = 'pause';
    this.phaseStart = 0;
    this.phaseEnd = 0;
    this.decision = null;
    this.lastResult = null;
    this.bag = [];
    this.halfDone = false;
    this.lastDecisionId = null;
  }

  start(now) { this.enter('pause', now, Math.min(20, this.cfg.pauseSek)); return [{ type: 'say', cat: 'begruessung' }]; }

  enter(phase, now, secs) {
    this.phase = phase;
    this.phaseStart = now;
    this.phaseEnd = now + secs * 1000;
  }

  nextDecision() {
    if (!this.bag.length) {
      this.bag = this.decisions.slice();
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
      if (this.bag.length > 1 && this.bag[this.bag.length - 1].id === this.lastDecisionId) this.bag.unshift(this.bag.pop());
    }
    const d = this.bag.pop();
    this.lastDecisionId = d.id;
    return d;
  }

  /** sofort eine Entscheidung starten (Test/Admin) */
  forceDecision(now, id = null) {
    const d = id ? this.decisions.find(x => x.id === id) : null;
    return this.beginAnnounce(now, d || this.nextDecision());
  }

  beginAnnounce(now, d) {
    if (this.votes.active) this.votes.close();
    this.decision = d;
    // Ab der Ansage zählt jede Chat-Nachricht für GENAU diese Frage (wird bis zum Start vorgemerkt)
    this.votes.announce(d.optionen.map(o => ({ keywords: o.keywords })));
    this.lastResult = null;
    this.enter('ansage', now, this.cfg.ansageSek);
    return [{ type: 'phase', phase: 'ansage' }, { type: 'say', cat: 'ansage-' + d.id, clear: true }];
  }

  tick(now) {
    if (now < this.phaseEnd) {
      if (this.phase === 'abstimmung' && !this.halfDone && now >= (this.phaseStart + this.phaseEnd) / 2) {
        this.halfDone = true;
        return [{ type: 'say', cat: 'abstimmung-halbzeit' }];
      }
      return [];
    }
    switch (this.phase) {
      case 'pause':
        // Im Panel abgeschaltet: keine automatischen Abstimmungen (nur per Knopf)
        if (this.cfg.autoAbstimmung === false) { this.phaseEnd = now + 1000; return []; }
        return this.beginAnnounce(now, this.nextDecision());
      case 'ansage':
        this.votes.open();
        this.halfDone = false;
        this.enter('abstimmung', now, this.cfg.abstimmungSek);
        return [{ type: 'phase', phase: 'abstimmung' }, { type: 'say', cat: 'abstimmung-start' }];
      case 'abstimmung': {
        const voters = this.votes.voters();
        const counts = this.votes.close();
        const idx = VoteBox.winner(counts, this.rng);
        const { result, fx } = this.game.applyDecision(this.decision, idx);
        // Mitmachen lohnt sich: Baupunkte fürs Abstimmen (egal ob A oder B)
        fx.push(...this.game.voted(voters));
        this.lastResult = { ...result, counts, stimmen: voters.length };
        this.enter('ergebnis', now, this.cfg.ergebnisSek);
        return [{ type: 'phase', phase: 'ergebnis' }, { type: 'say', cat: 'abstimmung-ende' }, ...fx];
      }
      case 'ergebnis':
      default:
        this.decision = null;
        this.enter('pause', now, this.cfg.pauseSek);
        return [{ type: 'phase', phase: 'pause' }];
    }
  }

  chat(userId, text) { return this.votes.handleChat(userId, text); }

  snapshot(now) {
    const d = this.decision;
    return {
      phase: this.phase, auto: this.cfg.autoAbstimmung !== false,
      restSek: Math.max(0, Math.ceil((this.phaseEnd - now) / 1000)),
      dauerSek: Math.round((this.phaseEnd - this.phaseStart) / 1000),
      decision: d ? { id: d.id, titel: d.titel, frage: d.frage, optionen: d.optionen.map((o, i) => ({ key: 'ABCD'[i], label: o.label, chance: o.chance, gewinn: o.gewinn, verlust: o.verlust })) } : null,
      counts: this.votes.active ? this.votes.counts() : (this.lastResult?.counts || null),
      stimmen: this.votes.active ? this.votes.votes.size : 0,
      gemerkt: this.votes.pending.size,
      result: this.lastResult,
    };
  }
}
