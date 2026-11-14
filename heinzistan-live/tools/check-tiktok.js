// Zeigt 60 Sekunden lang alle ankommenden TikTok-Ereignisse mit Typ-Zähler.
// Start: CHECK-TIKTOK.bat  (oder: node tools/check-tiktok.js [benutzername])
import fs from 'node:fs';
import { parseVote } from '../lib/votes.js';
const cfg = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url)));
const user = (process.argv[2] || cfg.tiktokUser).replace(/^@/, '');
const { TikTokLiveConnection } = await import('tiktok-live-connector');
const counts = {};
const c = new TikTokLiveConnection(user, { processInitialData: false, enableExtendedGiftInfo: false });
c.on('decodedData', (method, dec) => {
  const t = dec?.type || method;
  counts[t] = (counts[t] || 0) + 1;
  const d = dec?.data || {};
  const who = d.user?.nickname || d.user?.displayId || '';
  let extra = '';
  if (t === 'WebcastChatMessage') { const txt = d.content ?? d.comment; const v = parseVote(txt); extra = `"${txt}"  → ${v == null ? 'keine Stimme' : 'Stimme ' + 'ABCD'[v]}${d.user?.id && d.user.id !== '0' ? '' : '  (ohne Nutzer-Nummer)'}`; }
  if (t === 'WebcastLikeMessage') extra = `+${d.count} (gesamt ${d.total})`;
  if (t === 'WebcastRoomUserSeqMessage') extra = `Zuschauer: ${d.totalUser ?? d.viewerCount}`;
  console.log(new Date().toLocaleTimeString('de-DE'), t.replace('Webcast', '').padEnd(24), who, extra);
});
console.log(`Verbinde mit @${user} …`);
try {
  const st = await c.connect();
  console.log(`✅ Verbunden (Raum ${st?.roomId}). Ich höre 60 Sekunden zu – schreib A oder B in den Chat, like …\n`);
} catch (e) {
  console.log('\n❌ Keine Verbindung:', e?.message || e);
  console.log('   → Ist der Live gestartet? Stimmt der Benutzername in config.json ("tiktokUser")?');
  process.exit(1);
}
setTimeout(() => {
  console.log('\n===== Zähler nach 60 Sekunden =====');
  for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(6), k);
  if (!counts.WebcastChatMessage) console.log('\n⚠ Keine Chat-Nachrichten empfangen. Bitte Foto von diesem Fenster schicken.');
  c.disconnect(); process.exit(0);
}, 60000);
