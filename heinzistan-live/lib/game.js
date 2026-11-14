// Spiellogik Heinzistan – ohne Netzwerk, ohne Zeitgeber, voll testbar.
// Jede Aktion gibt eine Liste von "Effekten" zurück, die der Server ans Overlay
// schickt bzw. an den Sprech-Planer weitergibt ({type:'say', cat, name}).

import { HOUSE_STYLES, STYLE_PUBLIC, parseHouseStyle, isWhereHouse } from './houses.js';

export const METERS = ['hunger', 'chaos', 'don'];
export const METER_INFO = {
  hunger: { label: 'Dönerhunger', icon: '🥙' },
  chaos: { label: 'Chaos', icon: '🌪️' },
  don: { label: 'Don-Sero-Macht', icon: '🎩' },
};

const LUCKY = [
  { text: 'Bauer Heinz findet Geld unterm Traktor!', geld: 200, wirkung: { chaos: -5 } },
  { text: 'Emmas Huhn legt ein goldenes Ei!', geld: 300, wirkung: {} },
  { text: 'Juri verteilt Gratis-Döner!', geld: 100, wirkung: { hunger: -25 } },
  { text: 'Don Sero rutscht auf einer Soße aus!', geld: 150, wirkung: { don: -15 } },
  { text: 'Regenbogen über Heinzistan. Alle sind gut drauf!', geld: 100, wirkung: { chaos: -15 } },
];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function cleanName(raw, cfg) {
  let s = String(raw ?? '').normalize('NFKC')
    .replace(/[​-‏‪-‮⁠-⁤﻿­]/g, '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const low = s.toLowerCase();
  if (!s || (cfg.sperrliste || []).some(w => low.includes(w))) s = 'Einwohner';
  const max = cfg.haus?.maxNamensLaenge ?? 14;
  const chars = Array.from(s); // Emojis zählen als ein Zeichen
  if (chars.length > max) s = chars.slice(0, max - 1).join('').trimEnd() + '…';
  return s;
}

export function newState(cfg) {
  return {
    tag: cfg.start.tag,
    runde: 1,
    einwohner: cfg.start.einwohner,
    kasse: cfg.start.kasse,
    likes: 0,
    likesNaechstesEvent: (cfg.likesFuerMeilenstein ?? cfg.likesFuerGluecksEvent ?? 1000),
    meters: { ...cfg.stimmung.start },
    zielIndex: 0,
    gebaut: [],
    users: {},
    nextSlot: 0,
    konto: [],
    gameOvers: 0,
    entschieden: [],
    likeZielIndex: 0,
    likesSeitZiel: 0,
    einnahmen: { likes: 0, follow: 0, share: 0, gift: 0 },
    likeBuf: 0,
    v2: true,
  };
}

export class Game {
  constructor(cfg, state = null, rng = Math.random) {
    this.cfg = cfg;
    this.s = state || newState(cfg);
    // alte Spielstände (6 Stufen, ohne Baupunkte) auf 10 Stufen umstellen
    if (!this.s.v2) {
      const map = [0, 1, 3, 5, 7, 9];
      for (const u of Object.values(this.s.users || {})) {
        if (u.points == null) { u.level = map[u.level] ?? u.level; u.points = cfg.haus.punkteFuerStufe[u.level] || 0; }
      }
      this.s.v2 = true;
    }
    this.s.einnahmen ??= { likes: 0, follow: 0, share: 0, gift: 0 };
    this.s.likeBuf ??= 0;
    this.rng = rng;
    this.likeStep = cfg.likesFuerMeilenstein ?? cfg.likesFuerGluecksEvent ?? 1000;
    this.dirty = true;
  }

  // ---------- Hilfen ----------
  /**
   * Stufe aus Baupunkten. Baupunkte gibt es NUR fürs Mitmachen (Abstimmen, Liken, Teilen),
   * nie für Geschenke. Folgen = sofort eine Holzhütte (Stufe 1). Ohne beides bleibt es beim Zelt.
   */
  levelFor(x) {
    const th = this.cfg.haus.punkteFuerStufe;
    let lvl = 0;
    for (let i = 2; i < th.length; i++) if ((x.points || 0) >= th[i]) lvl = i;
    return Math.max(lvl, x.followed ? 1 : 0);
  }

  /** Baupunkte gutschreiben → Stufe neu berechnen → (optional) Spotlight fürs Overlay */
  addPoints(x, pts, reason, spot = true) {
    x.points = (x.points || 0) + pts;
    const before = x.level;
    const fx = this.setLevel(x, this.levelFor(x), reason);
    // Spotlight nur bei Follow oder neuer Stufe – nicht bei jedem Like / jeder Stimme
    if (spot && !x.hidden && (reason === 'follow' || x.level > before)) fx.push({ type: 'spot', user: this.pub(x), from: before, plus: pts, reason, geld: reason === 'follow' ? this.cfg.geld.follow : 0 });
    this.dirty = true;
    return fx;
  }

  log(text, betrag = 0) {
    this.s.konto.unshift({ t: Date.now(), text, betrag });
    if (this.s.konto.length > 30) this.s.konto.length = 30;
  }

  user(u) {
    if (!u || !u.id) return null;
    const id = String(u.id);
    let x = this.s.users[id];
    if (!x) {
      x = this.s.users[id] = { id, name: cleanName(u.name, this.cfg), level: 0, points: 0, slot: null, likes: 0, followed: false, first: Date.now(), last: Date.now(), hidden: false };
    } else if (u.name) {
      const n = cleanName(u.name, this.cfg);
      if (n !== 'Einwohner' || x.name === 'Einwohner') x.name = n;
    }
    x.last = Date.now();
    if (u.avatar) x.avatar = u.avatar; // nur im Speicher, wird beim Speichern entfernt
    return x;
  }

  /** quelle: 'follow' | 'share' | 'gift' → wird im Konto als Einnahme-Quelle mitgezählt */
  addMoney(amount, text, quelle = null) {
    if (!amount) return [];
    if (quelle && amount > 0) this.s.einnahmen[quelle] = (this.s.einnahmen[quelle] || 0) + amount;
    this.s.kasse = Math.max(0, Math.round(this.s.kasse + amount));
    if (text) this.log(text, amount);
    this.dirty = true;
    return this.checkGoals();
  }

  changeMeters(delta) {
    for (const k of METERS) if (delta && delta[k]) this.s.meters[k] = clamp(this.s.meters[k] + delta[k], 0, 100);
    this.dirty = true;
  }

  /** Haus-Stufe neu setzen; Stufen sinken nie. Gibt Effekte zurück. */
  setLevel(x, lvl, reason) {
    const fx = [];
    if (lvl <= x.level) return fx;
    const old = x.level;
    x.level = lvl;
    if (lvl >= 1 && x.slot == null) x.slot = this.s.nextSlot++;
    fx.push({ type: old === 0 && lvl >= 1 ? 'houseNew' : 'houseUp', user: this.pub(x), from: old, to: lvl, reason });
    const top = this.cfg.haus.stufen.length - 1;
    if (lvl >= 4 && lvl < top) fx.push({ type: 'say', cat: 'upgrade', name: x.name });
    if (lvl === top && old < top) fx.push({ type: 'say', cat: 'schloss', name: x.name });
    this.dirty = true;
    return fx;
  }

  pub(x) {
    const th = this.cfg.haus.punkteFuerStufe, names = this.cfg.haus.stufen;
    const nxt = x.level + 1 < th.length ? x.level + 1 : null;
    return { id: x.id, name: x.name, level: x.level, levelName: names[x.level], slot: x.slot, points: x.points || 0, followed: x.followed, style: x.style || 'standard',
      next: nxt == null ? null : { name: names[nxt], rest: Math.max(0, th[nxt] - (x.points || 0)) }, avatar: x.avatar };
  }

  // ---------- Ereignisse ----------
  seen(u, kind = 'chat') {
    const isNew = !this.s.users[String(u?.id)];
    const x = this.user(u);
    if (!x) return [];
    const fx = [];
    if (isNew && !x.hidden) {
      if (kind !== 'join' || this.cfg.haus.zeltBeiBeitritt) fx.push({ type: 'tent', user: this.pub(x) });
    }
    if (kind === 'join') fx.push({ type: 'say', cat: 'beitritt', name: x.name, low: true });
    return fx;
  }

  follow(u) {
    const x = this.user(u);
    if (!x) return [];
    const fx = [];
    if (x.followed) return fx; // doppelte Follows zählen nicht doppelt
    x.followed = true;
    this.s.einwohner += this.cfg.einwohnerProFollow;
    fx.push(...this.addMoney(this.cfg.geld.follow, `${x.name} folgt`, 'follow'));
    this.changeMeters({ don: -this.cfg.stimmung.followSenktDon });
    fx.push(...this.addPoints(x, this.cfg.haus.punkte.follow, 'follow'));
    fx.push({ type: 'toast', kind: 'follow', text: `${x.name} ist eingezogen!`, sub: '' });
    fx.push({ type: 'say', cat: 'follow', name: x.name });
    return fx;
  }

  share(u) {
    const x = this.user(u);
    if (!x) return [];
    // Teilen zählt pro Zuschauer nur alle paar Minuten (sonst lässt sich die Kasse mit Dauer-Teilen fluten)
    const now = Date.now(), cd = (this.cfg.teilenAbklingSek ?? 300) * 1000;
    if (x.lastShare && now - x.lastShare < cd) return [];
    x.lastShare = now;
    const fx = this.addMoney(this.cfg.geld.share, `${x.name} teilt Heinzistan`, 'share');
    fx.push(...this.addPoints(x, this.cfg.haus.punkte.teilen || 0, 'teilen'));
    fx.push({ type: 'toast', kind: 'share', text: `${x.name} teilt Heinzistan!`, sub: '' });
    fx.push({ type: 'say', cat: 'teilen', name: x.name });
    return fx;
  }

  like(u, count = 1) {
    const x = this.user(u);
    count = Math.max(0, Math.floor(count || 0));
    if (!count) return [];
    const fx = [];
    if (x) {
      if (x.level === 0 && x.likes === 0) fx.push({ type: 'tent', user: this.pub(x) });
      // 1 Baupunkt je X Likes (Standard 25)
      const per = this.cfg.haus.punkte.likesProPunkt || 0;
      const pts = per > 0 ? Math.floor((x.likes + count) / per) - Math.floor(x.likes / per) : 0;
      x.likes += count;
      fx.push(...this.addPoints(x, pts, 'likes'));
    }
    this.s.likes += count;
    this.s.kasse += count * this.cfg.geld.like;
    this.s.einnahmen.likes += count * this.cfg.geld.like;
    // Im Kontoauszug gebündelt: je 50 Likes eine Buchung
    this.s.likeBuf += count;
    while (this.s.likeBuf >= 50) { this.s.likeBuf -= 50; this.log('❤ 50 Likes', 50 * this.cfg.geld.like); }
    this.dirty = true;
    fx.push(...this.checkGoals());
    fx.push(...this.checkLikeGoals());
    while (this.s.likes >= this.s.likesNaechstesEvent) {
      this.s.likesNaechstesEvent += this.likeStep;
      fx.push(...this.luckyEvent());
    }
    return fx;
  }

  luckyEvent() {
    const ev = LUCKY[Math.floor(this.rng() * LUCKY.length)];
    this.changeMeters(ev.wirkung);
    const fx = this.addMoney(ev.geld, 'Like-Meilenstein: ' + ev.text);
    fx.unshift({ type: 'lucky', text: ev.text, geld: ev.geld, likes: this.s.likesNaechstesEvent - this.likeStep });
    fx.push({ type: 'say', cat: 'likes-meilenstein' });
    return fx;
  }

  /**
   * Geschenk: NUR ein Dankeschön. Bewusst ohne Gegenleistung –
   * kein Geld für die Kasse, kein Hauswachstum, keine Rangliste, kein Wert, kein Geschenk-Name im Bild.
   * (TikTok wertet „Geschenk = Belohnung“ und Dauer-Hinweise darauf als Betteln um Geschenke.)
   */
  gift(u, giftName = null) {
    const x = this.user(u);
    if (!x || x.hidden) return [];
    const gc = this.cfg.geschenk || {};
    const fx = [];
    // Fester Betrag je Geschenk (im Panel einstellbar, 0 = aus) – nie nach Wert oder Anzahl
    if (gc.bonusSpielgeld > 0) fx.push(...this.addMoney(gc.bonusSpielgeld, `${x.name}: Geschenk`, 'gift'));
    if (gc.baupunkte > 0) fx.push(...this.addPoints(x, gc.baupunkte, 'dank', false));
    const now = Date.now(), cd = (gc.dankAbklingSek ?? 15) * 1000;
    if (x.lastThanks && now - x.lastThanks < cd) return fx; // Serien-Geschenke: ein Dank reicht
    x.lastThanks = now;
    fx.unshift({ type: 'thanks', user: this.pub(x), gross: !!gc.grosserDank, was: gc.nameZeigen && giftName ? String(giftName).slice(0, 30) : null });
    fx.push({ type: 'say', cat: 'geschenk-dank', name: x.name });
    return fx;
  }

  /** Chat-Wünsche: "wo ist mein Haus?" und "ich will ein Militärhaus" */
  chatWish(u, text) {
    const x = this.user(u);
    if (!x || x.hidden) return [];
    const now = Date.now();
    if (x.lastWish && now - x.lastWish < 15000) return [];
    if (isWhereHouse(text)) {
      x.lastWish = now;
      if (x.level >= 1 && x.slot != null) return [{ type: 'locate', user: this.pub(x) }, { type: 'say', cat: 'haus-suche', name: x.name }];
      return [{ type: 'toast', kind: 'top', text: `${x.name}: noch kein Haus`, sub: '➕ Folgen = Haus' }, { type: 'say', cat: 'haus-keins', name: x.name }];
    }
    const key = parseHouseStyle(text);
    if (!key || (x.style || 'standard') === key) return [];
    x.lastWish = now;
    x.style = key;
    this.dirty = true;
    const st = HOUSE_STYLES[key];
    if (x.level >= 1) return [{ type: 'houseUp', user: this.pub(x), from: x.level, to: x.level, reason: 'stil' }, { type: 'toast', kind: 'top', text: `${x.name}: ${st.name}`, sub: st.icon }, { type: 'say', cat: 'haus-stil-' + key, name: x.name }];
    return [{ type: 'toast', kind: 'top', text: `${x.name}: ${st.name} ist vorgemerkt`, sub: '➕ Folgen' }];
  }

  /** Nach einer Abstimmung: Baupunkte für alle, die abgestimmt haben; die Stimmung im Dorf steigt. */
  voted(userIds) {
    const fx = [];
    const pts = this.cfg.haus.punkte.abstimmen || 0;
    let n = 0, neu = 0, ausgebaut = 0;
    const zeigen = []; // ein paar Beispiele bekommen danach eine große Bau-Animation
    for (const id of userIds) {
      const x = this.s.users[String(id)];
      if (!x) continue;
      n++;
      if (!pts) continue;
      const before = x.level;
      fx.push(...this.addPoints(x, pts, 'vote', false));
      if (x.level > before && !x.hidden) {
        before === 0 ? neu++ : ausgebaut++;
        if (zeigen.length < 2) zeigen.push({ type: 'spot', user: this.pub(x), from: before, plus: pts, reason: 'vote', geld: 0, later: true });
      }
    }
    if (neu || ausgebaut) fx.push({ type: 'built', neu, ausgebaut }, ...zeigen);
    const h = this.cfg.stimmung.abstimmenSenktHunger;
    if (h && n) this.changeMeters({ hunger: -Math.min(h.max ?? 8, n * (h.proStimme ?? 0.5)) });
    return fx;
  }

  // ---------- Ziele ----------
  currentGoal() { return this.cfg.ziele[this.s.zielIndex] || null; }

  currentLikeGoal() { return (this.cfg.likeZiele || [])[this.s.likeZielIndex || 0] || null; }

  /** Like-Ziele: alle X Likes (seit dem letzten Like-Gebäude) entsteht ein neues Gebäude */
  checkLikeGoals() {
    const fx = [];
    this.s.likeZielIndex ??= 0;
    this.s.likesSeitZiel ??= 0;
    let g;
    while ((g = this.currentLikeGoal()) && this.s.likes - this.s.likesSeitZiel >= g.likes) {
      this.s.likesSeitZiel += g.likes;
      this.s.likeZielIndex++;
      this.s.gebaut.push(g.id);
      this.log(`Durch Likes gebaut: ${g.name}`, 0);
      this.changeMeters({ chaos: -10 });
      fx.push({ type: 'goal', ziel: { ...g, kosten: g.likes }, durchLikes: true });
      fx.push({ type: 'say', cat: 'ziel-erreicht' });
    }
    return fx;
  }

  checkGoals() {
    const fx = [];
    let g;
    while ((g = this.currentGoal()) && this.s.kasse >= g.kosten) {
      this.s.kasse -= g.kosten;
      this.s.gebaut.push(g.id);
      this.s.zielIndex++;
      this.log(`Gebaut: ${g.name}`, -g.kosten);
      this.changeMeters({ chaos: -15 });
      fx.push({ type: 'goal', ziel: g });
      fx.push({ type: 'say', cat: 'ziel-erreicht' });
    }
    return fx;
  }

  // ---------- Stimmung / Zeit ----------
  /** einmal pro Sekunde aufrufen; secs = laufende Sekunde (für Anstieg) */
  tickMeters(secs) {
    const every = this.cfg.stimmung.anstiegAlleSek;
    for (const k of METERS) if (every[k] > 0 && secs > 0 && secs % every[k] === 0) this.changeMeters({ [k]: 1 });
    return this.checkGameOver();
  }

  checkGameOver(reasonKasse = false) {
    const full = METERS.find(k => this.s.meters[k] >= 100);
    if (!full && !(reasonKasse && this.s.kasse <= 0)) return [];
    const reason = full ? full : 'kasse';
    return this.gameOver(reason);
  }

  gameOver(reason) {
    const fx = [{ type: 'gameover', reason, tag: this.s.tag }];
    fx.push({ type: 'say', cat: 'game-over' });
    this.s.gameOvers++;
    this.s.tag++;
    this.s.runde++;
    this.s.meters = { ...this.cfg.stimmung.start };
    if (this.s.kasse < this.cfg.start.kasseNachGameOver) this.s.kasse = this.cfg.start.kasseNachGameOver;
    this.log(`Game Over (${reason}) – neuer Tag ${this.s.tag}`, 0);
    fx.push({ type: 'newround', tag: this.s.tag });
    fx.push({ type: 'say', cat: 'neue-runde' });
    this.dirty = true;
    return fx;
  }

  // ---------- Entscheidungen ----------
  applyDecision(decision, idx) {
    const opt = decision.optionen[idx];
    const success = this.rng() < opt.chance;
    let fx = [];
    let amount;
    if (success) {
      amount = opt.gewinn || 0;
      this.changeMeters(opt.wirkung);
      if (amount) fx.push(...this.addMoney(amount, `${decision.titel}: ${opt.label} ✔`));
      else this.log(`${decision.titel}: ${opt.label} ✔`, 0);
    } else {
      amount = -(opt.verlust || 0);
      this.changeMeters(opt.wirkungFail);
      if (amount) fx.push(...this.addMoney(amount, `${decision.titel}: ${opt.label} ✘`));
      else this.log(`${decision.titel}: ${opt.label} ✘`, 0);
    }
    this.s.entschieden.push(decision.id);
    if (this.s.entschieden.length > 50) this.s.entschieden.shift();
    const result = { decisionId: decision.id, idx, label: opt.label, success, amount, text: success ? opt.text : opt.textFail };
    fx.unshift({ type: 'result', ...result });
    fx.push({ type: 'say', cat: `ergebnis-${decision.id}-${idx}-${success ? 'gut' : 'schlecht'}` });
    fx.push(...this.checkGameOver(true));
    return { result, fx };
  }

  // ---------- Ansichten ----------
  houses() {
    const all = Object.values(this.s.users).filter(u => u.level >= 1 && !u.hidden);
    const max = this.cfg.haus.maxGezeichneteHaeuser;
    let drawn = all;
    if (all.length > max) {
      const big = all.filter(u => u.level >= this.cfg.haus.grossAbStufe);
      const rest = all.filter(u => u.level < 4).sort((a, b) => b.last - a.last).slice(0, Math.max(0, max - big.length));
      drawn = big.concat(rest);
    }
    const named = new Set(all.slice().sort((a, b) => b.last - a.last).slice(0, this.cfg.haus.sichtbareNamen).map(u => u.id));
    for (const u of all) if (u.level >= this.cfg.haus.grossAbStufe) named.add(u.id);
    return {
      list: drawn.map(u => ({ id: u.id, name: u.name, level: u.level, slot: u.slot, style: u.style || 'standard', label: named.has(u.id), top: false })),
      weitere: all.length - drawn.length,
      gesamt: all.length,
    };
  }

  tents() {
    return Object.values(this.s.users).filter(u => u.level === 0 && !u.hidden).sort((a, b) => b.first - a.first)
      .slice(0, this.cfg.haus.maxZelte).map(u => ({ id: u.id, name: u.name }));
  }

  hideUser(idOrName) {
    const key = String(idOrName).toLowerCase();
    const u = this.s.users[idOrName] || Object.values(this.s.users).find(x => x.name.toLowerCase() === key);
    if (!u) return false;
    u.hidden = true;
    this.dirty = true;
    return true;
  }

  snapshot() {
    const g = this.currentGoal();
    return {
      tag: this.s.tag, runde: this.s.runde, einwohner: this.s.einwohner, kasse: this.s.kasse,
      likes: this.s.likes, likesNaechstesEvent: this.s.likesNaechstesEvent, likesSchritt: this.likeStep,
      meters: this.s.meters, ziel: g ? { ...g, vorher: this.cfg.ziele[this.s.zielIndex - 1]?.kosten ?? 0 } : null,
      likeZiel: this.currentLikeGoal() ? { ...this.currentLikeGoal(), stand: this.s.likes - (this.s.likesSeitZiel || 0) } : null,
      haeuser: Object.values(this.s.users).filter(u => u.level >= 1 && !u.hidden).length,
      folgeHinweis: this.cfg.folgeHinweis,
      geld: this.cfg.geld,
      stufen: this.cfg.haus.stufen.map((name, i) => ({ name, ab: this.cfg.haus.punkteFuerStufe[i] })),
      groessteHaeuser: Object.values(this.s.users).filter(u => u.level >= 1 && !u.hidden).sort((a, b) => b.level - a.level || (b.points || 0) - (a.points || 0) || a.first - b.first).slice(0, 5)
        .map(u => ({ id: u.id, name: u.name, level: u.level, levelName: this.cfg.haus.stufen[u.level], points: u.points || 0 })),
      laufband: this.cfg.laufband || [], laufbandWechselSek: this.cfg.laufbandWechselSek ?? 8,
      likeInfo: Object.fromEntries((this.cfg.likeZiele || []).map(z => [z.id, { name: z.name, icon: z.icon }])),
      gebaut: this.s.gebaut, punkte: this.cfg.haus.punkte, konto: this.s.konto.slice(0, 4), stile: STYLE_PUBLIC,
      quellen: [['likes', '❤', 'Likes'], ['follow', '➕', 'Follower'], ['share', '📣', 'Teilen'], ['gift', '🎁', 'Geschenke']].map(([key, icon, label]) => ({ key, icon, label, summe: this.s.einnahmen[key] || 0 })),
    };
  }

  serialize() {
    const users = {};
    for (const [k, u] of Object.entries(this.s.users)) { const { avatar, coins, ...rest } = u; users[k] = rest; } // Geschenk-Werte werden nicht gespeichert
    return JSON.stringify({ ...this.s, users }, null, 1);
  }
}
