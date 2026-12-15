import type { Seg } from "./types";

/** Hebt Treffer hervor. Rendert ausschließlich Text-Knoten (React escaped alles) – nie HTML vom Server. */
export function Segs({ segs, className = "" }: { segs: Seg[]; className?: string }) {
  return <span className={className}>{segs.map((s, i) => s.h
    ? <mark key={i} className="bg-transparent text-fg-strong font-semibold underline decoration-brand/60 decoration-2 underline-offset-[3px]">{s.t}</mark>
    : <span key={i}>{s.t}</span>)}</span>;
}
