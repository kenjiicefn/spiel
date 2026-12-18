// Einheitliche Deep-Links: Suche, Benachrichtigungen, Push und URL öffnen die konkrete Entität (nicht nur das Modul).
//
// URL-Muster:  #/<serverId>/hub:<modul>?open=<art>:<id>            (Module: Aufgabe, Termin, Kunde, Rechnung, Beitrag …)
//              #/<serverId>/<kanalId>?open=<art>:<id>&table=…&folder=… (Wiki-Seite, Datei, Datenbankzeile, Nachricht)
// Ablauf: `openTarget()` wählt Server/Kanal und legt das Ziel in `useDeepLinks.pending` ab. Die Ansicht, die dafür zuständig ist,
// holt es mit `useDeepLink()` ab – auch wenn sie erst später (Kaltstart, Lazy-Laden) eingehängt wird.
import { useEffect, useRef } from "react";
import { create } from "zustand";
import { useStore } from "./store";
import { useChat } from "./chat/chatState";
import { trackOpen } from "./modules/team/presence";

export type DeepKind = "task" | "event" | "company" | "contact" | "deal" | "document" | "post" | "wiki" | "file" | "row" | "message" | "meeting";
export interface DeepTarget {
  guildId: string | null;
  /** Kanal-ID oder `hub:<modul>` */
  channelId: string | null;
  kind: DeepKind;
  id: string;
  tableId?: string;
  folder?: string;
  at?: number;
}

// Push-Klick auf kalte App: `#nx-notification=<id>`. Beim Laden des Moduls festhalten, weil select() beim Start den Hash überschreibt.
let coldNotification: string | null = (() => { try { return location.hash.match(/nx-notification=([\w-]+)/)?.[1] ?? null; } catch { return null; } })();
export function takeColdNotification(): string | null { const id = coldNotification; coldNotification = null; return id; }

const MAX_AGE = 20_000;
export const useDeepLinks = create<{ pending: DeepTarget | null }>(() => ({ pending: null }));

const hubOf = (t: { channelId: string | null }) => (t.channelId?.startsWith("hub:") ? t.channelId.slice(4) : null);

/** Hash-Darstellung (für Kaltstart, Teilen, Lesezeichen). */
export function deepLinkHash(t: DeepTarget): string {
  const q = new URLSearchParams({ open: `${t.kind}:${t.id}` });
  if (t.tableId) q.set("table", t.tableId);
  if (t.folder) q.set("folder", t.folder);
  return `#/${t.guildId ?? "@me"}/${t.channelId ?? ""}?${q}`;
}

