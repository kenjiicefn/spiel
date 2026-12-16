// Server-Einstellungen → Sicherung: Export, automatische Sicherung, vorhandene Sicherungen, Umzug lokal → Server.
import { t as tr, getLocale } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, HardDrive, ShieldCheck, Trash2, FolderOpen, ArchiveRestore, CheckCircle2, AlertTriangle, Loader2, Clock, DatabaseBackup, Link2Off } from "lucide-react";
import { useStore } from "../../store";
import { api, fmtBytes, fmtTime, BASE, getSocket } from "../../api";
import { Button, IconButton, Badge, Segmented, Select, Switch, EmptyState, Skeleton, toast, confirmDialog } from "../../components/ui";
import { Group, Row, Pad, PageHeader, SaveBar, type SettingsItem } from "../../settings/kit";

interface Settings { enabled: boolean; frequency: "daily" | "weekly"; hour: number; weekday: number; keep: number; dir: string | null; nextRunAt: string | null; lastRunAt: string | null; lastStatus: string | null; lastError: string | null; lastFile: string | null; lastBytes: number | null }
interface Info { guild: { id: string; name: string }; settings: Settings; dir: string; defaultDir: string; customDirAllowed: boolean; desktop: boolean; running: { since: number; kind: string } | null; files: { name: string; bytes: number; at: string; kind: "auto" | "manual"; sha256: string | null }[]; runs: any[]; diskFree: number | null; limits: { maxArchiveBytes: number } }

const KEEP = [1, 3, 5, 7, 14, 30, 60];
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const wd = (d: number) => new Date(2024, 0, 7 + d).toLocaleDateString(getLocale(), { weekday: "long" });
const errMsg = (e: any) => toast(e?.message ?? tr("designsounds.fehler"), { kind: "error" });

