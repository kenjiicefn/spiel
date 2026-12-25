// Alles, was mit gesprochenem Text zu tun hat.

/** Macht Chat-Text vorlesbar: kein Markdown, keine Links, keine Emojis, nicht endlos. */
export function sprechbar(text, max = 400) {
  let t = String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'Link')
    .replace(/[*_`#>|~]+/g, ' ')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (t.length > max) {
    const kurz = t.slice(0, max)
    const satz = Math.max(kurz.lastIndexOf('. '), kurz.lastIndexOf('! '), kurz.lastIndexOf('? '))
    t = satz > max / 2 ? kurz.slice(0, satz + 1) : kurz.slice(0, kurz.lastIndexOf(' ')) + ' und so weiter.'
  }
  return t
}

export const ssml = t => `<speak>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</speak>`

/** Satzzeichen am Ende, damit Alexa eine Pause macht. */
export const satz = t => (/[.!?]$/.test(t) ? t : t + '.')

export function vorWieLange(ms, jetzt = Date.now()) {
  const min = Math.floor((jetzt - ms) / 60_000)
  if (min < 2) return 'gerade eben'
  if (min < 60) return `vor ${min} Minuten`
  const std = Math.floor(min / 60)
  if (std < 24) return std === 1 ? 'vor einer Stunde' : `vor ${std} Stunden`
  const tage = Math.floor(std / 24)
  return tage === 1 ? 'gestern' : `vor ${tage} Tagen`
}

const norm = s =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/ß/g, 'ss').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim()

function abstand(a, b) {
  let z = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const n = [i]
    for (let j = 1; j <= b.length; j++) n[j] = Math.min(z[j] + 1, n[j - 1] + 1, z[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    z = n
  }
  return z[b.length]
}

/**
 * Sucht den Chat, den der Nutzer gemeint hat ("kiez kaffee" -> "Kiezkaffee Übernahme").
 * Gibt null zurück, wenn nichts passt oder zwei gleich gut passen: lieber nachfragen als falsch zustellen.
 */
export function findeChat(gesprochen, namen) {
  const g = norm(gesprochen)
  if (!g) return null
  const gz = g.replace(/ /g, '')
  const punkte = namen.map(name => {
    const n = norm(name)
    const nz = n.replace(/ /g, '')
    if (n === g || nz === gz) return { name, p: 1 }
    if (gz.length >= 3 && (nz.startsWith(gz) || gz.startsWith(nz))) return { name, p: 0.9 }
    if (gz.length >= 3 && nz.includes(gz)) return { name, p: 0.85 }
    const ganz = 1 - abstand(gz, nz) / Math.max(gz.length, nz.length)
    const vorn = 1 - abstand(gz, nz.slice(0, gz.length)) / gz.length
    return { name, p: Math.max(ganz, vorn * 0.95) }
  }).sort((a, b) => b.p - a.p)
  if (!punkte.length || punkte[0].p < 0.65) return null
  if (punkte[1] && punkte[0].p - punkte[1].p < 0.03) return null
  return punkte[0].name
}
