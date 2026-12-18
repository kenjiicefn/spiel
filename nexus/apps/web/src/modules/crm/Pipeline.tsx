// Kanban-Pipeline mit eigenem Drag & Drop (Feder-Animation über motion „layout“).
import { t as tr } from "../../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarClock, Plus, Trophy } from "lucide-react";
import { motion, AnimatePresence, spring, springSnappy } from "../../design/motion";
import { useMotionValue, animate } from "motion/react";
import { playUi } from "../../design/sounds";
import { api } from "../../api";
import { toast, Skeleton } from "../../components/ui";
import { eur0, fmtDate, todayIso, OwnerAvatar, stageColor, type Stage, type StageDef } from "./shared";

type Deal = any;
type Drag = { id: string; stage: Stage; index: number; w: number; h: number; ox: number; oy: number };

export function Pipeline({ guildId, stages: stageDefs, deals, setDeals, loading, onOpen, onNew, onLost }: {
  guildId: string; stages: StageDef[]; deals: Deal[]; setDeals: (d: Deal[]) => void; loading: boolean;
  onOpen: (d: Deal) => void; onNew: (stage: Stage) => void; onLost: (d: Deal) => void;
}) {
  const STAGES = useMemo(() => stageDefs.map((s) => ({ id: s.key, label: s.label, color: stageColor(stageDefs, s.key), probability: s.probability })), [stageDefs]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [confetti, setConfetti] = useState<{ x: number; y: number; key: number } | null>(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragRef = useRef<Drag | null>(null); dragRef.current = drag;
  const floatRef = useRef<HTMLDivElement>(null);

  const columns = useMemo(() => {
    const by: Record<string, Deal[]> = {};
    for (const s of STAGES) by[s.id] = [];
    for (const d of [...deals].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))) if (d.id !== drag?.id) by[d.stage]?.push(d);
    return by;
  }, [deals, drag?.id]);
  const dragged = drag ? deals.find((d) => d.id === drag.id) : null;

  const target = (px: number, py: number, cur: Drag): { stage: Stage; index: number } => {
    for (const s of STAGES) {
      const el = colRefs.current[s.id]; if (!el) continue;
      const r = el.getBoundingClientRect();
      if (px >= r.left && px <= r.right) {
        const cards = [...el.querySelectorAll<HTMLElement>("[data-deal]")];
        let index = 0;
        for (const c of cards) { const cr = c.getBoundingClientRect(); if (py > cr.top + cr.height / 2) index++; }
        return { stage: s.id, index };
      }
    }
    return { stage: cur.stage, index: cur.index };
  };

  const startPointer = (e: React.PointerEvent, deal: Deal) => {
    if (e.button !== 0) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    let started = false;
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        started = true;
        const idx = columns[deal.stage].findIndex((d) => d.id === deal.id);
        x.set(rect.left); y.set(rect.top);
        setDrag({ id: deal.id, stage: deal.stage, index: Math.max(0, idx), w: rect.width, h: rect.height, ox: sx - rect.left, oy: sy - rect.top });
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }
      const cur = dragRef.current; if (!cur) return;
      x.set(ev.clientX - cur.ox); y.set(ev.clientY - cur.oy);
      const t = target(ev.clientX, ev.clientY, cur);
      if (t.stage !== cur.stage || t.index !== cur.index) setDrag({ ...cur, ...t });
    };
    const up = async (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      document.body.style.cursor = ""; document.body.style.userSelect = "";
      if (!started) { onOpen(deal); return; }
      const cur = dragRef.current; if (!cur) return;
      // Feder ins Ziel: Platzhalter-Position anfliegen
      const ph = colRefs.current[cur.stage]?.querySelector<HTMLElement>("[data-placeholder]");
      if (ph) {
        const r = ph.getBoundingClientRect();
        await Promise.all([animate(x, r.left, spring), animate(y, r.top, spring)]);
      }
      const prevStage = deal.stage as Stage;
      // optimistisch übernehmen
      const col = columns[cur.stage].filter((d) => d.id !== deal.id).map((d) => d.id);
      col.splice(cur.index, 0, deal.id);
      const next = deals.map((d) => {
        const i = col.indexOf(d.id);
        if (i < 0) return d;
        return d.id === deal.id ? { ...d, stage: cur.stage, position: i, probability: prevStage !== cur.stage ? STAGES.find((x) => x.id === cur.stage)?.probability ?? d.probability : d.probability } : { ...d, position: i };
      });
      setDeals(next);
      setDrag(null);
      if (cur.stage === "gewonnen" && prevStage !== "gewonnen") {
        setConfetti({ x: ev.clientX, y: ev.clientY, key: Date.now() });
        playUi("cash");
      }
      try {
        await api(`/guilds/${guildId}/deals/${deal.id}/move`, { body: { stage: cur.stage, index: cur.index } });
        if (cur.stage === "verloren" && prevStage !== "verloren") onLost({ ...deal, stage: "verloren" });
      } catch (err: any) { toast(err.message, { kind: "error" }); }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  useEffect(() => { if (!confetti) return; const t = setTimeout(() => setConfetti(null), 1400); return () => clearTimeout(t); }, [confetti]);

  return (
    <div className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden">
      <div className="flex gap-3 h-full px-4 md:px-5 pb-5 pt-1 min-w-max max-md:snap-x max-md:snap-mandatory">
        {STAGES.map((s) => {
          const list = columns[s.id] ?? [];
          const all = deals.filter((d) => d.stage === s.id);
          const sum = all.reduce((a, d) => a + d.value_cents, 0);
          const weighted = all.reduce((a, d) => a + Math.round((d.value_cents * d.probability) / 100), 0);
          const over = drag?.stage === s.id;
          const closed = s.id === "gewonnen" || s.id === "verloren";
          return (
            <div key={s.id} className="w-[84vw] max-w-[320px] md:w-[272px] max-md:snap-start shrink-0 flex flex-col min-h-0 rounded-2xl transition-colors"
              style={{ background: over ? `color-mix(in oklab, ${s.color} 9%, var(--bg-hover))` : "color-mix(in oklab, var(--bg-2) 45%, transparent)", boxShadow: over ? `inset 0 0 0 1.5px color-mix(in oklab, ${s.color} 55%, transparent)` : "inset 0 0 0 1px var(--separator)" }}>
              <div className="px-3.5 pt-3 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color, boxShadow: `0 0 0 3px color-mix(in oklab, ${s.color} 22%, transparent)` }} />
                  <span className="font-semibold text-fg-strong text-[13.5px]">{s.label}</span>
                  <span className="text-[12px] text-fg-muted tabular-nums">{all.length}</span>
                  <div className="flex-1" />
                  {closed ? <span className="w-8 h-8 -mr-1" /> : <button aria-label={tr("crmPipeline.deal_in_label_anlegen", { label: s.label })} title={tr("crmPipeline.deal_anlegen")} onClick={() => onNew(s.id)} className="press w-8 h-8 -mr-1 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover"><Plus size={15} /></button>}
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-fg-strong tabular-nums tracking-tight" data-testid={`sum-${s.id}`}>{eur0(sum)}</span>
                  {!closed && sum > 0 && <span className="text-[11.5px] text-fg-muted tabular-nums" title={tr("crmPipeline.gewichtet_nach_wahrscheinlichkeit")}>gewichtet {eur0(weighted)}</span>}
                </div>
              </div>
              <div ref={(el) => { colRefs.current[s.id] = el; }} data-stage={s.id} className="flex-1 min-h-[80px] overflow-y-auto px-2.5 pb-3 flex flex-col gap-2">
                {loading && !deals.length && [0, 1].map((i) => <Skeleton key={i} className="h-[92px] !rounded-[14px]" style={{ animationDelay: `${i * 90}ms` }} />)}
                {list.map((d, i) => (
                  <FragmentWithPlaceholder key={d.id} show={over && drag!.index === i} h={drag?.h ?? 90}>
                    <motion.div layout="position" transition={springSnappy} data-deal={d.id}
                      onPointerDown={(e) => startPointer(e, d)}
                      onKeyDown={(e) => { if (e.key === "Enter") onOpen(d); }} tabIndex={0} role="button" aria-label={`Deal ${d.title}`}>
                      <DealCard guildId={guildId} d={d} />
                    </motion.div>
                  </FragmentWithPlaceholder>
                ))}
                {over && drag!.index >= list.length && <Placeholder h={drag!.h} />}
                {!loading && !list.length && !over && (
                  <div className="flex-1 min-h-[72px] rounded-[14px] border border-dashed border-[var(--separator)] flex items-center justify-center text-[12px] text-fg-muted text-center px-3">
                    {s.id === "gewonnen" ? <span className="inline-flex items-center gap-1.5"><Trophy size={13} />{tr("crmPipeline.hierher_ziehen_wenn_s_klappt")}</span> : tr("crmPipeline.keine_deals")}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {drag && dragged && createPortal(
        <motion.div ref={floatRef} className="fixed z-[80] pointer-events-none left-0 top-0" style={{ x, y, width: drag.w }}
          initial={{ rotate: 0, scale: 1 }} animate={{ rotate: 2.5, scale: 1.04 }} transition={springSnappy}>
          <div className="rounded-[14px]" style={{ boxShadow: "0 18px 40px -12px rgb(0 0 0 / .45)" }}><DealCard guildId={guildId} d={dragged} lifted /></div>
        </motion.div>, document.body)}
      <AnimatePresence>{confetti && <Confetti key={confetti.key} x={confetti.x} y={confetti.y} />}</AnimatePresence>
    </div>
  );
}

function FragmentWithPlaceholder({ show, h, children }: { show: boolean; h: number; children: React.ReactNode }) {
  return <>{show && <Placeholder h={h} />}{children}</>;
}
function Placeholder({ h }: { h: number }) {
  return <motion.div data-placeholder layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: h }} transition={springSnappy}
    className="rounded-[14px] shrink-0" style={{ background: "color-mix(in oklab, var(--brand) 10%, transparent)", border: "1.5px dashed color-mix(in oklab, var(--brand) 45%, transparent)" }} />;
}

export function DealCard({ guildId, d, lifted }: { guildId: string; d: Deal; lifted?: boolean }) {
  const overdue = d.expected_close && d.expected_close < todayIso() && !["gewonnen", "verloren"].includes(d.stage);
  return (
    <div className={`surface p-3 select-none cursor-grab active:cursor-grabbing ${lifted ? "" : "lift spotlight"}`} style={{ borderRadius: 14 }}>
      <div className="text-[13.5px] font-semibold text-fg-strong leading-snug line-clamp-2">{d.title}</div>
      {(d.company_name || d.contact_name) && <div className="text-[12.5px] text-fg-muted mt-0.5 truncate">{d.company_name ?? d.contact_name}</div>}
      <div className="flex items-center gap-2 mt-2.5">
        <span className="text-[13.5px] font-semibold tabular-nums text-fg-strong">{eur0(d.value_cents)}</span>
        {d.stage !== "gewonnen" && d.stage !== "verloren" && <span className="text-[11px] text-fg-muted tabular-nums">{d.probability} %</span>}
        <div className="flex-1" />
        {d.expected_close && (
          <span className={`inline-flex items-center gap-1 text-[11.5px] tabular-nums ${overdue ? "text-danger font-medium" : "text-fg-muted"}`} title={overdue ? tr("crmPipeline.abschlussdatum_ueberschritten") : tr("crmForms.erwarteter_abschluss")}>
            <CalendarClock size={12} />{fmtDate(d.expected_close, { day: "numeric", month: "short" })}
          </span>
        )}
        <OwnerAvatar guildId={guildId} userId={d.owner_id} size={20} />
      </div>
    </div>
  );
}

/** Dezentes CSS-Konfetti (Deal gewonnen). */
function Confetti({ x, y }: { x: number; y: number }) {
  const bits = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 26 + Math.random() * 0.4;
    const dist = 50 + Math.random() * 70;
    return { dx: Math.cos(a) * dist, dy: Math.sin(a) * dist - 40, r: Math.random() * 540 - 270, c: ["#30d158", "#ffd60a", "#0a84ff", "#ff9f0a", "#bf5af2", "#ff375f"][i % 6], w: 5 + Math.random() * 4, round: i % 3 === 0 };
  }), []);
  return createPortal(
    <motion.div className="fixed inset-0 pointer-events-none z-[90]" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <style>{`@keyframes nx-confetti{0%{transform:translate(-50%,-50%) scale(.4) rotate(0);opacity:1}70%{opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy) + 60px)) scale(1) rotate(var(--r));opacity:0}}
      @media (prefers-reduced-motion: reduce){.nx-confetti-bit{animation:none!important;opacity:0}}`}</style>
      {bits.map((b, i) => (
        <span key={i} className="nx-confetti-bit absolute" style={{ left: x, top: y, width: b.w, height: b.round ? b.w : b.w * 1.8, background: b.c, borderRadius: b.round ? 99 : 2,
          ["--dx" as any]: `${b.dx}px`, ["--dy" as any]: `${b.dy}px`, ["--r" as any]: `${b.r}deg`, animation: `nx-confetti 1.1s cubic-bezier(.2,.8,.3,1) forwards` }} />
      ))}
    </motion.div>, document.body);
}
