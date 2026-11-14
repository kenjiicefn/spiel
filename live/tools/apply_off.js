'use strict';
// Deaktiviert Sprachzeilen und Entscheidungen, die gegen die TikTok-Regeln-Linie (1.13) verstoßen könnten.
// Setzt in public/clips/lines.json das Feld "off": true (MP3-Dateien bleiben liegen) und in decisions.json "off": true.
// Aufruf: node tools/apply_off.js   (idempotent; zum Wiederherstellen "off" in der JSON-Datei von Hand löschen)
const fs = require('fs');
const path = require('path');
const R = require('../rules');
const root = path.join(__dirname, '..');
const lp = path.join(root, 'public', 'clips', 'lines.json'), dp = path.join(root, 'decisions.json');
const bank = JSON.parse(fs.readFileSync(lp, 'utf8')), dec = JSON.parse(fs.readFileSync(dp, 'utf8'));

// von Hand geprüft: Kategorie -> [Indizes] ("*" = alle). Grund steht jeweils dabei.
const MANUAL = {
  cta_gift: ['*', 'Aufruf zu Geschenken'], mama_gift: ['*', 'Reaktion auf Geschenke mit Wertvergleich'], topdonor_new: ['*', 'Rangliste nach Geschenken (Anreiz)'],
  idle: [[3, 21], 'Gehalt/Prozent-Anzeige entfällt'], start: [[1], 'Gehalt'], follow: [[0, 3, 6, 7, 11], 'Euro-Betrag/Gehalt klingt nach echter Zahlung'],
  rose: [[0, 1, 5, 9, 10], 'Betrag, Wert oder Gehaltserhöhung genannt'], gift_small: [[2], '"hilft mir" wirkt wie Bitte'],
  rauswurf_high: [[2], '"Ich brauche dringend Hilfe" wirkt wie Bitte'], regal_hint: [[0, 1], 'suggeriert echte Käufe durch Zuschauer'],
  cta_like: [[2], 'drängend'], cta_follow: [[2], 'Geld-Anspielung'], cta_share: [[0, 2], 'Geld-Anspielung']
};
// Entscheidungen, die zu Geschenken/Gewinnspielen/echter Zahlung klingen (zusätzlich zur automatischen Prüfung)
const DEC_MANUAL = [8, 10, 15, 22, 32, 34, 41];

let n = 0;
const setOff = (x, why) => { if (!x.off) n++; x.off = true; x.offWhy = why; };
dec.forEach((d, i) => {
  const t = [d.title, d.a && d.a.label, d.b && d.b.label].join(' | ');
  if (DEC_MANUAL.includes(i + 1) || R.find(t) || R.findGamble(t)) {
    d.off = true;
    for (const k of ['dq' + (i + 1), 'dr' + (i + 1) + 'A', 'dr' + (i + 1) + 'B']) for (const x of bank[k] || []) setOff(x, 'Entscheidung ' + (i + 1) + ' deaktiviert');
  }
});
for (const [cat, [which, why]] of Object.entries(MANUAL)) (bank[cat] || []).forEach((x, i) => { if (which === '*' || which.includes(i)) setOff(x, why); });
// automatisch: alles, was die Sperrliste trifft (außer Dank-Kategorien, die separat geprüft werden)
for (const [cat, arr] of Object.entries(bank)) arr.forEach(x => { if (R.isDankCat(cat)) return; const m = R.find(x.text) || R.findGamble(x.text); if (m) setOff(x, 'Sperrliste: ' + m); });
for (const cat of R.DANK_CATS) (bank[cat] || []).forEach(x => { const m = R.DANK_BAD.exec(x.text); if (m) setOff(x, 'Dank mit Versprechen/Wert: ' + m[0]); });
fs.writeFileSync(lp, JSON.stringify(bank, null, 1)); fs.writeFileSync(dp, JSON.stringify(dec, null, 1));
const total = Object.values(bank).reduce((a, v) => a + v.length, 0), off = Object.values(bank).reduce((a, v) => a + v.filter(x => x.off).length, 0);
console.log(`neu deaktiviert: ${n} | gesamt deaktiviert: ${off} von ${total} Sätzen | Entscheidungen aus: ${dec.filter(d => d.off).map((d) => dec.indexOf(d) + 1).join(', ')}`);
