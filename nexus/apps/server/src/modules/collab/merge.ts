/**
 * Dreiwege-Merge (diff3) für Wiki-Seiten: Basis = Stand, auf dem die Person weitergeschrieben hat,
 * „meine“ = ihr Entwurf, „deren“ = aktueller Serverstand. Zeilenweise (Absatz/Block), bei Zeilen-Konflikten
 * ein zweiter Versuch Wort für Wort (zwei Personen tippen am selben Satz). Reine Logik, ohne Datenbank.
 */
export interface Edit { s: number; e: number; rep: string[] } // ersetzt base[s,e) durch rep
export interface Conflict { mine: string; theirs: string; base: string }
export interface MergeResult {
  clean: boolean;
  /** Ergebnis; bei Konflikten gewinnt an der Konfliktstelle „meine“ Fassung */
  mine: string;
  /** Ergebnis; bei Konflikten gewinnt an der Konfliktstelle „deren“ Fassung */
  theirs: string;
  conflicts: Conflict[];
}

const MAX_D = 2000; // Myers: mehr Unterschiede → grobe Näherung (ganzer Mittelteil als eine Änderung)

/** Index-Paare (i in a, j in b) der gemeinsamen Elemente (Myers, O(ND)). null = zu viele Unterschiede. */
function myersMatches(a: string[], b: string[]): [number, number][] | null {
  const N = a.length, M = b.length, max = N + M;
  if (max === 0) return [];
  const off = max + 1;
  const V = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  let found = -1;
  outer: for (let d = 0; d <= max; d++) {
    if (d > MAX_D) return null;
    trace.push(V.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && V[off + k - 1] < V[off + k + 1]) ? V[off + k + 1] : V[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) { x++; y++; }
      V[off + k] = x;
      if (x >= N && y >= M) { found = d; break outer; }
    }
  }
  if (found < 0) return null;
  const out: [number, number][] = [];
  let x = N, y = M;
  for (let d = found; d > 0; d--) {
    const v = trace[d];
    const at = (kk: number) => v[kk + d + 1];
    const k = x - y;
    const pk = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
    const px = at(pk), py = px - pk;
    const sx = pk === k + 1 ? px : px + 1, sy = sx - k;
    while (x > sx && y > sy) { x--; y--; out.push([x, y]); }
    x = px; y = py;
  }
  while (x > 0 && y > 0) { x--; y--; out.push([x, y]); }
  return out.reverse();
}

/** Änderungen, die aus base → other werden. */
export function diffEdits(base: string[], other: string[]): Edit[] {
  let pre = 0;
  const lim = Math.min(base.length, other.length);
  while (pre < lim && base[pre] === other[pre]) pre++;
  let suf = 0;
  while (suf < lim - pre && base[base.length - 1 - suf] === other[other.length - 1 - suf]) suf++;
  const a = base.slice(pre, base.length - suf), b = other.slice(pre, other.length - suf);
  if (!a.length && !b.length) return [];
  const m = myersMatches(a, b);
  if (!m) return [{ s: pre, e: pre + a.length, rep: b }];
  const edits: Edit[] = [];
  let ai = 0, bi = 0;
  for (const [i, j] of [...m, [a.length, b.length] as [number, number]]) {
    if (i > ai || j > bi) edits.push({ s: pre + ai, e: pre + i, rep: b.slice(bi, j) });
    ai = i + 1; bi = j + 1;
  }
  return edits;
}

const intersects = (x: { s: number; e: number }, y: { s: number; e: number }) => (x.s < y.e && y.s < x.e) || x.s === y.s;

/** Wendet die Änderungen einer Seite auf base[s,e) an. */
function applyRange(base: string[], edits: Edit[], s: number, e: number): string[] {
  const out: string[] = [];
  let pos = s;
  for (const ed of edits) { out.push(...base.slice(pos, ed.s), ...ed.rep); pos = ed.e; }
  out.push(...base.slice(pos, e));
  return out;
}

