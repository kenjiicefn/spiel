// Erzeugt fehlende MP3s für public/voices/lines.json mit ElevenLabs.
// Nur nötig, wenn du später selbst neue Sätze hinzufügst (tools/saetze.js → npm run lines).
//
//   set ELEVENLABS_API_KEY=dein_schluessel        (Windows, im selben Fenster)
//   node tools/generate-voices.js                  (erzeugt nur fehlende Dateien)
//   node tools/generate-voices.js --dry            (zeigt nur, was erzeugt würde + Zeichen)
//
// Stimme/Einstellungen wie in den Videos: DiMario – Energetic and Fun, Multilingual v2.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'public', 'voices');
const LINES = path.join(DIR, 'lines.json');
const VOICE_ID = process.env.VOICE_ID || 'DQ4rTqXxHr077oQgsA9D'; // DiMario – Energetic and Fun
const MODEL = 'eleven_multilingual_v2';
const SETTINGS = { stability: 0.4, similarity_boost: 0.75, style: 0.35, use_speaker_boost: true, speed: 1.1 };

const lines = JSON.parse(fs.readFileSync(LINES, 'utf8'));
const todo = lines.filter(l => !fs.existsSync(path.join(DIR, l.file)));
const chars = todo.reduce((a, l) => a + l.text.length, 0);
console.log(`${todo.length} Sätze fehlen (${chars} Zeichen ≈ ${chars} Credits).`);
if (process.argv.includes('--dry') || !todo.length) process.exit(0);
const key = process.env.ELEVENLABS_API_KEY;
if (!key) { console.log('❌ ELEVENLABS_API_KEY fehlt.'); process.exit(1); }

for (const l of todo) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: l.text, model_id: MODEL, voice_settings: SETTINGS }),
  });
  if (!res.ok) { console.log(`❌ ${l.id}: ${res.status} ${await res.text()}`); process.exit(1); }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(DIR, l.file), buf);
  l.duration = Math.round((buf.length * 8 / 128000) * 10) / 10; // 128 kbit/s CBR
  l.measured = true;
  fs.writeFileSync(LINES, JSON.stringify(lines, null, 1));
  console.log(`✅ ${l.id} (${l.duration}s)  ${l.text}`);
}
console.log('Fertig. Server neu starten oder http://localhost:3000/api/admin/reload-lines aufrufen.');
