import { t as tr } from "../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api";
import type { SearchHit, SearchResponse, SearchType } from "./types";

const cache = new Map<string, { at: number; data: SearchResponse }>();
const TTL = 45_000;

async function request(gid: string, q: string, types: SearchType[] | null, signal: AbortSignal): Promise<SearchResponse> {
  const qs = new URLSearchParams({ q });
  if (types?.length) qs.set("types", types.join(","));
  // api() unterstützt kein AbortSignal – daher wird das Ergebnis veralteter Anfragen im Hook verworfen
  const res = await api<SearchResponse>(`/guilds/${gid}/search?${qs}`);
  if (signal.aborted) throw new DOMException("abgebrochen", "AbortError");
  return res;
}

export type RemoteState = { status: "idle" | "loading" | "done" | "error"; hits: SearchHit[]; counts: SearchResponse["counts"]; error: string | null; query: string };
const IDLE: RemoteState = { status: "idle", hits: [], counts: {}, error: null, query: "" };

/** Entprellte Server-Suche mit Zwischenspeicher; veraltete Antworten werden verworfen. */
export function useRemoteSearch(guildId: string | null | undefined, text: string, types: SearchType[] | null, enabled: boolean, debounceMs = 170) {
  const [state, setState] = useState<RemoteState>(IDLE);
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);
  const typeKey = types?.join(",") ?? "";
  useEffect(() => {
    const q = text.trim();
    if (!enabled || !guildId || !q) { seq.current++; setState(IDLE); return; }
    const key = `${guildId}|${typeKey}|${q.toLowerCase()}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL && nonce === 0) { setState({ status: "done", hits: hit.data.results, counts: hit.data.counts, error: null, query: q }); return; }
    const mine = ++seq.current;
    const ac = new AbortController();
    setState((s) => ({ ...s, status: "loading", error: null, query: q }));
    const t = setTimeout(async () => {
      try {
        const data = await request(guildId, q, types, ac.signal);
        if (mine !== seq.current) return;
        cache.set(key, { at: Date.now(), data });
        if (cache.size > 60) cache.delete(cache.keys().next().value!);
        setState({ status: "done", hits: data.results, counts: data.counts, error: null, query: q });
      } catch (e: any) {
        if (e?.name === "AbortError" || mine !== seq.current) return;
        const msg = e instanceof ApiError && e.status === 429 ? e.message : e instanceof ApiError && e.status === 403 ? tr("searchapi.du_hast_hier_keinen_zugriff") : tr("searchapi.die_suche_ist_gerade_nicht");
        setState({ status: "error", hits: [], counts: {}, error: msg, query: q });
      }
    }, debounceMs);
    return () => { ac.abort(); clearTimeout(t); };
  }, [guildId, text, typeKey, enabled, nonce]);
  const retry = useCallback(() => { cache.clear(); setNonce((n) => n + 1); }, []);
  return { ...state, retry };
}

export const clearSearchCache = () => cache.clear();