interface Cluster { s: number; e: number; a: Edit[]; b: Edit[] }
const same = (x: string[], y: string[]) => x.length === y.length && x.every((v, i) => v === y[i]);

function merge3Tokens(base: string[], a: string[], b: string[], fallback?: (c: { base: string[]; a: string[]; b: string[] }) => string[] | null) {
  const ea = diffEdits(base, a), eb = diffEdits(base, b);
  const outMine: string[] = [], outTheirs: string[] = [];
  const conflicts: { base: string[]; mine: string[]; theirs: string[] }[] = [];
  let pos = 0, i = 0, j = 0;
  while (i < ea.length || j < eb.length) {
    const fromA = j >= eb.length || (i < ea.length && ea[i].s <= eb[j].s);
    const first = fromA ? ea[i++] : eb[j++];
    const c: Cluster = { s: first.s, e: first.e, a: fromA ? [first] : [], b: fromA ? [] : [first] };
    for (let grew = true; grew;) {
      grew = false;
      while (i < ea.length && intersects(c, ea[i])) { c.a.push(ea[i]); c.e = Math.max(c.e, ea[i].e); i++; grew = true; }
      while (j < eb.length && intersects(c, eb[j])) { c.b.push(eb[j]); c.e = Math.max(c.e, eb[j].e); j++; grew = true; }
    }
    const lead = base.slice(pos, c.s);
    outMine.push(...lead); outTheirs.push(...lead);
    pos = c.e;
    if (!c.b.length) { const r = applyRange(base, c.a, c.s, c.e); outMine.push(...r); outTheirs.push(...r); continue; }
    if (!c.a.length) { const r = applyRange(base, c.b, c.s, c.e); outMine.push(...r); outTheirs.push(...r); continue; }
    const ra = applyRange(base, c.a, c.s, c.e), rb = applyRange(base, c.b, c.s, c.e);
    if (same(ra, rb)) { outMine.push(...ra); outTheirs.push(...ra); continue; }
    const fb = fallback?.({ base: base.slice(c.s, c.e), a: ra, b: rb });
    if (fb) { outMine.push(...fb); outTheirs.push(...fb); continue; }
    conflicts.push({ base: base.slice(c.s, c.e), mine: ra, theirs: rb });
    outMine.push(...ra); outTheirs.push(...rb);
  }
  const tail = base.slice(pos);
  outMine.push(...tail); outTheirs.push(...tail);
  return { outMine, outTheirs, conflicts };
}

const words = (s: string) => s.split(/(\s+)/).filter((x) => x !== "");

/** Dreiwege-Merge von Text. */
export function merge3(base: string, mine: string, theirs: string): MergeResult {
  if (mine === theirs) return { clean: true, mine, theirs, conflicts: [] };
  if (base === mine) return { clean: true, mine: theirs, theirs, conflicts: [] };
  if (base === theirs) return { clean: true, mine, theirs: mine, conflicts: [] };
  const r = merge3Tokens(base.split("\n"), mine.split("\n"), theirs.split("\n"), (c) => {
    // Beide haben dieselbe(n) Zeile(n) verändert: Wort für Wort versuchen (nur wenn alle drei Seiten Text haben)
    if (!c.base.length || !c.a.length || !c.b.length) return null;
    const w = merge3Tokens(words(c.base.join("\n")), words(c.a.join("\n")), words(c.b.join("\n")));
    return w.conflicts.length ? null : w.outMine.join("").split("\n");
  });
  const cut = (l: string[]) => l.join("\n");
  return {
    clean: r.conflicts.length === 0,
    mine: r.outMine.join("\n"), theirs: r.outTheirs.join("\n"),
    conflicts: r.conflicts.map((c) => ({ base: cut(c.base), mine: cut(c.mine), theirs: cut(c.theirs) })),
  };
}
