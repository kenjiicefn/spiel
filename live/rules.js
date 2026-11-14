'use strict';
// Regel-Prüfung (TikTok LIVE): Das Overlay darf nie zu Geschenken, Spenden oder echtem Geld auffordern.
// Dieses Modul enthält die Sperrliste, die Whitelist und den Lint ("npm run lint:rules"), den auch das Steuer-Panel als "Regel-Check" zeigt.
// WICHTIG: Dieser Lint prüft Texte, die im Bild landen können. Er ersetzt NICHT das Gegenlesen der TikTok-Regeln (siehe ../REGELN-TIKTOK.md).
const fs = require('fs');
const path = require('path');

// ---------- Sperrliste (verbotene Muster) ----------
// Geschenk-/Spenden-Wörter. "Rose" nur als eigenes Wort (nicht in "Prosecco" o. ä.).
const FORBIDDEN = new RegExp([
  'geschenk', 'schenk', '(^|[^a-zäöüß])rosen?([^a-zäöüß]|$)', 'diamant', 'm(ü|ue)nze', 'coin', 'gift', '(^|[^a-zäöüß])spend', 'donat', 'l(ö|oe)we', 'universum',
  // "echtes Geld" ist nur in der Verneinung erlaubt ("KEIN ECHTES GELD")
  '(?<!kein )(?<!keine )(?<!nicht )(?<!nie )(?<!ohne )echt(es|em|en|e)?\\s+geld', 'trinkgeld', 'paypal',
  'unterstütz[^.!?\\n]{0,60}(geld|euro|€)', '(geld|euro|€)[^.!?\\n]{0,60}unterstütz'
].join('|'), 'i');
// Glücksspiel-/Gewinnspiel-Muster (TikTok verbietet Zufalls-/Glücksspiel-Mechaniken mit Einsatz; hier konservativ ganz vermieden)
const GAMBLING = /lotto|lotter|verlos|jackpot|rubbel|gl(ü|ue)cksspiel|gewinnspiel|gl(ü|ue)cks-?(event|pilz)|lucky|wettschein|casino|einsatz|% ?chance|chance:? ?\d/i;
// Kategorien der Sprachbank, in denen Dank nach einem Geschenk vorkommen darf (Dank ist kein Aufruf)
const DANK_CATS = ['gift_small', 'gift_big', 'gift_huge', 'rose'];
// Dank-Sätze dürfen nichts versprechen und keinen Wert nennen
const DANK_BAD = /euro|€|spielgeld|dafür|dafuer|bekommst|gehalt|teuer|konto|hilft|bleib|nächste|naechste|mehr\b|wert|preis|gewinn|rabatt|belohn/i;
// Kategorien, die nie gespielt werden dürfen (zusätzlich zum "off"-Flag in lines.json)
const BLOCKED_CATS = ['cta_gift', 'mama_gift', 'topdonor_new'];
// Whitelist technischer Schlüssel in Quelltexten (keine sichtbaren Texte): exakt diese Zeichenketten dürfen vorkommen
const TECH_WHITELIST = {
  'game.js': ['gift_small', 'gift_big', 'gift_huge', 'rose'],          // Namen der Dank-Kategorien in der Sprachbank
  'speech.js': ['gift_small', 'gift_big', 'gift_huge', 'rose'],
  'fx.js': ['coin', 'coins'],            // CSS-Klasse / Animationsname der fallenden Punkte (gelbe Kreise), kein Text
  'events.js': ['coin', 'coins'],        // Schlüsselwörter für Animation/Ton in events.json und die Mini-Spiel-Art "coin" (Kopf oder Zahl), kein Text
  'store.js': ['giftFx', 'giftsGiveMoney', 'giftMessages', 'giftBonusEuro', 'dankProEinheit', 'dankMax']   // Schlüssel in config.json (müssen so heißen), kein Text
};

const find = text => { const m = FORBIDDEN.exec(String(text == null ? '' : text)); return m ? m[0].trim() : null; };
const findGamble = text => { const m = GAMBLING.exec(String(text == null ? '' : text)); return m ? m[0].trim() : null; };
const isDankCat = c => DANK_CATS.includes(c);

// ---------- Hilfen zum Lesen der Quelltexte ----------
const read = (dir, f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { return null; } };
const readJson = (dir, f) => { const s = read(dir, f); if (s == null) return null; try { return JSON.parse(s); } catch (e) { return null; } };

