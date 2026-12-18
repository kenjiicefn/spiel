// Server-Statistiken: Aktivität, Engagement, Sprachkanäle, Claude-Nutzung und Effektivität der Datenbanken.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import { Users, MessageSquare, Activity, Mic, HardDrive, Bot, Download, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import { api } from "../api";
import { useStore } from "../store";
import { Avatar, IconButton, Badge } from "./ui";
import { PageHeader, type SettingsItem } from "../settings/kit";
import { StatTile, ChartCard, LineChart, ColumnChart, Heatmap, BarList, SegmentBar, RangePicker, dayLabel, weekLabel, fmtNum, fmtMinutes } from "./Charts";

const fmtBytes = (b: number) => { const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return `${fmtNum(Math.round(b * 10) / 10)} ${u[i]}`; };
const fmtHours = (h: number | null) => (h == null ? "–" : h < 48 ? `${fmtNum(h)} Std.` : tr("insights.v_tage", { v: fmtNum(Math.round(h / 2.4) / 10) }));
const fmtUsd = (n: number) => new Intl.NumberFormat(getLocale(), { style: "currency", currency: "USD" }).format(n);

export default function Insights({ guild, item }: { guild: any; item?: SettingsItem }) {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setErr("");
    api(`/guilds/${guild.id}/insights?days=${days}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`).then(setD).catch((e) => setErr(e.message));
  }, [guild.id, days, tick]);

  const exportCsv = () => {
    if (!d) return;
    const head = ["Tag", "Nachrichten", "Claude-Nachrichten", "Aktive Mitglieder", "Sprachminuten", "Beitritte", "Austritte"];
    const lines = [head.join(";"), ...d.daily.map((x: any) => [x.day, x.messages, x.claude, x.active, Math.round(x.voice), x.joins, x.leaves].join(";"))];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv" }));
    a.download = `${guild.name}-statistik-${days}t.csv`; a.click();
  };

  const s = d?.summary;
  const spark = (k: string) => (d?.daily ?? []).map((x: any) => Number(x[k]) || 0);
  // Mitgliederzahl rückwärts aus Beitritten/Austritten rekonstruiert
  const memberSpark = useMemo(() => {
    if (!d) return [];
    let n = d.summary.members; const out: number[] = [];
    for (let i = d.daily.length - 1; i >= 0; i--) { out.unshift(n); n -= (d.daily[i].joins ?? 0) - (d.daily[i].leaves ?? 0); }
    return out;
  }, [d]);
  return (
    <div className="viz-root">
      <PageHeader item={item} title={tr("insights.server_statistiken")} description={tr("insights.vergleichswerte_beziehen_sich_auf_die", { days })}
        actions={<>
          <RangePicker value={days} onChange={setDays} />
          <IconButton label={tr("insights.aktualisieren")} size="sm" className="max-md:!w-11 max-md:!h-11" onClick={() => setTick(tick + 1)}><RefreshCw size={15} /></IconButton>
          <IconButton label={tr("insights.als_csv_exportieren")} size="sm" className="max-md:!w-11 max-md:!h-11" onClick={exportCsv}><Download size={15} /></IconButton>
        </>} />
      {err && <div className="text-danger text-sm">{err}</div>}
      {!d && !err && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-[118px]" />)}<div className="skeleton h-[260px] col-span-2 lg:col-span-4" /></div>}
      {s && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile icon={<Users size={13} />} label={tr("guildSettings.mitglieder")} value={fmtNum(s.members)} sub={tr("insights.joins_leaves_im_zeitraum", { joins: s.joins, leaves: s.leaves })} spark={memberSpark} />
            <StatTile icon={<MessageSquare size={13} />} label={tr("insights.nachrichten")} value={fmtNum(s.messages)} delta={s.messagesDelta} spark={spark("messages")} />
            <StatTile icon={<Activity size={13} />} label={tr("insights.aktive_mitglieder")} value={fmtNum(s.activeMembers)} delta={s.activeDelta} sub={`${fmtNum(s.engagement)} % Engagement`} spark={spark("active")} />
            <StatTile icon={<Mic size={13} />} label={tr("insights.sprachkanal_zeit")} value={fmtMinutes(s.voiceMinutes)} delta={s.voiceDelta} sub={`${s.voiceUsers} Personen`} spark={spark("voice")} />
          </div>

          <ChartCard title={tr("insights.nachrichten_pro_tag")} subtitle={tr("insights.menschen_und_claude")} table={{ head: ["Tag", "Nachrichten", "Claude", "Aktive"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.messages, x.claude, x.active]) }}>
            <LineChart data={d.daily} xKey="day" xFormat={dayLabel} series={[
              { key: "messages", label: "Team", color: "var(--series-1)" },
              { key: "claude", label: "Claude", color: "var(--series-2)" },
            ]} />
          </ChartCard>

          <div className="grid lg:grid-cols-2 gap-3">
            <ChartCard title={tr("insights.aktive_mitglieder_pro_tag")} subtitle={tr("insights.mindestens_eine_nachricht")} table={{ head: ["Tag", "Aktive"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.active]) }}>
              <LineChart data={d.daily} xKey="day" xFormat={dayLabel} height={170} series={[{ key: "active", label: tr("insights.aktive_mitglieder"), color: "var(--series-1)" }]} />
            </ChartCard>
            <ChartCard title={tr("insights.beitritte_und_austritte")} table={{ head: ["Tag", "Beitritte", "Austritte"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.joins, x.leaves]) }}>
              <ColumnChart data={d.daily} xKey="day" xFormat={dayLabel} height={170} series={[
                { key: "joins", label: tr("insights.beitritte"), color: "var(--series-3)" },
                { key: "leaves", label: tr("insights.austritte"), color: "var(--series-2)" },
              ]} />
            </ChartCard>
          </div>

          <div className="grid lg:grid-cols-[auto_1fr] gap-3">
            <ChartCard title={tr("insights.wann_euer_team_aktiv_ist")} subtitle={tr("insights.nachrichten_nach_wochentag_und_uhrzeit")}
              table={{ head: ["Wochentag", "Stunde", "Nachrichten"], rows: [...d.heat].sort((a: any, b: any) => b.n - a.n).map((h: any) => [["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][h.dow], `${h.hour} Uhr`, h.n]) }}>
              <Heatmap cells={d.heat} />
            </ChartCard>
            <ChartCard title={tr("guildSettings.sprachkanaele")} subtitle={tr("insights.minuten_im_zeitraum")}>
              <BarList items={d.voiceChannels.map((c: any) => ({ key: c.id, label: `🔊 ${c.name}`, value: Math.round(c.minutes) }))} format={fmtMinutes} color="var(--series-3)" />
            </ChartCard>
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <ChartCard title={tr("insights.aktivste_kanaele")}>
              <BarList items={d.topChannels.map((c: any) => ({ key: c.id, label: `#${c.name}`, value: c.messages }))} />
            </ChartCard>
            <ChartCard title={tr("insights.aktivste_mitglieder")} table={{ head: ["Mitglied", "Nachrichten", "Sprachminuten"], rows: d.topMembers.map((m: any) => [m.display_name, m.messages, Math.round(m.voice)]) }}>
              <BarList items={d.topMembers.map((m: any) => ({ key: m.id, label: <span className="flex items-center gap-2"><Avatar user={m} size={20} />{m.display_name}{m.is_bot && <Badge tone="brand">{tr("chatMessageItem.ki")}</Badge>}</span>, value: m.messages, hint: tr("insights.v_im_sprachkanal", { v: fmtMinutes(m.voice) }) }))} />
            </ChartCard>
          </div>

          <ClaudeSection c={d.claude} claudeMessages={s.claudeMessages} />
          <Productivity items={d.productivity} days={days} />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile icon={<HardDrive size={13} />} label={tr("insights.speicher_gesamt")} value={fmtBytes(s.storageBytes)} sub={`${fmtNum(s.files)} Dateien`} />
            <StatTile label={tr("insights.neu_hochgeladen")} value={fmtBytes(s.newBytes)} sub={`${fmtNum(s.newFiles)} Dateien`} />
            <StatTile label={tr("insights.wiki_seiten")} value={fmtNum(s.docs)} sub={`${s.docsUpdated} bearbeitet`} />
            <StatTile label="Engagement" value={`${fmtNum(s.engagement)} %`} sub={tr("insights.aktive_mitglieder_alle")} />
          </div>
        </div>
      )}
    </div>
  );
}

function ClaudeSection({ c, claudeMessages }: { c: any; claudeMessages: number }) {
  // Aufträge ohne API-Key (unconfigured) zählen weder als Erfolg noch als Fehler
  const success = c.ok + c.failed ? Math.round((c.ok / (c.ok + c.failed)) * 1000) / 10 : null;
  const tokens = c.tokens.input + c.tokens.output + c.tokens.cacheRead + c.tokens.cacheWrite;
  return (
    <section className="surface p-4">
      <h3 className="text-[14px] font-semibold text-fg-strong flex items-center gap-2 mb-3"><span className="w-6 h-6 rounded-lg flex items-center justify-center bg-claude/15 text-claude"><Bot size={14} /></span> {tr("insights.claude_im_workspace")}</h3>
      {!c.runs ? <p className="text-sm text-fg-muted">{tr("insights.im_zeitraum_gab_es_keine")}</p> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Mini label={tr("insights.auftraege")} value={fmtNum(c.runs)} sub={c.ok + c.failed < c.runs ? `${c.runs - c.ok - c.failed} ohne API-Key` : c.abo ? tr("insights.abo_ueber_eigenes_abo", { abo: c.abo }) : `${c.automation} durch Automationen`} />
            <Mini label={tr("insights.erfolgsquote")} value={success == null ? "–" : `${fmtNum(success)} %`} sub={c.failed ? `${c.failed} fehlgeschlagen` : "keine Fehler"} />
            <Mini label={tr("insights.werkzeug_aufrufe")} value={fmtNum(c.tool_calls)} sub={`Ø ${fmtNum(Math.round(c.avg_turns * 10) / 10)} Schritte je Auftrag`} />
            <Mini label={tr("insights.dauer")} value={`${fmtNum(Math.round(c.avg_seconds))} s`} sub={`${fmtNum(claudeMessages)} Antworten`} />
            <Mini label={tr("insights.datenbank_aenderungen")} value={fmtNum(c.dbActions)} sub={c.dbActionsTotal ? tr("insights.v_aller_aenderungen", { v: Math.round((c.dbActions / c.dbActionsTotal) * 100) }) : undefined} />
            <Mini label="Tokens" value={fmtNum(tokens)} sub={`${fmtNum(c.tokens.input)} ein · ${fmtNum(c.tokens.output)} aus`} />
            <Mini label={tr("insights.cache_treffer")} value={fmtNum(c.tokens.cacheRead)} sub={tr("insights.tokens_aus_dem_cache_gelesen")} />
            <Mini label={tr("insights.geschaetzte_kosten")} value={fmtUsd(c.cost)} sub={c.abo ? "nur API-Aufträge; Abo-Aufträge kosten nichts extra" : c.costKnown ? tr("insights.listenpreise_der_api") : tr("insights.unvollstaendig_unbekanntes_modell")} />
          </div>
        </>
      )}
    </section>
  );
}
const Mini = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="rounded-xl p-3 min-w-0 bg-bg-0"><div className="text-[12px] text-fg-muted truncate">{label}</div><div className="text-[19px] leading-tight mt-1 font-semibold text-fg-strong tabular-nums truncate" style={{ fontFamily: "var(--font-display)" }}>{value}</div>{sub && <div className="text-[11.5px] text-fg-muted leading-snug line-clamp-2 mt-0.5">{sub}</div>}</div>
);

