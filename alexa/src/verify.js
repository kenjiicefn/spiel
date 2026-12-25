// Prüft, ob eine Anfrage wirklich von Amazon und von DIESEM Skill kommt.
import { X509Certificate, createVerify } from 'node:crypto'

const TOLERANZ_MS = 150_000
const geprueft = new Map() // URL -> { cert, bis }

export function pruefeUrl(roh) {
  const u = new URL(roh) // löst auch /../ auf
  const ok = u.protocol === 'https:' && u.hostname === 's3.amazonaws.com' && u.port === '' && u.pathname.startsWith('/echo.api/')
  if (!ok) throw new Error('fremde Zertifikat-Adresse')
  return u.href
}

export function pruefeKette(pem, jetzt = Date.now()) {
  const bloecke = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g)
  if (!bloecke || bloecke.length < 2) throw new Error('Zertifikatskette fehlt')
  const kette = bloecke.map(b => new X509Certificate(b))
  for (const c of kette) {
    if (jetzt < Date.parse(c.validFrom) || jetzt > Date.parse(c.validTo)) throw new Error('Zertifikat abgelaufen')
  }
  const namen = (kette[0].subjectAltName || '').split(',').map(s => s.trim())
  if (!namen.includes('DNS:echo-api.amazon.com')) throw new Error('falscher Zertifikat-Name')
  // Jedes Glied muss vom nächsten unterschrieben sein. Workers haben keine Liste der Wurzel-CAs;
  // die Herkunft sichert der TLS-Abruf vom festen Amazon-Pfad oben ab.
  for (let i = 0; i < kette.length - 1; i++) {
    if (!kette[i].verify(kette[i + 1].publicKey)) throw new Error('Zertifikatskette passt nicht')
  }
  return kette[0]
}

async function zertifikat(url) {
  const alt = geprueft.get(url)
  if (alt && alt.bis > Date.now()) return alt.cert
  const r = await fetch(url, { redirect: 'manual' })
  if (r.status !== 200) throw new Error('Zertifikat nicht abrufbar')
  const cert = pruefeKette(await r.text())
  geprueft.set(url, { cert, bis: Math.min(Date.parse(cert.validTo), Date.now() + 3_600_000) })
  return cert
}

export async function pruefeAlexa(headers, roh, env) {
  const url = pruefeUrl(headers.get('signaturecertchainurl') || '')
  const signatur = headers.get('signature-256')
  if (!signatur) throw new Error('Signatur fehlt')
  const cert = await zertifikat(url)
  if (!createVerify('RSA-SHA256').update(roh, 'utf8').verify(cert.publicKey, signatur, 'base64')) throw new Error('Signatur falsch')

  const paket = JSON.parse(roh)
  const alter = Math.abs(Date.now() - Date.parse(paket.request?.timestamp))
  // Skill-Ereignisse (z.B. "aktiviert") dürfen laut Amazon bis zu einer Stunde alt sein.
  const erlaubt = paket.request?.type?.startsWith('AlexaSkillEvent.') ? 3_600_000 : TOLERANZ_MS
  if (!(alter <= erlaubt)) throw new Error('Anfrage zu alt')

  const id = paket.context?.System?.application?.applicationId || paket.session?.application?.applicationId
  if (!env.ALEXA_SKILL_ID || id !== env.ALEXA_SKILL_ID) throw new Error('fremder Skill')
  return paket
}
