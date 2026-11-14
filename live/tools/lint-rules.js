'use strict';
// Regel-Check: "npm run lint:rules" (läuft auch in "npm test"). Beendet sich mit Fehlercode 1, wenn ein Text gegen die Sperrliste verstößt.
const rules = require('../rules');
const r = rules.lint(require('path').join(__dirname, '..'));
for (const c of r.checks) console.log((c.ok ? '[ OK ] ' : '[FEHLER] ') + c.label + (c.checked != null ? `  (${c.checked} geprüft)` : ''));
for (const f of r.findings) console.log(`   - ${f.where}: "${f.text}"  -> ${f.match}`);
console.log(r.ok ? `Regel-Check bestanden (${r.stats.active} aktive und ${r.stats.off} deaktivierte Sprachzeilen).` : 'Regel-Check FEHLGESCHLAGEN: Treffer oben beheben (siehe REGELN-TIKTOK.md).');
process.exit(r.ok ? 0 : 1);
