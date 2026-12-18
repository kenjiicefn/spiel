import { t as tr } from "../../i18n";
import { Tooltip } from "../../components/ui";
import { groupPeers, type CollabPeer } from "./useCollab";

/** Avatare der Personen, die gerade im Dokument/in der Tabelle sind. Rand = Farbe der Person (dieselbe wie ihr Cursor). */
export function PresenceBar({ peers, max = 4 }: { peers: CollabPeer[]; max?: number }) {
  const list = groupPeers(peers);
  if (!list.length) return null;
  const shown = list.slice(0, max), more = list.length - shown.length;
  return (
    <div className="flex items-center -space-x-1.5 shrink-0" role="group" data-testid="collab-presence" aria-label={tr("collab.person_here", { count: list.length })}>
      {shown.map((p) => (
        <Tooltip key={p.userId} label={`${p.name} · ${p.editing ? tr("collab.editing") : tr("collab.viewing")}`} side="bottom">
          <span data-peer={p.name} className="relative w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold text-white select-none overflow-hidden shrink-0"
            style={{ background: p.color, boxShadow: `0 0 0 2px var(--bg-1), 0 0 0 3.5px ${p.color}${p.editing ? "" : "66"}` }}>
            {p.avatar ? <img src={p.avatar} alt="" className="w-full h-full object-cover" draggable={false} /> : p.name.slice(0, 1).toUpperCase()}
            <span className="sr-only">{p.name}</span>
          </span>
        </Tooltip>
      ))}
      {more > 0 && <span className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold bg-bg-3 text-fg-muted" style={{ boxShadow: "0 0 0 2px var(--bg-1)" }}>+{more}</span>}
    </div>
  );
}

/** Kleine Zeile „Anna bearbeitet gerade „Preise““ – nur wenn jemand anderes gerade tippt. */
export function EditingNotice({ items }: { items: { key: string; color: string; text: string }[] }) {
  if (!items.length) return null;
  return (
    <div className="px-4 md:px-6 pb-1.5 flex flex-wrap gap-x-4 gap-y-1 shrink-0" role="status" aria-live="polite" data-testid="collab-notice">
      {items.map((i) => (
        <span key={i.key} className="inline-flex items-center gap-1.5 text-[12px] text-fg-muted">
          <span className="relative flex w-2 h-2"><span className="absolute inset-0 rounded-full animate-ping opacity-60" style={{ background: i.color }} /><span className="relative w-2 h-2 rounded-full" style={{ background: i.color }} /></span>
          {i.text}
        </span>
      ))}
    </div>
  );
}