// Zeichenketten eines JS-Quelltexts (ohne Kommentare und ohne Regex-Literale)
function jsStrings(src) {
  const out = []; let i = 0, line = 1; const n = src.length;
  let prev = '';                                   // letztes bedeutsames Zeichen (für Regex-Erkennung)
  const REGEX_AFTER = '(,=:[!&|?{};+-*%<>~^';
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === '\'' || c === '"' || c === '`') {
      const q = c; let j = i + 1, s = '', startLine = line;
      while (j < n && src[j] !== q) {
        if (src[j] === '\\') { s += src[j + 1]; j += 2; continue; }
        if (q === '`' && src[j] === '$' && src[j + 1] === '{') {   // Ausdruck im Template: Zeichenketten darin werden eigenständig gelesen
          let depth = 1, k = j + 2; const st = k;
          while (k < n && depth) { if (src[k] === '{') depth++; else if (src[k] === '}') depth--; k++; }
          for (const e of jsStrings(src.slice(st, k - 1))) out.push({ text: e.text, line: startLine });
          s += ' '; j = k; continue;
        }
        if (src[j] === '\n') { if (q !== '`') break; line++; }
        s += src[j]; j++;
      }
      out.push({ text: s, line: startLine }); i = j + 1; prev = q; continue;
    }
    if (c === '/' && (prev === '' || REGEX_AFTER.includes(prev) || /\b(return|typeof|case)$/.test(src.slice(Math.max(0, i - 8), i).trimEnd()))) {   // Regex-Literal überspringen
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n') { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '/' && !cls) break; j++; }
      i = j + 1; while (/[a-z]/i.test(src[i] || '')) i++; prev = ')'; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}
// HTML in prüfbare Stücke zerlegen: sichtbarer Text und Attributwerte (ohne Skripte, Stile, Kommentare)
function htmlText(src) {
  const clean = src.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  const out = clean.split(/<[^>]*>/).map(x => x.trim()).filter(Boolean);
  clean.replace(/\s([a-z-]+)="([^"]*)"/gi, (m, k, v) => { if (v.trim()) out.push(v); return m; });
  return out;
}
function cssStrings(src) { const out = []; src.replace(/content:\s*"([^"]*)"/g, (m, s) => { out.push(s); return m; }); return out; }

function walkStrings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach(x => walkStrings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach(x => walkStrings(x, out));
  return out;
}