export default function BackupPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [err, setErr] = useState("");
  const [draft, setDraft] = useState<Pick<Settings, "enabled" | "frequency" | "hour" | "weekday" | "keep" | "dir"> | null>(null);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const dl = useRef<HTMLAnchorElement>(null);

  const load = useCallback(async (keepDraft = true) => {
    try {
      const i = await api<Info>(`/guilds/${guild.id}/backup`);
      setInfo(i); setErr("");
      setDraft((d) => (keepDraft && d ? d : { enabled: i.settings.enabled, frequency: i.settings.frequency, hour: i.settings.hour, weekday: i.settings.weekday, keep: i.settings.keep, dir: i.settings.dir }));
      return i;
    } catch (e: any) { setErr(e.message); return null; }
  }, [guild.id]);
  useEffect(() => { load(false); }, [load]);
  // Während eine Sicherung läuft, den Stand regelmäßig nachladen
  useEffect(() => {
    if (!info?.running && !starting) return;
    const t = setInterval(async () => { const i = await load(); if (i && !i.running) { setStarting(false); } }, 1500);
    return () => clearInterval(t);
  }, [info?.running, starting, load]);
  useEffect(() => {
    const s = getSocket(); const h = (e: { guildId: string; ok: boolean }) => { if (e.guildId === guild.id) { load(); setStarting(false); toast(e.ok ? tr("backup.page.doneToast") : tr("backup.page.failedToast"), { kind: e.ok ? "success" : "error" }); } };
    s.on("backup:done", h); return () => { s.off("backup:done", h); };
  }, [guild.id, load]);

  if (err) return (<div><PageHeader item={item} title={tr("backup.page.title")} /><EmptyState icon={<ShieldCheck size={24} />} title={tr("backup.page.ownerOnly")} text={err} /></div>);
  if (!info || !draft) return (<div><PageHeader item={item} title={tr("backup.page.title")} /><Group><div className="p-4 space-y-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-1/3" /></div></Group></div>);

  const s = info.settings;
  const dirty = JSON.stringify(draft) !== JSON.stringify({ enabled: s.enabled, frequency: s.frequency, hour: s.hour, weekday: s.weekday, keep: s.keep, dir: s.dir });
  const running = !!info.running || starting;
  const save = async () => {
    setSaving(true);
    try { await api(`/guilds/${guild.id}/backup/settings`, { method: "PUT", body: { ...draft, dir: draft.dir || null } }); toast(tr("backup.page.saved"), { kind: "success" }); await load(false); }
    catch (e) { errMsg(e); } finally { setSaving(false); }
  };
  const runNow = async () => {
    setStarting(true);
    try { await api(`/guilds/${guild.id}/backup/run`, { method: "POST", body: {} }); setTimeout(() => load(), 400); } catch (e) { setStarting(false); errMsg(e); }
  };
  const download = (path: string) => { const a = dl.current!; a.href = `${BASE}/api${path}`; a.click(); };
  const del = async (name: string) => {
    if (!(await confirmDialog({ title: tr("backup.page.deleteTitle"), text: tr("backup.page.deleteText", { name }), confirm: tr("backup.page.delete"), danger: true }))) return;
    api(`/guilds/${guild.id}/backup/files/${name}`, { method: "DELETE" }).then(() => load()).catch(errMsg);
  };
  const pick = async () => {
    const p = await (window as any).nexusDesktop?.pickFolder?.();
    if (p) setDraft({ ...draft, dir: p });
  };
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const statusBadge = s.lastStatus === "ok" ? <Badge tone="ok"><CheckCircle2 size={11} />{tr("backup.page.ok")}</Badge> : s.lastStatus === "failed" ? <Badge tone="danger"><AlertTriangle size={11} />{tr("backup.page.failed")}</Badge> : <Badge>{tr("backup.page.never")}</Badge>;

  return (
    <div>
      <a ref={dl} className="hidden" download aria-hidden tabIndex={-1} />
      <PageHeader item={item} title={tr("backup.page.title")} description={tr("backup.page.description")} />

      <Group title={tr("backup.page.nowTitle")} description={tr("backup.page.nowHint")}>
        <Row icon={<Download size={18} className="text-fg-muted" />} label={tr("backup.page.export")} description={tr("backup.page.exportText")}>
          <Button icon={<Download size={15} />} onClick={() => download(`/guilds/${guild.id}/backup/export`)} data-testid="backup-export">{tr("backup.page.exportBtn")}</Button>
        </Row>
        <Row icon={<HardDrive size={18} className="text-fg-muted" />} label={tr("backup.page.toServer")} description={running ? tr("backup.page.running") : tr("backup.page.toServerText", { dir: info.dir })}>
          <Button kind="secondary" loading={running} onClick={runNow} disabled={running} data-testid="backup-run">{running ? tr("backup.page.runningShort") : tr("backup.page.toServerBtn")}</Button>
        </Row>
        <Row icon={<Link2Off size={18} className="text-fg-muted" />} label={tr("backup.page.noSecrets")} description={tr("backup.page.noSecretsText")} />
      </Group>

      <Group title={tr("backup.page.autoTitle")} description={tr("backup.page.autoHint")}>
        <Row label={tr("backup.page.autoOn")} description={tr("backup.page.autoOnText")}><Switch checked={draft.enabled} onChange={(v) => setDraft({ ...draft, enabled: v })} label={tr("backup.page.autoOn")} /></Row>
        <Row label={tr("backup.page.frequency")}>
          <Segmented value={draft.frequency} onChange={(v) => setDraft({ ...draft, frequency: v })} options={[{ value: "daily", label: tr("backup.page.daily") }, { value: "weekly", label: tr("backup.page.weekly") }]} />
        </Row>
        {draft.frequency === "weekly" && (
          <Row label={tr("backup.page.weekday")}>
            <Select value={draft.weekday} onChange={(e: any) => setDraft({ ...draft, weekday: Number(e.target.value) })} aria-label={tr("backup.page.weekday")}>{WEEKDAYS.map((d) => <option key={d} value={d}>{wd(d)}</option>)}</Select>
          </Row>
        )}
        <Row label={tr("backup.page.time")} description={tr("backup.page.timeText")}>
          <Select value={draft.hour} onChange={(e: any) => setDraft({ ...draft, hour: Number(e.target.value) })} aria-label={tr("backup.page.time")}>{hours.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}</Select>
        </Row>
        <Row label={tr("backup.page.keep")} description={tr("backup.page.keepText")}>
          <Select value={draft.keep} onChange={(e: any) => setDraft({ ...draft, keep: Number(e.target.value) })} aria-label={tr("backup.page.keep")}>{[...new Set([...KEEP, draft.keep])].sort((a, b) => a - b).map((k) => <option key={k} value={k}>{tr("backup.page.keepN", { n: k })}</option>)}</Select>
        </Row>
        <Row label={tr("backup.page.folder")} description={<span className="break-all">{draft.dir || info.defaultDir}</span>}>
          {info.customDirAllowed ? (
            <div className="flex items-center gap-2">
              {(window as any).nexusDesktop?.pickFolder && <Button kind="secondary" icon={<FolderOpen size={15} />} onClick={pick} data-testid="backup-pick">{tr("backup.page.pickFolder")}</Button>}
              {draft.dir && <Button kind="ghost" onClick={() => setDraft({ ...draft, dir: null })}>{tr("backup.page.defaultFolder")}</Button>}
            </div>
          ) : <Badge>{tr("backup.page.serverFolder")}</Badge>}
        </Row>
        <Row label={tr("backup.page.status")} description={s.lastRunAt ? (s.lastStatus === "failed" ? (s.lastError ?? "") : tr("backup.page.lastInfo", { time: fmtTime(s.lastRunAt), size: s.lastBytes ? fmtBytes(s.lastBytes) : "–" })) : tr("backup.page.noRunYet")}>
          {statusBadge}
        </Row>
        {s.enabled && s.nextRunAt && <Row label={tr("backup.page.next")} icon={<Clock size={18} className="text-fg-muted" />}><span className="text-[13px] text-fg-muted tabular-nums">{fmtTime(s.nextRunAt)}</span></Row>}
      </Group>
      <SaveBar dirty={dirty} busy={saving} onSave={save} onReset={() => setDraft({ enabled: s.enabled, frequency: s.frequency, hour: s.hour, weekday: s.weekday, keep: s.keep, dir: s.dir })} />

      <Group title={tr("backup.page.filesTitle")} flush>
        {info.files.length === 0 ? <div className="p-4"><EmptyState icon={<DatabaseBackup size={22} />} title={tr("backup.page.noFiles")} text={tr("backup.page.noFilesText")} /></div> : (
          <div className="divide-y divide-[var(--separator)]" data-testid="backup-files">
            {info.files.map((f) => (
              <div key={f.name} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium text-fg-strong truncate" title={f.name}>{fmtTime(f.at)} <Badge tone={f.kind === "auto" ? "info" : "neutral"} className="ml-1">{f.kind === "auto" ? tr("backup.page.kindAuto") : tr("backup.page.kindManual")}</Badge></div>
                  <div className="text-[12px] text-fg-muted truncate">{fmtBytes(f.bytes)}{f.sha256 ? ` · SHA-256 ${f.sha256.slice(0, 12)}…` : ""} · {f.name}</div>
                </div>
                <IconButton label={tr("backup.page.download", { name: f.name })} onClick={() => download(`/guilds/${guild.id}/backup/files/${f.name}`)}><Download size={16} /></IconButton>
                <IconButton label={tr("backup.page.deleteFile", { name: f.name })} tone="danger" onClick={() => del(f.name)}><Trash2 size={16} /></IconButton>
              </div>
            ))}
          </div>
        )}
      </Group>

      <Group title={tr("backup.page.moveTitle")} description={tr("backup.page.moveHint")}>
        <Pad>
          <ol className="list-decimal pl-5 space-y-1.5 text-[13px] text-fg">
            <li>{tr("backup.page.move1")}</li><li>{tr("backup.page.move2")}</li><li>{tr("backup.page.move3")}</li><li>{tr("backup.page.move4")}</li><li>{tr("backup.page.move5")}</li>
          </ol>
          <div className="flex gap-2 mt-4 flex-wrap">
            <Button icon={<Download size={15} />} onClick={() => download(`/guilds/${guild.id}/backup/export`)}>{tr("backup.page.exportBtn")}</Button>
            <Button kind="secondary" icon={<ArchiveRestore size={15} />} onClick={() => useStore.getState().openModal("importGuild")}>{tr("backup.page.importBtn")}</Button>
          </div>
          <p className="text-[12px] text-fg-subtle mt-3">{tr("backup.page.limit", { size: fmtBytes(info.limits.maxArchiveBytes) })}</p>
        </Pad>
      </Group>

      {info.runs.length > 0 && (
        <Group title={tr("backup.page.history")} flush>
          <div className="divide-y divide-[var(--separator)] text-[12.5px]">
            {info.runs.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-2">
                {r.status === "running" ? <Loader2 size={14} className="animate-spin text-fg-muted" /> : r.status === "ok" ? <CheckCircle2 size={14} className="text-ok" /> : <AlertTriangle size={14} className="text-danger" />}
                <span className="text-fg-strong w-32 shrink-0">{tr(`backup.kind.${r.kind}`)}</span>
                <span className="text-fg-muted flex-1 truncate">{r.status === "failed" ? r.error : r.bytes ? `${fmtBytes(r.bytes)} · ${tr("backup.page.rows", { n: (r.rows ?? 0).toLocaleString(getLocale()) })}` : ""}</span>
                <span className="text-fg-muted tabular-nums shrink-0">{fmtTime(r.started_at)}</span>
              </div>
            ))}
          </div>
        </Group>
      )}
    </div>
  );
}
