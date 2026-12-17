// „Mit Claude“-Knopf mit Menü der Schnellaktionen eines Moduls. Tastatur: Enter/Leertaste/Pfeil öffnet, Pfeile wählen, Esc schließt.
import { t } from "../../i18n";
import { useEffect, useId, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "../../components/ui";
import { Floating } from "../../chat/Floating";
import { AssistDialog } from "./AssistDialog";
import { loadCatalog, type AssistItem, type Catalog, type CatalogAction } from "./shared";

export function AssistMenu({ guildId, items, label, compact, size = "sm", kind = "secondary", testId = "assist-menu" }: {
  guildId: string; items: AssistItem[]; label?: string; compact?: boolean; size?: "sm" | "md"; kind?: "secondary" | "ghost" | "glass"; testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [run, setRun] = useState<{ action: CatalogAction; item: AssistItem } | null>(null);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => { if (open && !cat) { setFailed(false); loadCatalog(guildId).then(setCat).catch(() => setFailed(true)); } }, [open, cat, guildId]);
  const rows = items.map((it) => ({ it, a: cat?.actions.find((x) => x.id === it.action) })).filter((r): r is { it: AssistItem; a: CatalogAction } => !!r.a);
  const enabled = !!cat?.available;
  const choose = (r: { it: AssistItem; a: CatalogAction }) => { setOpen(false); setRun({ action: r.a, item: r.it }); };
  const close = () => { setOpen(false); btn.current?.focus(); };

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % Math.max(rows.length, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + rows.length) % Math.max(rows.length, 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(rows.length - 1); }
    else if ((e.key === "Enter" || e.key === " ") && enabled && rows[active]) { e.preventDefault(); choose(rows[active]); }
    else if (e.key === "Tab") close();
  };
  useEffect(() => { if (open) { setActive(0); setTimeout(() => document.getElementById(menuId)?.focus(), 0); } }, [open, menuId]);

  return (
    <>
      <Button ref={btn} kind={kind} size={size} icon={<Sparkles size={size === "sm" ? 14 : 15} />} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
        aria-label={t("assist.btn_aria")} title={t("assist.btn_aria")} data-testid={testId}
        onClick={(e) => { setAnchor(e.currentTarget); setOpen((o) => !o); }}
        onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); setAnchor(e.currentTarget); setOpen(true); } }}>
        {!compact && (label ?? t("assist.btn"))}
      </Button>
      {open && (
        <Floating anchor={anchor} onClose={close} placement="bottom-end" offset={6}>
          <div id={menuId} role="menu" tabIndex={-1} aria-label={t("assist.menu_title")} onKeyDown={onMenuKey} data-testid="assist-popup" className="glass-strong rounded-2xl p-1.5 w-[300px] max-w-[calc(100vw-24px)] shadow-3 outline-none">
            <div className="px-2.5 pt-1.5 pb-1 text-[12px] text-fg-subtle">{t("assist.menu_hint")}</div>
            {!cat && !failed && <div className="px-3 py-3 text-[13px] text-fg-muted flex items-center gap-2" role="status">{t("assist.loading")}</div>}
            {failed && <div className="px-3 py-3 text-[13px] text-danger" role="alert">{t("assist.unavail_generic")}</div>}
            {cat && !enabled && <div className="px-3 py-2.5 text-[12.5px] text-fg-muted leading-snug" role="note" data-testid="assist-unavailable">{t(`assist.unavail_${cat.reason ?? "generic"}`)}</div>}
            {cat && rows.map((r, i) => (
              <button key={r.it.action + i} type="button" role="menuitem" disabled={!enabled} aria-disabled={!enabled} data-testid={`assist-item-${r.a.id}`}
                onMouseEnter={() => setActive(i)} onClick={() => choose(r)}
                className={`w-full text-left rounded-xl px-2.5 py-2 min-h-11 flex flex-col justify-center transition-colors disabled:opacity-50 ${i === active ? "bg-bg-hover" : ""}`}>
                <span className="text-[13.5px] font-medium text-fg-strong">{t(`assist.a.${r.a.id}.label`)}</span>
                <span className="text-[12px] text-fg-muted leading-snug">{t(`assist.a.${r.a.id}.desc`)}</span>
              </button>
            ))}
          </div>
        </Floating>
      )}
      {run && <AssistDialog guildId={guildId} action={run.action} item={run.item} onClose={() => { setRun(null); btn.current?.focus(); }} />}
    </>
  );
}

/** Dialog direkt öffnen (z. B. aus der Befehlspalette). */
export function AssistRunner({ guildId, item, onClose }: { guildId: string; item: AssistItem; onClose: () => void }) {
  const [action, setAction] = useState<CatalogAction | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { loadCatalog(guildId).then((c) => { const a = c.actions.find((x) => x.id === item.action); if (a) setAction(a); else setErr(true); }).catch(() => setErr(true)); }, [guildId, item.action]);
  useEffect(() => { if (err) onClose(); }, [err, onClose]);
  return action ? <AssistDialog guildId={guildId} action={action} item={item} onClose={onClose} /> : null;
}
