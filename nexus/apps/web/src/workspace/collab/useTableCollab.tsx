/** Live-Zusammenarbeit in der Datenbank-Tabelle: Presence, markierte Zellen, Live-Änderungen, konfliktsichere Zell-Updates. */
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type FocusEvent, type FormEvent, type SetStateAction } from "react";
import { t as tr } from "../../i18n";
import { api, ApiError, getSocket } from "../../api";
import { toast } from "../../components/ui";
import { CellMarksCtx, cellKeyOf, type CellMarkInfo } from "./cellMarks";
import { CellConflictDialog, type CellConflict } from "./ConflictDialogs";
import { useCollab } from "./useCollab";

type RowLike = { id: string; data: Record<string, any>; [k: string]: any };
type FieldLike = { id: string; name: string; type: string };

const same = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Zelle, in der gerade der Fokus liegt (die lokale Eingabe darf nie von einer Live-Änderung überschrieben werden). */
function focusedCell(): { rowId: string; fieldId: string } | null {
  const el = document.activeElement as HTMLElement | null;
  const td = el?.closest?.("td[data-field]") as HTMLElement | null;
  const tr = td?.closest("tr[data-row]") as HTMLElement | null;
  return td && tr ? { rowId: tr.dataset.row!, fieldId: td.dataset.field! } : null;
}

