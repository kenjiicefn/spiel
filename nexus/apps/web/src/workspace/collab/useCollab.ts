/** Live-Presence für ein Wiki-Dokument oder eine Tabelle über Socket.IO. Der Server autorisiert den Raum (Leserecht) und begrenzt Rate/Größe. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSocket } from "../../api";

export interface CollabPeer {
  sid: string; userId: string; name: string; avatar: string | null; color: string; canWrite: boolean;
  editing: boolean; section: string | null; cursor: { a: number; b: number } | null; cell: { rowId: string; fieldId: string } | null;
}
export interface CollabState { editing?: boolean; section?: string | null; cursor?: { a: number; b: number } | null; cell?: { rowId: string; fieldId: string } | null }
export type CollabKind = "doc" | "table";

const HEARTBEAT_MS = 20_000;
const SEND_MIN_MS = 70;

export function useCollab(kind: CollabKind, id: string | null | undefined) {
  const [peers, setPeers] = useState<CollabPeer[]>([]);
  const [connected, setConnected] = useState(true);
  const sidRef = useRef<string | null>(null);
  const stateRef = useRef<CollabState>({});
  const joined = useRef(false);
  const timer = useRef(0);
  const lastSent = useRef(0);
  const flushRef = useRef<() => void>(() => {});

  useEffect(() => {
    setPeers([]); joined.current = false; sidRef.current = null;
    if (!id) return;
    const s = getSocket();
    let alive = true;
    const others = (list: CollabPeer[]) => list.filter((p) => p.sid !== sidRef.current);
    const join = () => {
      s.emit("collab:join", { kind, id }, (r: any) => {
        if (!alive || !r?.ok) return;
        sidRef.current = r.sid; joined.current = true;
        setPeers(others(r.peers));
        flush(true);
      });
    };
    const flush = (force = false) => {
      if (!joined.current) return;
      const wait = SEND_MIN_MS - (Date.now() - lastSent.current);
      if (wait > 0 && !force) { if (!timer.current) timer.current = window.setTimeout(() => { timer.current = 0; flush(true); }, wait); return; }
      lastSent.current = Date.now();
      s.emit("collab:state", { kind, id, state: stateRef.current });
    };
    flushRef.current = () => flush();
    const onRoster = (e: any) => { if (e.kind === kind && e.id === id) setPeers(others(e.peers)); };
    const onPeer = (e: any) => {
      if (e.kind !== kind || e.id !== id) return;
      setPeers((cur) => { const i = cur.findIndex((p) => p.sid === e.peer.sid); if (i < 0) return [...cur, e.peer]; const n = cur.slice(); n[i] = e.peer; return n; });
    };
    const onKicked = (e: any) => { if (e.kind === kind && e.id === id) { joined.current = false; setPeers([]); } };
    const onConnect = () => { setConnected(true); join(); };
    const onDisconnect = () => { setConnected(false); joined.current = false; setPeers([]); };
    s.on("collab:roster", onRoster); s.on("collab:peer", onPeer); s.on("collab:kicked", onKicked);
    s.on("connect", onConnect); s.on("disconnect", onDisconnect);
    setConnected(s.connected);
    if (s.connected) join();
    const hb = window.setInterval(() => { if (joined.current) s.emit("collab:ping"); }, HEARTBEAT_MS);
    return () => {
      alive = false; clearInterval(hb); clearTimeout(timer.current); timer.current = 0;
      s.off("collab:roster", onRoster); s.off("collab:peer", onPeer); s.off("collab:kicked", onKicked);
      s.off("connect", onConnect); s.off("disconnect", onDisconnect);
      if (joined.current) s.emit("collab:leave", { kind, id });
      joined.current = false; flushRef.current = () => {};
    };
  }, [kind, id]);

  /** Eigenen Zustand (Bearbeiten, Abschnitt, Cursor, Zelle) melden – gedrosselt. */
  const send = useCallback((patch: CollabState) => { stateRef.current = { ...stateRef.current, ...patch }; flushRef.current(); }, []);
  return { peers, connected, send };
}

/** Mehrere Tabs/Sockets derselben Person zu einem Eintrag zusammenfassen (bearbeitet = irgendein Tab bearbeitet). */
export function groupPeers(peers: CollabPeer[]): CollabPeer[] {
  const m = new Map<string, CollabPeer>();
  for (const p of peers) {
    const c = m.get(p.userId);
    if (!c) m.set(p.userId, p);
    else if (p.editing && !c.editing) m.set(p.userId, p);
  }
  return [...m.values()];
}
export const useGrouped = (peers: CollabPeer[]) => useMemo(() => groupPeers(peers), [peers]);

/** Titel des Abschnitts (nächste Überschrift oberhalb der Stelle) für „X bearbeitet gerade …“. */
export function sectionAt(text: string, pos: number): string | null {
  const lines = text.slice(0, pos).split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(lines[i]);
    if (m) return m[1].slice(0, 80);
  }
  return null;
}

/** Cursor-Position nach einer Textänderung nachführen (gemeinsames Präfix/Suffix). */
export function mapPos(oldT: string, newT: string, pos: number): number {
  if (oldT === newT) return pos;
  let p = 0; const lim = Math.min(oldT.length, newT.length);
  while (p < lim && oldT[p] === newT[p]) p++;
  let s = 0;
  while (s < lim - p && oldT[oldT.length - 1 - s] === newT[newT.length - 1 - s]) s++;
  if (pos <= p) return pos;
  if (pos >= oldT.length - s) return pos + (newT.length - oldT.length);
  return Math.min(newT.length - s, p + (pos - p));
}