/** Liest `#/<gid>/<cid>?open=art:id` – null, wenn kein Deep-Link. */
export function parseDeepLink(hash: string): DeepTarget | null {
  const m = hash.match(/^#\/([^/?]+)\/?([^/?]*)\?(.*)$/);
  if (!m) return null;
  const q = new URLSearchParams(m[3]);
  const open = q.get("open") ?? "";
  const i = open.indexOf(":");
  if (i < 1) return null;
  return {
    guildId: m[1] === "@me" ? null : m[1], channelId: m[2] || null, kind: open.slice(0, i) as DeepKind, id: open.slice(i + 1),
    tableId: q.get("table") ?? undefined, folder: q.get("folder") ?? undefined,
  };
}

/** Navigiert zum Ziel und merkt es für die zuständige Ansicht vor. */
export function openTarget(t: DeepTarget) {
  const st = useStore.getState();
  trackOpen(t);   // Team-Stand „zuletzt geöffnet“ – nur bei Freigabe
  if (t.kind === "message" && t.channelId) {
    useChat.setState({ pendingJump: { channelId: t.channelId, messageId: t.id } });
    st.select(t.guildId, t.channelId);
    return;
  }
  st.select(t.guildId, t.channelId);
  useDeepLinks.setState({ pending: { ...t, at: Date.now() } });
  // select() hat den Hash gesetzt; der Link bleibt bis zur Übernahme in der Adresszeile
  try { history.replaceState(null, "", deepLinkHash(t)); } catch { /* egal */ }
}

function clearHash(t: DeepTarget) {
  try { if (location.hash.includes("open=")) history.replaceState(null, "", `#/${t.guildId ?? "@me"}/${t.channelId ?? ""}`); } catch { /* egal */ }
}

/**
 * Ansicht meldet sich für Deep-Links an: `{ hub: "tasks" }` für Module, `{ channelId }` für Kanalansichten.
 * `handler` wird mit dem Ziel aufgerufen (auch bei Kaltstart direkt nach dem Einhängen).
 */
export function useDeepLink(scope: { hub?: string; channelId?: string }, handler: (t: DeepTarget) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  const key = scope.hub ? `hub:${scope.hub}` : scope.channelId ?? "";
  useEffect(() => {
    const take = () => {
      const p = useDeepLinks.getState().pending;
      if (!p) return;
      if (Date.now() - (p.at ?? 0) > MAX_AGE) { useDeepLinks.setState({ pending: null }); return; }
      if (p.channelId !== key && !(scope.hub && hubOf(p) === scope.hub)) return;
      useDeepLinks.setState({ pending: null });
      clearHash(p);
      ref.current(p);
    };
    take();
    return useDeepLinks.subscribe(take);
  }, [key]);
}

// ---------------------------------------------------------------- Zuordnung
const HUB_KIND: Record<string, DeepKind> = { task: "task", event: "event", company: "company", contact: "contact", deal: "deal", document: "document", meeting: "meeting" };

/** Treffer der globalen Suche → Ziel (null: Mitglied/Kanal/ohne Entität). */
export function targetFromHit(hit: { type: string; id: string; nav: { channelId?: string | null; messageId?: string; module?: string; entityId?: string; docId?: string; tableId?: string; rowId?: string; folder?: string } }, guildId: string): DeepTarget | null {
  const n = hit.nav;
  if (hit.type === "message" && n.channelId) return { guildId, channelId: n.channelId, kind: "message", id: n.messageId ?? hit.id };
  if (n.module && HUB_KIND[hit.type]) return { guildId, channelId: `hub:${n.module}`, kind: HUB_KIND[hit.type], id: n.entityId ?? hit.id };
  if (n.channelId && hit.type === "wiki") return { guildId, channelId: n.channelId, kind: "wiki", id: n.docId ?? n.entityId ?? hit.id };
  if (n.channelId && hit.type === "file") return { guildId, channelId: n.channelId, kind: "file", id: n.entityId ?? hit.id, folder: n.folder };
  if (n.channelId && hit.type === "row") return { guildId, channelId: n.channelId, kind: "row", id: n.rowId ?? hit.id, tableId: n.tableId };
  return null;
}

/** Link einer Benachrichtigung (Server: `cleanLink`) → Ziel. */
export function targetFromLink(l: Record<string, string>, guildId: string | null): DeepTarget | null {
  const g = l.guildId ?? guildId;
  const hub = l.hub ?? l.module;
  if (l.channelId && l.messageId) return { guildId: g, channelId: l.channelId, kind: "message", id: l.messageId };
  if (!hub) return null;
  const ch = `hub:${hub}`;
  if (l.taskId) return { guildId: g, channelId: ch, kind: "task", id: l.taskId };
  if (l.eventId) return { guildId: g, channelId: ch, kind: "event", id: l.eventId };
  if (l.postId) return { guildId: g, channelId: ch, kind: "post", id: l.postId };
  if (l.documentId) return { guildId: g, channelId: ch, kind: "document", id: l.documentId };
  return null;
}

const onHash = () => { const t = parseDeepLink(location.hash); if (t && t.guildId && useStore.getState().guilds.some((g) => g.id === t.guildId)) openTarget(t); };
/** Einmalig nach dem Start: Link in der Adresszeile (Kaltstart) und spätere Hash-Änderungen. */
export function installDeepLinks() {
  window.removeEventListener("hashchange", onHash);
  window.addEventListener("hashchange", onHash);
}