// ---------- Der Lint ----------
function lint(dir = __dirname) {
  const checks = []; const findings = [];
  const add = (id, label, items) => {
    const bad = items.filter(x => x.bad);
    checks.push({ id, label, ok: bad.length === 0, checked: items.length, problems: bad.length });
    for (const b of bad) findings.push({ check: id, where: b.where, text: String(b.text).slice(0, 90), match: b.match });
  };
  const scan = (where, texts, gamble) => texts.map(t => { const m = find(t) || (gamble ? findGamble(t) : null); return { where, text: t, bad: !!m, match: m }; });
  const wl = (file, texts) => texts.filter(t => !(TECH_WHITELIST[file] || []).includes(String(t.text !== undefined ? t.text : t).trim()));

  // 1) Overlay und Panel (HTML, CSS, Skripte im Browser)
  const ui = [];
  for (const f of ['public/overlay.html', 'public/panel.html']) { const s = read(dir, f); if (s != null) ui.push(...scan(f, htmlText(s), true)); }
  for (const f of ['public/overlay.css', 'public/panel.css']) { const s = read(dir, f); if (s != null) ui.push(...scan(f, cssStrings(s), true)); }
  for (const f of ['public/overlay.js', 'public/fx.js', 'public/panel.js', 'public/icons.js']) {
    const s = read(dir, f); if (s == null) continue;
    const base = path.basename(f);
    for (const e of wl(base, jsStrings(s))) { const m = find(e.text) || findGamble(e.text); ui.push({ where: f + ':' + e.line, text: e.text, bad: !!m, match: m }); }
  }
  add('overlay', 'Overlay und Panel: keine Geschenk-, Spenden- oder Glücksspiel-Wörter', ui);

  // 2) Texte der Server-Module, die im Bild landen können
  const srv = [];
  for (const f of ['game.js', 'events.js', 'speech.js', 'panel.js', 'store.js', 'audience.js']) {
    const s = read(dir, f); if (s == null) continue;
    for (const e of wl(f, jsStrings(s))) { const m = find(e.text) || findGamble(e.text); srv.push({ where: f + ':' + e.line, text: e.text, bad: !!m, match: m }); }
  }
  add('server', 'Server-Texte (game, events, speech, panel): sauber', srv);

  // 3) Definitionen
  const defs = [];
  const ev = readJson(dir, 'events.json') || []; for (const e of ev) defs.push(...scan('events.json:' + e.id, [e.title, e.text], true));
  const ch = readJson(dir, 'challenges.json') || []; for (const e of ch) defs.push(...scan('challenges.json:' + e.id, [e.title, e.hint], true));
  const mg = readJson(dir, 'minigames.json') || []; for (const e of mg) defs.push(...scan('minigames.json:' + e.id, [e.title, e.prompt, ...walkStrings(e.words || []), ...walkStrings(e.items || [])], true));
  const gl = readJson(dir, 'goals.json') || []; for (const e of gl) defs.push(...scan('goals.json:' + e.id, [e.name], true));
  const dc = readJson(dir, 'decisions.json') || []; dc.forEach((d, i) => { if (!d.off) defs.push(...scan('decisions.json:' + (i + 1), [d.title, d.a && d.a.label, d.b && d.b.label], true)); });
  const tx = readJson(dir, 'texts.json'); if (tx) defs.push(...scan('texts.json', walkStrings(tx), true));
  add('defs', 'Events, Challenges, Mini-Spiele, Ziele, Entscheidungen, Hinweistexte: sauber', defs);

  // 4) Sprachbank: aktive Sätze
  const bank = readJson(dir, 'public/clips/lines.json') || {};
  const lines = []; let off = 0, active = 0, dankChecked = 0;
  for (const [cat, arr] of Object.entries(bank)) {
    for (const [i, x] of (arr || []).entries()) {
      if (x.off || BLOCKED_CATS.includes(cat)) { off++; continue; }
      active++;
      if (isDankCat(cat)) continue;
      const m = find(x.text) || findGamble(x.text);
      lines.push({ where: `lines.json:${cat}[${i}]`, text: x.text, bad: !!m, match: m });
    }
  }
  add('lines', `Sprachbank: aktive Sätze sauber (${active} aktiv, ${off} deaktiviert)`, lines);

  // 5) Dank-Sätze: nur Dank, kein Versprechen, kein Wert
  const dank = [];
  for (const cat of DANK_CATS) for (const [i, x] of (bank[cat] || []).entries()) { if (x.off) continue; dankChecked++; const m = DANK_BAD.exec(x.text); dank.push({ where: `lines.json:${cat}[${i}]`, text: x.text, bad: !!m, match: m && m[0] }); }
  add('dank', 'Dank-Sätze: ohne Versprechen, Betrag oder Gegenleistung', dank);

  // 6) Kennzeichnung vorhanden (Spielgeld, KI)
  const html = read(dir, 'public/overlay.html') || '', txs = JSON.stringify(tx || {});
  const need = [
    ['SPIELGELD', /SPIELGELD/.test(html), 'Spielgeld-Label im Overlay'],
    ['KEIN ECHTES GELD', /KEIN ECHTES GELD/i.test(html + txs), '„Kein echtes Geld“ im Overlay'],
    ['KI', /KI-generiert|KI-erzeugt|KI-Stimme/i.test(html + txs), 'Hinweis „Stimmen KI-generiert“'],
    ['Hinweisleiste', /id="notice"/.test(html) && Array.isArray(tx && tx.ticker) && tx.ticker.length >= 3, 'rotierende Hinweisleiste mit mindestens 3 Hinweisen']
  ];
  checks.push({ id: 'label', label: 'Kennzeichnung: Spielgeld, kein echtes Geld, KI-Stimme, Hinweisleiste', ok: need.every(x => x[1]), checked: need.length, problems: need.filter(x => !x[1]).length });
  for (const n of need) if (!n[1]) findings.push({ check: 'label', where: 'public/overlay.html', text: 'fehlt: ' + n[2], match: n[0] });

  return { ok: checks.every(c => c.ok), checks, findings, stats: { active, off, dankChecked }, at: Date.now() };
}

module.exports = { FORBIDDEN, GAMBLING, DANK_CATS, DANK_BAD, BLOCKED_CATS, TECH_WHITELIST, find, findGamble, isDankCat, jsStrings, htmlText, cssStrings, lint };