export function useTableCollab({ tableId, rows, setRows, fields, people, meId, reload }: {
  tableId: string | undefined; rows: RowLike[]; setRows: Dispatch<SetStateAction<any[]>>; fields: FieldLike[]; people: any[]; meId?: string; reload: () => Promise<void> | void;
}) {
  const { peers, connected, send } = useCollab("table", tableId);
  const rowsRef = useRef(rows); rowsRef.current = rows;
  const baseRef = useRef<Record<string, any>>({}); // Wert beim Fokussieren = Erwartungswert beim Speichern
  const [flashes, setFlashes] = useState<Record<string, { color: string; name: string; n: number }>>({});
  const [conflict, setConflict] = useState<CellConflict | null>(null);
  const flashN = useRef(0);
  const nameOf = (uid: string | null | undefined) => (uid ? peers.find((p) => p.userId === uid)?.name ?? people.find((p) => p.id === uid)?.nick ?? people.find((p) => p.id === uid)?.display_name ?? null : null);
  const nameRef = useRef(nameOf); nameRef.current = nameOf;
  const peersRef = useRef(peers); peersRef.current = peers;

  // Live-Änderungen der anderen: Zellwerte direkt einsetzen (außer der Zelle, in der ich gerade tippe) und kurz aufleuchten lassen
  useEffect(() => {
    if (!tableId) return;
    const s = getSocket();
    const h = (e: any) => {
      if (e.tableId !== tableId) return;
      if (e.action === "delete") { setRows((rs) => rs.filter((r) => r.id !== e.rowId)); return; }
      if (e.action !== "update" || !e.data) return;
      const cur = rowsRef.current.find((r) => r.id === e.rowId);
      if (!cur) return;
      const fc = focusedCell();
      const changed = Object.keys(e.data).filter((k) => !same(cur.data[k], e.data[k]));
      if (!changed.length) return;
      setRows((rs) => rs.map((r) => (r.id === e.rowId ? { ...r, data: { ...r.data, ...Object.fromEntries(Object.entries(e.data).filter(([k]) => !(fc && fc.rowId === e.rowId && fc.fieldId === k))) } } : r)));
      if (e.by && e.by === meId) return;
      const peer = peersRef.current.find((p) => p.userId === e.by);
      const info = { color: peer?.color ?? "var(--brand)", name: nameRef.current(e.by) ?? "" };
      const ns = changed.map((k) => [cellKeyOf(e.rowId, k), ++flashN.current] as const);
      setFlashes((f) => { const n = { ...f }; for (const [k, i] of ns) n[k] = { ...info, n: i }; return n; });
      window.setTimeout(() => setFlashes((f) => { const n = { ...f }; for (const [k, i] of ns) if (n[k]?.n === i) delete n[k]; return n; }), 1500);
    };
    s.on("collab:row", h); return () => { s.off("collab:row", h); };
  }, [tableId, meId]);

  /** Nach einem Neuladen den lokalen Wert der gerade bearbeiteten Zelle behalten. */
  const protect = useCallback((next: RowLike[]): RowLike[] => {
    const fc = focusedCell(); if (!fc) return next;
    const old = rowsRef.current.find((r) => r.id === fc.rowId);
    if (!old) return next;
    return next.map((r) => (r.id === fc.rowId ? { ...r, data: { ...r.data, [fc.fieldId]: old.data[fc.fieldId] } } : r));
  }, []);

  const marks = useMemo(() => {
    const m = new Map<string, CellMarkInfo>();
    for (const p of peers) if (p.cell) { const k = cellKeyOf(p.cell.rowId, p.cell.fieldId); const c = m.get(k) ?? { peers: [] }; c.peers.push(p); m.set(k, c); }
    for (const [k, f] of Object.entries(flashes)) { const c = m.get(k) ?? { peers: [] }; c.flash = f; m.set(k, c); }
    return m;
  }, [peers, flashes]);

  const cellOf = (el: EventTarget | null) => {
    const td = (el as HTMLElement | null)?.closest?.("td[data-field]") as HTMLElement | null;
    const row = td?.closest("tr[data-row]") as HTMLElement | null;
    return td && row ? { rowId: row.dataset.row!, fieldId: td.dataset.field! } : null;
  };
  const onFocusCapture = (e: FocusEvent) => {
    const c = cellOf(e.target); if (!c) return;
    baseRef.current[cellKeyOf(c.rowId, c.fieldId)] = rowsRef.current.find((r) => r.id === c.rowId)?.data[c.fieldId] ?? null;
    send({ cell: c, editing: false });
  };
  const onBlurCapture = (e: FocusEvent) => { if (cellOf(e.target) && !cellOf(e.relatedTarget)) send({ cell: null, editing: false }); };
  const onInputCapture = (e: FormEvent) => { if (cellOf(e.target)) send({ editing: true }); };

  const fieldName = (id: string) => fields.find((f) => f.id === id)?.name ?? id;
  const show = (fid: string, v: any): string => {
    const f = fields.find((x) => x.id === fid);
    if (v === null || v === undefined || v === "") return tr("collab.empty");
    if (f?.type === "checkbox") return v ? "✓" : "–";
    if (f?.type === "person") return people.find((p) => p.id === v)?.nick ?? people.find((p) => p.id === v)?.display_name ?? String(v);
    return Array.isArray(v) ? v.join(", ") : String(v);
  };

  /** Eine Zelle speichern – nur dieses Feld, mit dem Wert, den ich zuletzt gesehen habe. Bei gleichzeitiger Änderung → Konfliktdialog. */
  const saveCell = async (rid: string, fid: string, v: any, expectOverride?: { v: any }) => {
    const key = cellKeyOf(rid, fid);
    const expectVal = expectOverride ? expectOverride.v : key in baseRef.current ? baseRef.current[key] : rowsRef.current.find((r) => r.id === rid)?.data[fid] ?? null;
    delete baseRef.current[key];
    setRows((rs) => rs.map((r) => (r.id === rid ? { ...r, data: { ...r.data, [fid]: v } } : r)));
    try {
      await api(`/rows/${rid}/cells`, { method: "PATCH", body: { changes: { [fid]: v }, expect: { [fid]: expectVal } } });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409 && e.data?.conflicts?.[0]) {
        const c = e.data.conflicts[0];
        setConflict({ rid, fid, field: fieldName(fid), mine: show(fid, c.mine), theirs: show(fid, c.theirs), by: e.data.by ?? null, mineRaw: v, theirsRaw: c.theirs });
        return;
      }
      toast(e.status === 429 ? tr("collab.too_fast") : e.message, { kind: "error" });
      reload();
    }
  };

  const dialog = conflict ? (
    <CellConflictDialog c={conflict}
      onMine={() => { const c = conflict; setConflict(null); void saveCell(c.rid, c.fid, c.mineRaw, { v: c.theirsRaw }); }}
      onTheirs={() => { const c = conflict; setConflict(null); setRows((rs) => rs.map((r) => (r.id === c.rid ? { ...r, data: { ...r.data, [c.fid]: c.theirsRaw } } : r))); void reload(); }} />
  ) : null;

  const rowTitle = (rid: string) => { const r = rows.find((x) => x.id === rid); const f0 = fields[0]; const v = r && f0 ? r.data[f0.id] : null; return v ? String(v).slice(0, 40) : "–"; };
  const notices = peers.filter((p) => p.editing && p.cell).reduce<{ key: string; color: string; text: string }[]>((acc, p) => {
    if (acc.some((a) => a.key === p.userId)) return acc;
    acc.push({ key: p.userId, color: p.color, text: p.cell ? tr("collab.editing_cell", { name: p.name, field: fieldName(p.cell.fieldId), row: rowTitle(p.cell.rowId) }) : tr("collab.editing_cell_nofield", { name: p.name }) });
    return acc;
  }, []);

  return { peers, connected, marks, notices, dialog, saveCell, protect, handlers: { onFocusCapture, onBlurCapture, onInputCapture }, Provider: CellMarksCtx.Provider };
}
