// Kleiner Client fuer die lokale Soundquelle (http://127.0.0.1:3010). Reine Netzwerklogik, keine Stream-Deck-Abhaengigkeit.
export interface SqState {
  running: boolean;
  muted: boolean;
  pulsing: boolean;
  nextPulseSec: number | null;
}

let lastGood: number | null = null;
let misses = 0;

async function call(port: number, path: string, post: boolean): Promise<any | null> {
  try {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: post ? "POST" : "GET",
      headers: post ? { "X-Soundquelle": "1", "Content-Type": "application/json" } : undefined,
      body: post ? "{}" : undefined,
      signal: AbortSignal.timeout(800),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

function parse(j: any): SqState | null {
  if (!j || typeof j.cableFound !== "boolean" || typeof j.muted !== "boolean") return null; // nicht die Soundquelle
  return { running: !!j.running, muted: j.muted, pulsing: !!j.pulsing, nextPulseSec: typeof j.nextPulseSec === "number" ? j.nextPulseSec : null };
}

/** Zustand lesen. Findet die Soundquelle auch, wenn sie einen der naechsten Ports genommen hat (3010..3019). */
export async function getState(basePort: number): Promise<SqState | null> {
  const first = lastGood ?? basePort;
  let s = parse(await call(first, "/api/state", false));
  if (s) { lastGood = first; misses = 0; return s; }
  lastGood = null;
  if (misses++ % 10 === 0) {            // nur gelegentlich alle Ports absuchen
    for (let p = basePort; p < basePort + 10; p++) {
      if (p === first) continue;
      s = parse(await call(p, "/api/state", false));
      if (s) { lastGood = p; misses = 0; return s; }
    }
  }
  return null;
}

/** Stumm umschalten. Gibt den neuen Zustand zurueck (null = Soundquelle nicht erreichbar). */
export async function toggleMute(basePort: number): Promise<SqState | null> {
  const port = lastGood ?? basePort;
  const j = await call(port, "/api/mute", true);
  if (!j || j.ok !== true) return null;
  return getState(basePort);
}
