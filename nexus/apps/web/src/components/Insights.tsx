// Server-Statistiken: Aktivität, Engagement, Sprachkanäle, Claude-Nutzung und Effektivität der Datenbanken.
import { useEffect, useMemo, useState } from "react";
import { Users, MessageSquare, Activity, Mic, HardDrive, Bot, Download, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import { api } from "../api";
import { useStore } from "../store";
import { Avatar, IconButton, Badge } from "./ui";
import { PageHeader, type SettingsItem } from "../settings/kit";
import { StatTile, ChartCard, LineChart, ColumnChart, Heatmap, BarList, SegmentBar, RangePicker, dayLabel, weekLabel, fmtNum, fmtMinutes } from "./Charts";

const fmtBytes = (b: number) => { const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return `${fmtNum(Math.round(b * 10) / 10)} ${u[i]}`; };
const fmtHours = (h: number | null) => (h == null ? "–" : h < 48 ? `${fmtNum(h)} Std.` : `${fmtNum(Math.round(h / 2.4) / 10)} Tage`);
const fmtUsd = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "USD" }).format(n);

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
      <PageHeader item={item} title="Server-Statistiken" description={`Vergleichswerte beziehen sich auf die ${days} Tage davor. Nachrichten von Claude werden getrennt gezählt.`}
        actions={<>
          <RangePicker value={days} onChange={setDays} />
          <IconButton label="Aktualisieren" size="sm" className="max-md:!w-11 max-md:!h-11" onClick={() => setTick(tick + 1)}><RefreshCw size={15} /></IconButton>
          <IconButton label="Als CSV exportieren" size="sm" className="max-md:!w-11 max-md:!h-11" onClick={exportCsv}><Download size={15} /></IconButton>
        </>} />
      {err && <div className="text-danger text-sm">{err}</div>}
      {!d && !err && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-[118px]" />)}<div className="skeleton h-[260px] col-span-2 lg:col-span-4" /></div>}
      {s && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile icon={<Users size={13} />} label="Mitglieder" value={fmtNum(s.members)} sub={`+${s.joins} / −${s.leaves} im Zeitraum`} spark={memberSpark} />
            <StatTile icon={<MessageSquare size={13} />} label="Nachrichten" value={fmtNum(s.messages)} delta={s.messagesDelta} spark={spark("messages")} />
            <StatTile icon={<Activity size={13} />} label="Aktive Mitglieder" value={fmtNum(s.activeMembers)} delta={s.activeDelta} sub={`${fmtNum(s.engagement)} % Engagement`} spark={spark("active")} />
            <StatTile icon={<Mic size={13} />} label="Sprachkanal-Zeit" value={fmtMinutes(s.voiceMinutes)} delta={s.voiceDelta} sub={`${s.voiceUsers} Personen`} spark={spark("voice")} />
          </div>

          <ChartCard title="Nachrichten pro Tag" subtitle="Menschen und Claude" table={{ head: ["Tag", "Nachrichten", "Claude", "Aktive"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.messages, x.claude, x.active]) }}>
            <LineChart data={d.daily} xKey="day" xFormat={dayLabel} series={[
              { key: "messages", label: "Team", color: "var(--series-1)" },
              { key: "claude", label: "Claude", color: "var(--series-2)" },
            ]} />
          </ChartCard>

          <div className="grid lg:grid-cols-2 gap-3">
            <ChartCard title="Aktive Mitglieder pro Tag" subtitle="mindestens eine Nachricht" table={{ head: ["Tag", "Aktive"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.active]) }}>
              <LineChart data={d.daily} xKey="day" xFormat={dayLabel} height={170} series={[{ key: "active", label: "Aktive Mitglieder", color: "var(--series-1)" }]} />
            </ChartCard>
            <ChartCard title="Beitritte und Austritte" table={{ head: ["Tag", "Beitritte", "Austritte"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.joins, x.leaves]) }}>
              <ColumnChart data={d.daily} xKey="day" xFormat={dayLabel} height={170} series={[
                { key: "joins", label: "Beitritte", color: "var(--series-3)" },
                { key: "leaves", label: "Austritte", color: "var(--series-2)" },
              ]} />
            </ChartCard>
          </div>

          <div className="grid lg:grid-cols-[auto_1fr] gap-3">
            <ChartCard title="Wann euer Team aktiv ist" subtitle="Nachrichten nach Wochentag und Uhrzeit (deine Zeitzone)"
              table={{ head: ["Wochentag", "Stunde", "Nachrichten"], rows: [...d.heat].sort((a: any, b: any) => b.n - a.n).map((h: any) => [["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][h.dow], `${h.hour} Uhr`, h.n]) }}>
              <Heatmap cells={d.heat} />
            </ChartCard>
            <ChartCard title="Sprachkanäle" subtitle="Minuten im Zeitraum">
              <BarList items={d.voiceChannels.map((c: any) => ({ key: c.id, label: `🔊 ${c.name}`, value: Math.round(c.minutes) }))} format={fmtMinutes} color="var(--series-3)" />
            </ChartCard>
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <ChartCard title="Aktivste Kanäle">
              <BarList items={d.topChannels.map((c: any) => ({ key: c.id, label: `#${c.name}`, value: c.messages }))} />
            </ChartCard>
            <ChartCard title="Aktivste Mitglieder" table={{ head: ["Mitglied", "Nachrichten", "Sprachminuten"], rows: d.topMembers.map((m: any) => [m.display_name, m.messages, Math.round(m.voice)]) }}>
              <BarList items={d.topMembers.map((m: any) => ({ key: m.id, label: <span className="flex items-center gap-2"><Avatar user={m} size={20} />{m.display_name}{m.is_bot && <Badge tone="brand">KI</Badge>}</span>, value: m.messages, hint: `${fmtMinutes(m.voice)} im Sprachkanal` }))} />
            </ChartCard>
          </div>

          <ClaudeSection c={d.claude} claudeMessages={s.claudeMessages} />
          <Productivity items={d.productivity} days={days} />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile icon={<HardDrive size={13} />} label="Speicher gesamt" value={fmtBytes(s.storageBytes)} sub={`${fmtNum(s.files)} Dateien`} />
            <StatTile label="Neu hochgeladen" value={fmtBytes(s.newBytes)} sub={`${fmtNum(s.newFiles)} Dateien`} />
            <StatTile label="Wiki-Seiten" value={fmtNum(s.docs)} sub={`${s.docsUpdated} bearbeitet`} />
            <StatTile label="Engagement" value={`${fmtNum(s.engagement)} %`} sub="aktive Mitglieder / alle" />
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
      <h3 className="text-[14px] font-semibold text-fg-strong flex items-center gap-2 mb-3"><span className="w-6 h-6 rounded-lg flex items-center justify-center bg-claude/15 text-claude"><Bot size={14} /></span> Claude im Workspace</h3>
      {!c.runs ? <p className="text-sm text-fg-muted">Im Zeitraum gab es keine Claude-Aufträge. Erwähne @Claude in einem Kanal oder lege eine Automation an.</p> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Mini label="Aufträge" value={fmtNum(c.runs)} sub={c.ok + c.failed < c.runs ? `${c.runs - c.ok - c.failed} ohne API-Key` : c.abo ? `${c.abo} über eigenes Abo` : `${c.automation} durch Automationen`} />
            <Mini label="Erfolgsquote" value={success == null ? "–" : `${fmtNum(success)} %`} sub={c.failed ? `${c.failed} fehlgeschlagen` : "keine Fehler"} />
            <Mini label="Werkzeug-Aufrufe" value={fmtNum(c.tool_calls)} sub={`Ø ${fmtNum(Math.round(c.avg_turns * 10) / 10)} Schritte je Auftrag`} />
            <Mini label="Ø Dauer" value={`${fmtNum(Math.round(c.avg_seconds))} s`} sub={`${fmtNum(claudeMessages)} Antworten`} />
            <Mini label="Datenbank-Änderungen" value={fmtNum(c.dbActions)} sub={c.dbActionsTotal ? `${Math.round((c.dbActions / c.dbActionsTotal) * 100)} % aller Änderungen` : undefined} />
            <Mini label="Tokens" value={fmtNum(tokens)} sub={`${fmtNum(c.tokens.input)} ein · ${fmtNum(c.tokens.output)} aus`} />
            <Mini label="Cache-Treffer" value={fmtNum(c.tokens.cacheRead)} sub="Tokens aus dem Cache gelesen" />
            <Mini label="Geschätzte Kosten" value={fmtUsd(c.cost)} sub={c.abo ? "nur API-Aufträge; Abo-Aufträge kosten nichts extra" : c.costKnown ? "Listenpreise der API" : "unvollständig: unbekanntes Modell"} />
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
    const none = t.total > counted ? [{ label: "Ohne Wert", value: t.total - counted, color: "var(--text-secondary)" }] : [];
    return [...none, ...t.options.map((o: string) => ({
      label: o, value: t.byOption[o] ?? 0,
      color: t.done.includes(o) ? "var(--good)" : t.lost.includes(o) ? "var(--bad)" : `var(--seq-${Math.min(4, 1 + Math.round((mid.indexOf(o) / Math.max(1, mid.length - 1)) * 3))})`,
    }))];
  }, [t]);
  return (
    <section className="surface p-4">
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <h3 className="text-[14px] font-semibold text-fg-strong flex-1 flex items-center gap-2"><span className="w-6 h-6 rounded-lg flex items-center justify-center bg-ok/15 text-ok"><CheckCircle2 size={14} /></span> Effektivität</h3>
        {items.length > 1 && (
          <div className="flex gap-1 flex-wrap p-0.5 rounded-[10px] bg-bg-3">{items.map((x, i) => <button key={x.tableId} onClick={() => setSel(i)} className={`press px-2.5 h-6 max-md:h-10 max-md:px-3.5 rounded-lg text-[12px] font-medium ${i === sel ? "text-fg-strong shadow-1" : "text-fg-muted hover:text-fg"}`} style={i === sel ? { background: "var(--glass-strong)" } : undefined}>{x.name}</button>)}</div>
        )}
      </div>
      {!t ? <p className="text-sm text-fg-muted">Lege eine Datenbank mit einem Status-Feld an (z. B. Aufgaben oder Kunden), dann erscheinen hier Abschlussquote, überfällige Einträge und Durchlaufzeiten.</p> : (
        <>
          <p className="text-[12px] text-fg-muted mb-3">Tabelle „{t.name}", Feld „{t.field}". Als erledigt zählt: {t.done.join(", ")}{t.lost.length ? `; als verloren: ${t.lost.join(", ")}` : ""}.
            {t.channelId && <button className="ml-2 text-[var(--link)] hover:underline" onClick={() => { setState({ channelId: t.channelId, guildId }); useStore.getState().openModal(""); }}>Tabelle öffnen</button>}</p>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
            <Mini label="Offen" value={fmtNum(t.open)} sub={`von ${fmtNum(t.total)}`} />
            <div className="rounded-xl p-3 min-w-0 bg-bg-0">
              <div className="text-[12px] text-fg-muted">Überfällig</div>
              <div className="text-[19px] leading-tight mt-1 font-semibold text-fg-strong tabular-nums flex items-center gap-1.5" style={{ fontFamily: "var(--font-display)" }}>{t.overdue > 0 && <AlertTriangle size={16} style={{ color: "var(--bad)" }} aria-label="Achtung" />}{fmtNum(t.overdue)}</div>
              <div className="text-[11.5px] text-fg-muted mt-0.5">{t.overdue ? "Fälligkeit überschritten" : "alles im Plan"}</div>
            </div>
            <Mini label={`Erledigt (${days} T.)`} value={fmtNum(t.completed)} sub={t.completedByClaude ? `${t.completedByClaude} davon durch Claude` : `${t.created} neu angelegt`} />
            <Mini label="Abschlussquote" value={t.completionRate == null ? "–" : `${fmtNum(t.completionRate)} %`} sub="erledigt / alle" />
            <Mini label={t.winRate != null ? "Gewinnquote" : "Ø Durchlaufzeit"} value={t.winRate != null ? `${fmtNum(t.winRate)} %` : fmtHours(t.avgCycleHours)} sub={t.winRate != null ? "erledigt / (erledigt + verloren)" : "Anlage bis erledigt"} />
            <Mini label={t.winRate != null ? "Ø Durchlaufzeit" : "Neu angelegt"} value={t.winRate != null ? fmtHours(t.avgCycleHours) : fmtNum(t.created)} sub={t.winRate != null ? "Anlage bis erledigt" : `in ${days} Tagen`} />
          </div>
          <div className="section-label mb-2">Verteilung nach {t.field}</div>
          <SegmentBar parts={parts} />
          <div className="section-label mt-5 mb-2">Angelegt und erledigt pro Woche</div>
          <ChartCard title="" table={{ head: ["Woche", "Angelegt", "Erledigt"], rows: t.weekly.map((w: any) => [weekLabel(w.week), w.created, w.done]) }} className="!p-0 !bg-transparent !border-0 !shadow-none">
            <ColumnChart data={t.weekly} xKey="week" xFormat={weekLabel} height={170} series={[
              { key: "created", label: "Angelegt", color: "var(--series-1)" },
              { key: "done", label: "Erledigt", color: "var(--series-3)" },
            ]} />
          </ChartCard>
        </>
      )}
    </section>
  );
}
