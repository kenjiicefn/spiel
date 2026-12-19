/** Spotify „Hört gerade“ – persönliche Verbindung, Cache 20 s. */
import { sql } from "../../lib/db.js";
import { accessTokenFor, type ConnRow } from "./connections.js";

export interface NowPlaying {
  connected: boolean;
  playing: boolean;
  track?: { title: string; artists: string; album: string; cover: string | null; url: string | null; durationMs: number; progressMs: number; isPlaying: boolean; fetchedAt: number };
  error?: string;
}

const CACHE_MS = 20_000;
const cache = new Map<string, { at: number; data: NowPlaying }>();

/** Spotify-Antwort auf unser Format abbilden (rein, getestet). */
export function mapCurrentlyPlaying(j: any, now = Date.now()): NowPlaying {
  const item = j?.item;
  if (!item) return { connected: true, playing: false };
  const isEpisode = j.currently_playing_type === "episode";
  return {
    connected: true,
    playing: !!j.is_playing,
    track: {
      title: item.name ?? "",
      artists: isEpisode ? item.show?.name ?? "" : (item.artists ?? []).map((a: any) => a.name).join(", "),
      album: isEpisode ? item.show?.publisher ?? "" : item.album?.name ?? "",
      cover: (isEpisode ? item.images : item.album?.images)?.[0]?.url ?? null,
      url: item.external_urls?.spotify ?? null,
      durationMs: Number(item.duration_ms ?? 0),
      progressMs: Number(j.progress_ms ?? 0),
      isPlaying: !!j.is_playing,
      fetchedAt: now,
    },
  };
}

export async function spotifyConnectionOf(userId: string): Promise<ConnRow | undefined> {
  const [c] = await sql<ConnRow[]>`SELECT * FROM integration_connections WHERE user_id = ${userId} AND provider = 'spotify' ORDER BY updated_at DESC LIMIT 1`;
  return c;
}

export async function nowPlaying(userId: string, fetchImpl: typeof fetch = fetch): Promise<NowPlaying> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const conn = await spotifyConnectionOf(userId);
  let data: NowPlaying;
  if (!conn) data = { connected: false, playing: false };
  else {
    try {
      const token = await accessTokenFor(conn);
      const r = await fetchImpl("https://api.spotify.com/v1/me/player/currently-playing?additional_types=episode", { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
      if (r.status === 204) data = { connected: true, playing: false };
      else if (!r.ok) data = { connected: true, playing: false, error: `Spotify antwortete ${r.status}` };
      else data = mapCurrentlyPlaying(await r.json());
    } catch (e) {
      data = { connected: true, playing: false, error: (e as Error).message };
    }
  }
  cache.set(userId, { at: Date.now(), data });
  return data;
}
export const clearNowPlaying = (userId: string) => cache.delete(userId);
