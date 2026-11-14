// Baut public/voices/lines.json aus tools/saetze.js + data/decisions.json.
// Bereits gemessene Dauern (aus vorhandener lines.json) bleiben erhalten, solange der Text gleich ist.
//   node tools/build-lines.js          → schreibt lines.json
//   node tools/build-lines.js --list   → druckt Liste + Zeichenanzahl (Kosten-Schätzung)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAETZE, SPRECHER, AUS, KATEGORIE, ansageText } from './saetze.js';
import { estimateDuration } from '../lib/speech.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'voices', 'lines.json');
const decisions = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'decisions.json'), 'utf8'));

const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : [];
const oldById = Object.fromEntries(old.map(l => [l.id, l]));

const lines = [];
const add = (cat, text, idx) => {
  const id = `${cat}-${String(idx + 1).padStart(2, '0')}`;
  const prev = oldById[id];
  const same = prev && prev.text === text;
  lines.push({ id, cat: KATEGORIE[id] || cat, ...(AUS.has(id) ? { off: true } : {}), speaker: SPRECHER, text, file: id + '.mp3', duration: same && prev.measured ? prev.duration : Math.round(estimateDuration(text) * 10) / 10, measured: !!(same && prev.measured) });
};
for (const [cat, list] of Object.entries(SAETZE)) list.forEach((t, i) => add(cat, t, i));
for (const d of decisions) {
  add('ansage-' + d.id, ansageText(d), 0);
  // Ergebnis je Option wird nur als Text auf der Karte gezeigt; gesprochen werden die allgemeinen
  // Sätze "ergebnis-gut"/"ergebnis-schlecht". Für eigene Sätze je Option: --je-option
  if (process.argv.includes('--je-option')) d.optionen.forEach((o, i) => {
    add(`ergebnis-${d.id}-${i}-gut`, o.text, 0);
    add(`ergebnis-${d.id}-${i}-schlecht`, o.textFail, 0);
  });
}

if (process.argv.includes('--list')) {
  let chars = 0;
  for (const l of lines) { chars += l.text.length; console.log(`${l.id.padEnd(40)} ${l.text}`); }
  console.log(`\n${lines.length} Sätze, ${chars} Zeichen (≈ ${chars} Credits bei Multilingual v2)`);
  const todo = lines.filter(l => !fs.existsSync(path.join(ROOT, 'public', 'voices', l.file)));
  console.log(`davon noch ohne MP3: ${todo.length} Sätze, ${todo.reduce((a, l) => a + l.text.length, 0)} Zeichen`);
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(lines, null, 1));
  console.log(`lines.json: ${lines.length} Sätze geschrieben.`);
}
