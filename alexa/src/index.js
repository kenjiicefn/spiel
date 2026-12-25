import { pruefeAlexa } from './verify.js'
export { Zentrale } from './zentrale.js'

const gleich = (a, b) => {
  const x = new TextEncoder().encode(a || '')
  const y = new TextEncoder().encode(b || '')
  if (!y.length || x.length !== y.length) return false
  let d = 0
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]
  return d === 0
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url)
    const zentrale = env.ZENTRALE.get(env.ZENTRALE.idFromName('haupt'))

    if (pathname === '/alexa' && req.method === 'POST') {
      const roh = await req.text()
      let paket
      try {
        paket = await pruefeAlexa(req.headers, roh, env)
      } catch (e) {
        console.warn('Alexa-Anfrage abgelehnt:', e.message)
        return new Response('abgelehnt', { status: 400 })
      }
      return Response.json(await zentrale.alexa(paket))
    }

    // Der Schlüssel darf in der URL stehen (Connector ohne Anmeldung) oder im Authorization-Header.
    const m = pathname.match(/^\/mcp(?:\/([^/]+))?$/)
    if (m) {
      const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
      if (!gleich(m[1] || bearer, env.MCP_SCHLUESSEL)) return new Response('nicht gefunden', { status: 404 })
      if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
      let nachricht
      try {
        nachricht = await req.json()
      } catch {
        return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'kein gültiges JSON' } }, { status: 400 })
      }
      const antwort = await zentrale.mcp(nachricht)
      return antwort ? Response.json(antwort) : new Response(null, { status: 202 })
    }

    return new Response('nicht gefunden', { status: 404 })
  }
}