function Productivity({ items, days }: { items: any[]; days: number }) {
  const { setState, guildId } = useStore();
  const [sel, setSel] = useState(0);
  const t = items[Math.min(sel, items.length - 1)];
  const parts = useMemo(() => {
    if (!t) return [];
    const mid = t.options.filter((o: string) => !t.done.includes(o) && !t.lost.includes(o));
    const counted = t.options.reduce((a: number, o: string) => a + (t.byOption[o] ?? 0), 0);
    const none = t.total > counted ? [{ label: tr("insights.ohne_wert"), value: t.total - counted, color: "var(--text-secondary)" }] : [];
    return [...none, ...t.options.map((o: string) => ({
      label: o, value: t.byOption[o] ?? 0,
      color: t.done.includes(o) ? "var(--good)" : t.lost.includes(o) ? "var(--bad)" : `var(--seq-${Math.min(4, 1 + Math.round((mid.indexOf(o) / Math.max(1, mid.length - 1)) * 3))})`,
    }))];
  }, [t]);
  return (
    <section className="surface p-4">
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <h3 className="text-[14px] font-semibold text-fg-strong flex-1 flex items-center gap-2"><span className="w-6 h-6 rounded-lg flex items-center justify-center bg-ok/15 text-ok"><CheckCircle2 size={14} /></span> {tr("insights.effektivitaet")}</h3>
        {items.length > 1 && (
          <div className="flex gap-1 flex-wrap p-0.5 rounded-[10px] bg-bg-3">{items.map((x, i) => <button key={x.tableId} onClick={() => setSel(i)} className={`press px-2.5 h-6 max-md:h-10 max-md:px-3.5 rounded-lg text-[12px] font-medium ${i === sel ? "text-fg-strong shadow-1" : "text-fg-muted hover:text-fg"}`} style={i === sel ? { background: "var(--glass-strong)" } : undefined}>{x.name}</button>)}</div>
        )}
      </div>
      {!t ? <p className="text-sm text-fg-muted">{tr("insights.lege_eine_datenbank_mit_einem")}</p> : (
        <>
          <p className="text-[12px] text-fg-muted mb-3">Tabelle „{t.name}", Feld „{t.field}". Als erledigt zählt: {t.done.join(", ")}{t.lost.length ? `; als verloren: ${t.lost.join(", ")}` : ""}.
            {t.channelId && <button className="ml-2 text-[var(--link)] hover:underline" onClick={() => { setState({ channelId: t.channelId, guildId }); useStore.getState().openModal(""); }}>{tr("insights.tabelle_oeffnen")}</button>}</p>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
            <Mini label={tr("insights.offen")} value={fmtNum(t.open)} sub={tr("insights.von_v", { v: fmtNum(t.total) })} />
            <div className="rounded-xl p-3 min-w-0 bg-bg-0">
              <div className="text-[12px] text-fg-muted">{tr("insights.ueberfaellig")}</div>
              <div className="text-[19px] leading-tight mt-1 font-semibold text-fg-strong tabular-nums flex items-center gap-1.5" style={{ fontFamily: "var(--font-display)" }}>{t.overdue > 0 && <AlertTriangle size={16} style={{ color: "var(--bad)" }} aria-label={tr("insights.achtung")} />}{fmtNum(t.overdue)}</div>
              <div className="text-[11.5px] text-fg-muted mt-0.5">{t.overdue ? tr("insights.faelligkeit_ueberschritten") : tr("insights.alles_im_plan")}</div>
            </div>
            <Mini label={`Erledigt (${days} T.)`} value={fmtNum(t.completed)} sub={t.completedByClaude ? `${t.completedByClaude} davon durch Claude` : tr("insights.created_neu_angelegt", { created: t.created })} />
            <Mini label={tr("insights.abschlussquote")} value={t.completionRate == null ? "–" : `${fmtNum(t.completionRate)} %`} sub="erledigt / alle" />
            <Mini label={t.winRate != null ? tr("insights.gewinnquote") : "Ø Durchlaufzeit"} value={t.winRate != null ? `${fmtNum(t.winRate)} %` : fmtHours(t.avgCycleHours)} sub={t.winRate != null ? tr("insights.erledigt_erledigt_verloren") : tr("insights.anlage_bis_erledigt")} />
            <Mini label={t.winRate != null ? "Ø Durchlaufzeit" : tr("insights.neu_angelegt")} value={t.winRate != null ? fmtHours(t.avgCycleHours) : fmtNum(t.created)} sub={t.winRate != null ? tr("insights.anlage_bis_erledigt") : tr("insights.in_days_tagen", { days })} />
          </div>
          <div className="section-label mb-2">{tr("insights.verteilung_nach_field", { field: t.field })}</div>
          <SegmentBar parts={parts} />
          <div className="section-label mt-5 mb-2">{tr("insights.angelegt_und_erledigt_pro_woche")}</div>
          <ChartCard title="" table={{ head: ["Woche", "Angelegt", "Erledigt"], rows: t.weekly.map((w: any) => [weekLabel(w.week), w.created, w.done]) }} className="!p-0 !bg-transparent !border-0 !shadow-none">
            <ColumnChart data={t.weekly} xKey="week" xFormat={weekLabel} height={170} series={[
              { key: "created", label: tr("insights.angelegt"), color: "var(--series-1)" },
              { key: "done", label: tr("insights.erledigt"), color: "var(--series-3)" },
            ]} />
          </ChartCard>
        </>
      )}
    </section>
  );
}
