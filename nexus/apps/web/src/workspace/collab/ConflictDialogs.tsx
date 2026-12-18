import { GitMerge } from "lucide-react";
import { t as tr } from "../../i18n";
import { Modal, Button } from "../../components/ui";

export interface DocConflict { by: string | null; total: number; conflicts: { mine: string; theirs: string }[] }

const Side = ({ label, text, tone }: { label: string; text: string; tone: "mine" | "theirs" }) => (
  <div className="rounded-xl p-3 min-w-0 flex-1" style={{ background: tone === "mine" ? "color-mix(in oklab, var(--brand) 9%, transparent)" : "color-mix(in oklab, var(--warn) 10%, transparent)", border: "1px solid var(--separator)" }}>
    <div className="text-[11.5px] font-semibold text-fg-muted mb-1">{label}</div>
    <pre className="text-[12.5px] text-fg whitespace-pre-wrap break-words font-mono max-h-40 overflow-auto m-0">{text.trim() ? text : tr("collab.empty")}</pre>
  </div>
);

/** Echter Konflikt im Wiki: beide Fassungen der betroffenen Stellen, Wahl „meine“ oder „deren“. Alles Übrige ist schon zusammengeführt. */
export function DocConflictDialog({ c, onMine, onTheirs, onClose }: { c: DocConflict; onMine: () => void; onTheirs: () => void; onClose: () => void }) {
  const name = c.by ?? "";
  return (
    <Modal title={tr("collab.conflict_title")} icon={<GitMerge size={18} />} size="lg" onClose={onClose}
      subtitle={c.by ? tr("collab.conflict_text", { name, count: c.total }) : tr("collab.conflict_text_anon", { count: c.total })}
      footer={<>
        <Button kind="ghost" onClick={onClose}>{tr("collab.decide_later")}</Button>
        <Button kind="secondary" onClick={onTheirs} data-testid="collab-take-theirs">{tr("collab.take_theirs")}</Button>
        <Button onClick={onMine} data-testid="collab-keep-mine">{tr("collab.keep_mine")}</Button>
      </>}>
      <div className="flex flex-col gap-3" data-testid="collab-conflict">
        {c.conflicts.map((x, i) => (
          <div key={i} className="flex gap-2 max-md:flex-col">
            <Side label={tr("collab.mine")} text={x.mine} tone="mine" />
            <Side label={c.by ? tr("collab.theirs_by", { name }) : tr("collab.theirs")} text={x.theirs} tone="theirs" />
          </div>
        ))}
        {c.total > c.conflicts.length && <div className="text-[12.5px] text-fg-muted">{tr("collab.more_spots", { count: c.total - c.conflicts.length })}</div>}
      </div>
    </Modal>
  );
}

export interface CellConflict { rid: string; fid: string; field: string; mine: string; theirs: string; by: string | null; mineRaw: any; theirsRaw: any }

export function CellConflictDialog({ c, onMine, onTheirs }: { c: CellConflict; onMine: () => void; onTheirs: () => void }) {
  return (
    <Modal title={tr("collab.cell_conflict_title")} icon={<GitMerge size={18} />} size="sm" onClose={onTheirs}
      subtitle={c.by ? tr("collab.cell_conflict_text", { name: c.by, field: c.field }) : tr("collab.cell_conflict_text_anon", { field: c.field })}
      footer={<>
        <Button kind="secondary" onClick={onTheirs} data-testid="collab-cell-theirs">{tr("collab.cell_keep_theirs")}</Button>
        <Button onClick={onMine} data-testid="collab-cell-mine">{tr("collab.cell_keep_mine")}</Button>
      </>}>
      <div className="flex flex-col gap-2.5" data-testid="collab-cell-conflict">
        <Side label={tr("collab.cell_now")} text={c.theirs} tone="theirs" />
        <Side label={tr("collab.cell_mine")} text={c.mine} tone="mine" />
      </div>
    </Modal>
  );
}
