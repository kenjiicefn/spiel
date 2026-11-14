// Sprech-Planer: immer nur EIN Satz gleichzeitig, Prioritäten, Warteschlange,
// Abklingzeiten, "Tüte" pro Kategorie (keine Wiederholung bevor alle dran waren)
// und Ausweich-Kategorien.

export const PRIORITY = {
  'ansage': 100, 'ergebnis': 95, 'game-over': 94, 'neue-runde': 93, 'ziel-erreicht': 92,
  'abstimmung-start': 90, 'abstimmung-ende': 89, 'abstimmung-halbzeit': 85,
  'schloss': 79, 'likes-meilenstein': 72,
  'upgrade': 70, 'geschenk-dank': 65, 'follow': 60, 'teilen': 55,
  'haus-suche': 56, 'haus-stil': 52, 'haus-keins': 52,
  'begruessung': 50, 'stichwort': 45, 'beitritt': 40, 'idle': 10,
};

// Wenn eine Kategorie keine Sätze hat → nächste probieren
export const FALLBACK = {
  'schloss': ['upgrade'],
  'teilen': ['follow'],
  'beitritt': ['begruessung'],
  'neue-runde': ['begruessung'],
  'likes-meilenstein': ['ziel-erreicht'],
  'abstimmung-halbzeit': ['abstimmung-start'],
  'stichwort-doener': ['idle'], 'stichwort-don': ['don-sero', 'idle'], 'stichwort-flughafen': ['idle'],
  'stichwort-verraeter': ['verraeter', 'idle'], 'stichwort-heinz': ['idle'], 'stichwort-hallo': ['beitritt', 'begruessung'],
  'don-sero': ['idle'], 'verraeter': ['idle'],
};

/** Basis-Kategorie für Priorität/Abklingzeit: "ansage-spiess" → "ansage", "ergebnis-x-0-gut" → "ergebnis" */
export function baseCat(cat) {
  if (cat.startsWith('ansage-')) return 'ansage';
  if (cat.startsWith('ergebnis-')) return 'ergebnis';
  if (cat.startsWith('stichwort-')) return 'stichwort';
  if (cat.startsWith('idle')) return 'idle';
  if (cat.startsWith('haus-stil')) return 'haus-stil';
  return cat;
}

function fallbacksFor(cat) {
  const out = [cat];
  if (cat.startsWith('ergebnis-')) {
    // ergebnis-<id>-<idx>-gut  →  ergebnis-gut
    const good = cat.endsWith('-gut');
    out.push(good ? 'ergebnis-gut' : 'ergebnis-schlecht');
  } else if (cat.startsWith('ansage-')) out.push('ansage');
  else if (cat.startsWith('haus-stil-')) out.push('haus-stil');
  for (const f of FALLBACK[cat] || []) out.push(f);
  return out;
}

export class SpeechPlanner {
  /**
   * @param {Array<{id,cat,text,speaker,duration,file}>} lines
   * @param {object} cfg  config.sprache
   */
  constructor(lines, cfg = {}, rng = Math.random) {
    this.cfg = { pauseZwischenSaetzenSek: 1.2, dauerredenPauseSek: [7, 14], maxWarteschlange: 6, maxAlterSek: 25, abklingSek: {}, ...cfg };
    this.rng = rng;
    this.setLines(lines);
    this.queue = [];
    this.busyUntil = 0;
    this.lastCat = {}; // base cat -> zuletzt gespielt (ms)
    this.nextIdleAt = 0;
    this.current = null;
    this.idleEnabled = true;
    this.played = 0;
  }

  setLines(lines) {
    this.byCat = {};
    for (const l of lines) if (!l.off) (this.byCat[l.cat] ||= []).push(l); // abgeschaltete Sätze ("off") werden nie gesprochen
    this.bags = {};
    this.lastLine = {};
  }

  hasCat(cat) { return !!(this.byCat[cat] && this.byCat[cat].length); }

  resolveCat(cat) { return fallbacksFor(cat).find(c => this.hasCat(c)) || null; }

  /** nächsten Satz aus der Tüte (keine Wiederholung, bevor alle dran waren) */
  draw(cat) {
    const pool = this.byCat[cat];
    if (!pool || !pool.length) return null;
    let bag = this.bags[cat];
    if (!bag || !bag.length) {
      bag = pool.slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      // nicht denselben Satz zweimal direkt hintereinander (Tüten-Grenze)
      if (bag.length > 1 && bag[bag.length - 1].id === this.lastLine[cat]) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      this.bags[cat] = bag;
    }
    const line = bag.pop();
    this.lastLine[cat] = line.id;
    return line;
  }

  /** Satz anfordern. Namen werden gesammelt, wenn die Kategorie schon wartet. */
  request(cat, ctx = {}, now = Date.now()) {
    const base = baseCat(cat);
    const prio = ctx.prio ?? PRIORITY[base] ?? 30;
    const cd = (this.cfg.abklingSek[base] ?? 0) * 1000;
    const existing = this.queue.find(q => q.cat === cat);
    if (existing) {
      if (ctx.name && !existing.names.includes(ctx.name)) existing.names.push(ctx.name);
      return false;
    }
    if (cd && this.lastCat[base] != null && now - this.lastCat[base] < cd && prio < 80) return false;
    if (!this.resolveCat(cat)) return false;
    this.queue.push({ cat, base, prio, names: ctx.name ? [ctx.name] : [], t: now });
    this.queue.sort((a, b) => b.prio - a.prio || a.t - b.t);
    while (this.queue.length > this.cfg.maxWarteschlange) this.queue.pop(); // niedrigste Priorität fliegt
    return true;
  }

  clearBelow(prio) { this.queue = this.queue.filter(q => q.prio >= prio); }

  isBusy(now = Date.now()) { return now < this.busyUntil; }

  /** Gibt den nächsten zu spielenden Satz zurück oder null. */
  tick(now = Date.now()) {
    if (this.isBusy(now)) return null;
    if (this.current) { this.current = null; this.nextIdleAt = now + this.idleGap(); }
    // alte, unwichtige Einträge verwerfen
    const maxAge = this.cfg.maxAlterSek * 1000;
    this.queue = this.queue.filter(q => q.prio >= 85 || now - q.t <= maxAge);
    let item = this.queue.shift();
    if (!item && this.idleEnabled && now >= this.nextIdleAt) {
      // Dauerreden: meist "idle", manchmal Don Sero / Verräter
      const mix = this.cfg.idleMix || ['idle', 'idle', 'idle', 'idle', 'don-sero', 'verraeter'];
      item = { cat: mix[Math.floor(this.rng() * mix.length)], base: 'idle', prio: 10, names: [] };
    }
    if (!item) return null;
    const cat = this.resolveCat(item.cat);
    if (!cat) return null;
    const line = this.draw(cat);
    if (!line) return null;
    this.lastCat[item.base] = now;
    const dur = Math.max(0.5, line.duration || estimateDuration(line.text));
    this.busyUntil = now + (dur + this.cfg.pauseZwischenSaetzenSek) * 1000;
    this.current = { line, names: item.names, cat: item.cat, until: this.busyUntil };
    this.played++;
    return this.current;
  }

  idleGap() {
    const [a, b] = this.cfg.dauerredenPauseSek;
    return (a + this.rng() * (b - a)) * 1000;
  }
}

export function estimateDuration(text) {
  return Math.max(1.2, String(text || '').replace(/<[^>]+>/g, '').length / 14 + 0.4);
}
