import { createContext, useContext } from "react";
import { motion } from "../../design/motion";
import type { CollabPeer } from "./useCollab";

export interface CellMarkInfo { peers: CollabPeer[]; flash?: { color: string; name: string; n: number } }
export const CellMarksCtx = createContext<{ marks: Map<string, CellMarkInfo> }>({ marks: new Map() });
export const cellKeyOf = (rid: string, fid: string) => `${rid}|${fid}`;

/** Rahmen in der Farbe der Person, die diese Zelle gerade markiert hat; kurzes Aufleuchten bei einer Live-Änderung. */
export function CellMark({ rid, fid }: { rid: string; fid: string }) {
  const m = useContext(CellMarksCtx).marks.get(cellKeyOf(rid, fid));
  if (!m) return null;
  const p = m.peers[0];
  return (
    <>
      {p && (
        <span className="absolute inset-0 pointer-events-none z-[1]" data-cellmark={p.name} style={{ boxShadow: `inset 0 0 0 2px ${p.color}`, borderRadius: 2 }}>
          <span className="absolute -top-px right-0 text-[10px] leading-[14px] font-semibold text-white px-1.5 rounded-b-md max-w-full truncate" style={{ background: p.color }}>{p.name}{p.editing ? " ✎" : ""}</span>
        </span>
      )}
      {m.flash && <motion.span key={m.flash.n} className="absolute inset-0 pointer-events-none z-[1]" style={{ background: m.flash.color }} initial={{ opacity: 0.45 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, ease: "easeOut" }} />}
    </>
  );
}
