// CRM „Plus“: Prognose, Pipelines verwalten, Duplikate zusammenführen, offene Aufgaben.
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CalendarClock, CheckSquare, Copy, GitMerge, Layers, Plus, Trash2, X } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, IconButton, Input, Modal, Skeleton, Spinner, confirmDialog, toast } from "../../components/ui";
import { motion, springSnappy } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { HubEmpty, rise } from "../tasks/hubkit";
import { InitialsAvatar, contactName, eur0, fmtDate, relTime, stageColor, useHubData, type PipelineDef } from "./shared";

// ------------------------------------------------------------------ Prognose
const monthLabel = (m: string) => (m === "none" ? "Ohne Termin" : new Date(m + "-15").toLocaleDateString("de-DE", { month: "short", year: "2-digit" }));
export function ForecastCard({ guildId, pipelineId, onClose }: { guildId: string; pipelineId?: string; onClose: () => void }) {
  const f = useHubData<any>(guildId, ["crm"], `/guilds/${guildId}/deals/forecast${pipelineId ? `?pipeline_id=${pipelineId}` : ""}`, null);
  const max = Math.max(1, ...(f.data?.months ?? []).map((m: any) => m.cents));
  return (
    <div className="mx-4 md:mx-5 mb-3 surface p-4" data-testid="forecast">
      <div className="flex items-center gap-2">
        <div className="text-[13.5px] font-semibold text-fg-strong">Prognose nach Abschlussmonat</div>
        <span className="text-[12px] text-fg-muted">Wert × Wahrscheinlichkeit</span>
        <div className="flex-1" />
        {f.data && <span className="text-[13px] tabular-nums text-fg-muted">gewichtet <b className="text-fg-strong">{eur0(f.data.weighted_cents)}</b> von {eur0(f.data.total_cents)}</span>}
        <IconButton label="Prognose schließen" size="sm" onClick={onClose}><X size={14} /></IconButton>
      </div>
      {!f.data ? <Skeleton className="h-20 mt-3" /> : !f.data.months.length ? <div className="text-[13px] text-fg-muted py-5 text-center">Keine offenen Deals – nichts zu prognostizieren.</div> : (
        <div className="mt-3 flex items-end gap-3 overflow-x-auto pb-1">
          {f.data.months.map((m: any, i: number) => (
            <div key={m.month} className="flex flex-col items-center min-w-[64px] flex-1" title={`${m.count} Deal(s) · ${eur0(m.cents)} gesamt · gewichtet ${eur0(m.weighted)}`}>
              <div className="text-[11.5px] tabular-nums text-fg-strong font-medium mb-1">{eur0(m.weighted)}</div>
              <div className="w-full h-[72px] flex items-end rounded-md overflow-hidden" style={{ background: "var(--bg-3)" }}>
                <div className="w-full relative" style={{ height: `${Math.max(6, (m.cents / max) * 100)}%`, background: "color-mix(in oklab, var(--brand) 30%, transparent)" }}>
                  <motion.div className="absolute bottom-0 left-0 right-0" style={{ background: "var(--brand)" }} initial={{ height: 0 }} animate={{ height: `${m.cents ? (m.weighted / m.cents) * 100 : 0}%` }} transition={{ ...springSnappy, delay: i * 0.03 }} />
                </div>
              </div>
              <div className="text-[11.5px] text-fg-muted mt-1 whitespace-nowrap">{monthLabel(m.month)}</div>
              <div className="text-[11px] text-fg-subtle tabular-nums">{m.count}×</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Pipelines verwalten
type EditStage = { key?: string; label: string; probability: number };
export function PipelineManager({ guildId, pipelines, onClose, onChanged }: { guildId: string; pipelines: PipelineDef[]; onClose: () => void; onChanged: (activeId?: string) => void }) {
  const [sel, setSel] = useState<string>(pipelines[0]?.id ?? "");
  const cur = pipelines.find((p) => p.id === sel);
  const [name, setName] = useState(cur?.name ?? "");
  const [stages, setStages] = useState<EditStage[]>([]);
  const [lost, setLost] = useState("Verloren"), [won, setWon] = useState("Gewonnen");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!cur) return;
    setName(cur.name);
    setStages(cur.stages.filter((s) => s.kind === "open").map((s) => ({ key: s.key, label: s.label, probability: s.probability })));
    setWon(cur.stages.find((s) => s.kind === "won")?.label ?? "Gewonnen"); setLost(cur.stages.find((s) => s.kind === "lost")?.label ?? "Verloren");
  }, [sel, pipelines]);
  const move = (i: number, d: number) => setStages((s) => { const n = [...s]; const j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const save = async () => {
    if (!cur) return;
    setBusy(true);
    try {
      await api(`/guilds/${guildId}/pipelines/${cur.id}`, { method: "PATCH", body: { name, stages: [...stages.map((s) => ({ ...s, probability: Number(s.probability) || 0 })), { key: "gewonnen", label: won }, { key: "verloren", label: lost }] } });
      playUi("success"); toast("Pipeline gespeichert", { kind: "success" }); onChanged(cur.id);
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const create = async () => {
    try {
      const p = await api<PipelineDef>(`/guilds/${guildId}/pipelines`, { body: { name: "Neue Pipeline", stages: [{ label: "Erstkontakt", probability: 10 }, { label: "Gespräch", probability: 40 }, { label: "Angebot", probability: 70 }] } });
      onChanged(p.id); setSel(p.id);
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const del = async () => {
    if (!cur || !(await confirmDialog({ title: `Pipeline „${cur.name}“ löschen?`, text: "Das geht nur, wenn sie keine Deals mehr enthält.", confirm: "Löschen", danger: true }))) return;
    try { await api(`/guilds/${guildId}/pipelines/${cur.id}`, { method: "DELETE" }); onChanged(); setSel(pipelines.find((p) => p.id !== cur.id)?.id ?? ""); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <Modal title="Pipelines verwalten" subtitle="Phasen und Abschlusswahrscheinlichkeit je Pipeline" icon={<Layers size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" icon={<Trash2 size={14} />} onClick={del} disabled={pipelines.length < 2}>Pipeline löschen</Button><div className="flex-1" /><Button kind="secondary" onClick={onClose}>Schließen</Button><Button loading={busy} onClick={save}>Speichern</Button></>}>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {pipelines.map((p) => <button key={p.id} onClick={() => setSel(p.id)} className={`press h-8 px-3 rounded-full text-[13px] border ${sel === p.id ? "bg-brand text-brand-fg border-transparent" : "border-[var(--separator)] text-fg hover:bg-bg-hover"}`}>{p.name}</button>)}
        <button onClick={create} className="press h-8 px-3 rounded-full text-[13px] border border-dashed border-[var(--separator)] text-fg-muted hover:text-fg-strong inline-flex items-center gap-1"><Plus size={13} />Neue Pipeline</button>
      </div>
      {cur && <>
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="section-label mb-2">Offene Phasen</div>
        <div className="space-y-1.5">
          {stages.map((s, i) => (
            <div key={s.key ?? i} className="flex items-center gap-2 surface p-1.5 pl-3" style={{ borderRadius: 12 }}>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: stageColor([...stages.map((x, j) => ({ key: x.key ?? String(j), label: x.label, probability: x.probability, kind: "open" as const }))], s.key ?? String(i)) }} />
              <input aria-label={`Phase ${i + 1} Name`} className="flex-1 min-w-0 bg-transparent outline-none text-[14px] text-fg-strong" value={s.label} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Phasenname" />
              <input aria-label={`Phase ${i + 1} Wahrscheinlichkeit`} className="field h-8 w-[64px] text-right tabular-nums" inputMode="numeric" value={s.probability} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, probability: Number(e.target.value.replace(/\D/g, "")) || 0 } : x)))} />
              <span className="text-[12.5px] text-fg-muted w-3">%</span>
              <IconButton label="Nach oben" size="sm" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp size={14} /></IconButton>
              <IconButton label="Nach unten" size="sm" onClick={() => move(i, 1)} disabled={i === stages.length - 1}><ArrowDown size={14} /></IconButton>
              <IconButton label="Phase entfernen" size="sm" tone="danger" onClick={() => setStages(stages.filter((_, j) => j !== i))} disabled={stages.length < 2}><X size={14} /></IconButton>
            </div>
          ))}
        </div>
        <Button kind="secondary" size="sm" className="mt-2" icon={<Plus size={14} />} onClick={() => setStages([...stages, { label: "", probability: 50 }])}>Phase hinzufügen</Button>
        <div className="grid grid-cols-2 gap-x-3 mt-4">
          <Input label="Abschluss-Phase (gewonnen)" value={won} onChange={(e) => setWon(e.target.value)} hint="100 %" />
          <Input label="Abschluss-Phase (verloren)" value={lost} onChange={(e) => setLost(e.target.value)} hint="0 %" />
        </div>
        <p className="text-[12px] text-fg-muted">Phasen mit Deals lassen sich nur entfernen, wenn du die Deals vorher verschiebst. Die Wahrscheinlichkeit gewichtet die Prognose.</p>
      </>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Duplikate
export function DuplicatesModal({ guildId, kind, onClose }: { guildId: string; kind: "companies" | "contacts"; onClose: () => void }) {
  const [groups, setGroups] = useState<any[] | null>(null);
  const [keep, setKeep] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const load = async () => { try { const g = await api<any[]>(`/guilds/${guildId}/crm/duplicates?kind=${kind}`); setGroups(g); setKeep(Object.fromEntries(g.map((x, i) => [i, x.ids[0]]))); } catch (e: any) { toast(e.message, { kind: "error" }); setGroups([]); } };
  useEffect(() => { load(); }, []);
  const merge = async (i: number) => {
    const g = groups![i];
    if (!(await confirmDialog({ title: "Zusammenführen?", text: "Deals, Belege und Aktivitäten wandern zum behaltenen Datensatz, die anderen werden gelöscht. Das lässt sich nicht rückgängig machen.", confirm: "Zusammenführen", danger: true }))) return;
    setBusy(i);
    try { await api(`/guilds/${guildId}/crm/duplicates/merge`, { body: { kind, keep_id: keep[i], remove_ids: g.ids.filter((x: string) => x !== keep[i]) } }); playUi("success"); toast("Zusammengeführt", { kind: "success" }); await load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(null); }
  };
  return (
    <Modal title={kind === "companies" ? "Doppelte Firmen" : "Doppelte Kontakte"} subtitle="Erkannt an Name, E-Mail, Telefon, USt-IdNr. oder Website" icon={<GitMerge size={18} />} size="lg" onClose={onClose}
      footer={<Button kind="secondary" onClick={onClose}>Schließen</Button>}>
      {!groups ? <div className="flex justify-center py-10"><Spinner /></div> : !groups.length ? <HubEmpty compact icon={<Copy size={26} />} color="#30d158" title="Keine Duplikate gefunden" text="Deine Daten sehen sauber aus." /> : (
        <div className="space-y-3">
          {groups.map((g, i) => (
            <div key={g.ids.join()} className="surface p-3" style={rise(i).style}>
              <div className="flex items-center gap-2 mb-2"><Badge tone="warn">{g.reasons.join(" · ")}</Badge><div className="flex-1" /><Button size="sm" loading={busy === i} icon={<GitMerge size={14} />} onClick={() => merge(i)}>Zusammenführen</Button></div>
              {g.records.map((r: any) => (
                <label key={r.id} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-bg-hover cursor-pointer">
                  <input type="radio" name={`keep-${i}`} checked={keep[i] === r.id} onChange={() => setKeep({ ...keep, [i]: r.id })} className="accent-[var(--brand)]" aria-label={`${r.name ?? contactName(r)} behalten`} />
                  <InitialsAvatar name={r.name ?? contactName(r)} size={26} square={kind === "companies"} />
                  <span className="min-w-0 flex-1"><span className="block text-[13.5px] text-fg-strong truncate">{r.name ?? contactName(r)}</span><span className="block text-[12px] text-fg-muted truncate">{[r.email, r.phone, r.vat_id, r.city, r.company_name].filter(Boolean).join(" · ") || "–"}</span></span>
                  {keep[i] === r.id && <Badge tone="ok">bleibt</Badge>}
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Aufgaben (offene Aktivitäten vom Typ „Aufgabe“)
export function TasksTab({ guildId, onOpen }: { guildId: string; onOpen: (r: { kind: "contact" | "company" | "deal"; id: string }) => void }) {
  const [mine, setMine] = useState(false);
  const t = useHubData<any[]>(guildId, ["crm"], `/guilds/${guildId}/activities/tasks${mine ? "?mine=1" : ""}`, []);
  const now = Date.now();
  const rows = useMemo(() => t.data, [t.data]);
  const done = async (a: any) => { await api(`/guilds/${guildId}/activities/${a.id}`, { method: "PATCH", body: { done: true } }); playUi("complete"); t.reload(); };
  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-5 pb-6 pt-3">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => setMine(false)} className={`press h-7 px-3 rounded-full text-[12.5px] border ${!mine ? "bg-brand text-brand-fg border-transparent" : "border-[var(--separator)] text-fg"}`}>Alle</button>
        <button onClick={() => setMine(true)} className={`press h-7 px-3 rounded-full text-[12.5px] border ${mine ? "bg-brand text-brand-fg border-transparent" : "border-[var(--separator)] text-fg"}`}>Von mir</button>
      </div>
      {t.loading && !rows.length ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
        : !rows.length ? <HubEmpty icon={<CheckSquare size={28} />} color="#ff9f0a" title="Keine offenen Aufgaben" text="Lege bei einem Kontakt, einer Firma oder einem Deal eine Aufgabe mit Fälligkeit an – sie erscheint hier." />
        : <div className="surface overflow-hidden">{rows.map((a, i) => {
          const overdue = a.due_at && new Date(a.due_at).getTime() < now;
          const ref = a.deal_id ? { kind: "deal" as const, id: a.deal_id } : a.contact_id ? { kind: "contact" as const, id: a.contact_id } : { kind: "company" as const, id: a.company_id };
          return (
            <div key={a.id} style={rise(i).style} className={`${rise(i).className} flex items-center gap-3 px-3.5 py-2.5 border-b border-[var(--separator)] last:border-0`}>
              <input type="checkbox" onChange={() => done(a)} className="accent-[var(--brand)] w-4 h-4" aria-label={`Aufgabe erledigt: ${a.body}`} />
              <button onClick={() => onOpen(ref)} className="min-w-0 flex-1 text-left"><div className="text-[14px] text-fg-strong truncate">{a.body}</div><div className="text-[12.5px] text-fg-muted truncate">{[a.deal_title, a.contact_name, a.company_name].filter(Boolean).join(" · ") || "–"}</div></button>
              {a.due_at ? <span className={`inline-flex items-center gap-1 text-[12.5px] tabular-nums whitespace-nowrap ${overdue ? "text-danger font-medium" : "text-fg-muted"}`}><CalendarClock size={13} />{fmtDate(a.due_at)}</span> : <span className="text-[12px] text-fg-subtle">{relTime(a.at)}</span>}
            </div>
          );
        })}</div>}
    </div>
  );
}

