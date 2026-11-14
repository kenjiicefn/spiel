// Speichern: atomar (temp-Datei + umbenennen), Backup beim Start.
import fs from 'node:fs';
import path from 'node:path';

export function loadState(file) {
  try {
    if (!fs.existsSync(file)) return null;
    const dir = path.join(path.dirname(file), 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(file, path.join(dir, `village-${stamp}.json`));
    // nur die letzten 20 Backups behalten
    const old = fs.readdirSync(dir).filter(f => f.startsWith('village-')).sort();
    for (const f of old.slice(0, Math.max(0, old.length - 20))) fs.unlinkSync(path.join(dir, f));
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.error('⚠ Spielstand konnte nicht geladen werden:', e.message);
    return null;
  }
}

export function saveState(file, json) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, json);
  fs.renameSync(tmp, file);
}
