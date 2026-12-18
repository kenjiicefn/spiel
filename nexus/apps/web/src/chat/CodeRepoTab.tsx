// Kanal bearbeiten → „Repository“: Repo, Branches, GitHub-Token, Berechtigungsmodus, Repo aktualisieren, Übergabe-Datei.
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { FolderGit2, KeyRound, RefreshCw, ShieldAlert, ShieldCheck, Lock, Check, FilePlus2, Trash2, PlugZap, TriangleAlert, GitBranch } from "lucide-react";
import { api } from "../api";
import { Button, Input, Skeleton, Badge, toast, confirmDialog } from "../components/ui";
import { Group, Row, ChoiceCard } from "../settings/kit";
import { useStore } from "../store";
import { MODE_INFO, type CodeStatus } from "./CodePanel";

type Mode = keyof typeof MODE_INFO;

export default function CodeRepoTab({ channel }: { channel: any }) {
  const [s, setS] = useState<CodeStatus | null>(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ repo: "", base: "main", work: "", token: "", mode: "fragen" as Mode });
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    try {
      const x: CodeStatus = await api(`/channels/${channel.id}/code`);
      setS(x);
      window.dispatchEvent(new Event("nexus-code-changed"));
      if (x.configured) setF((p) => ({ ...p, repo: x.repo!, base: x.base!, work: x.work!, mode: x.mode!, token: "" }));
    } catch (e: any) { setErr(e.message); }
  };
  useEffect(() => { load(); }, []);

  const run = async (key: string, fn: () => Promise<any>) => { setBusy(key); setNote(null); try { await fn(); } catch (e: any) { setNote({ ok: false, text: e.message }); } setBusy(""); };
  const save = () => run("save", async () => {
    const body: any = { repo: f.repo, base: f.base, mode: f.mode };
    if (f.work.trim()) body.work = f.work.trim();
    if (f.token) body.token = f.token;
    await api(`/channels/${channel.id}/code`, { method: "PUT", body });
    toast(t("chatCodeRepoTab.repository_gespeichert"));
    setNote({ ok: true, text: t("chatCodeRepoTab.gespeichert_klicke_repo_aktualisieren_um") });
    await load();
  });
  const sync = () => run("sync", async () => {
    const r = await api(`/channels/${channel.id}/code/sync`, { body: {} });
    setNote({ ok: true, text: r.cloned ? t("chatCodeRepoTab.repository_geklont_und_arbeits_branch") : r.note ?? t("chatCodeRepoTab.repository_ist_aktuell") });
    await load();
  });
  const test = () => run("test", async () => {
    const r = await api(`/channels/${channel.id}/code/test`, { body: {} });
    setNote({ ok: true, text: `Verbindung steht${r.hasToken ? t("chatCodeRepoTab.mit_token") : t("chatCodeRepoTab.ohne_token_nur_oeffentliche_repos")}. Basis-Branch ${r.baseExists ? "gefunden" : t("chatCodeRepoTab.nicht_gefunden")}; Arbeits-Branch ${r.workExists ? "existiert schon" : "wird neu angelegt"}.` });
  });
  const removeToken = () => run("tok", async () => { await api(`/channels/${channel.id}/code`, { method: "PUT", body: { repo: f.repo, base: f.base, work: f.work, mode: f.mode, token: "" } }); toast(t("chatCodeRepoTab.token_entfernt")); await load(); });
  const handover = () => run("ho", async () => { const r = await api(`/channels/${channel.id}/code/handover`, { body: {} }); setNote({ ok: true, text: r.created ? t("chatCodeRepoTab.nexus_uebergabe_md_angelegt_noch") : t("chatCodeRepoTab.nexus_uebergabe_md_gibt_es") }); });
  const disconnect = async () => {
    if (!(await confirmDialog({ title: "Repository trennen?", text: t("chatCodeRepoTab.der_lokale_klon_inklusive_nicht"), confirm: t("chatCodeRepoTab.trennen"), danger: true }))) return;
    run("del", async () => { await api(`/channels/${channel.id}/code`, { method: "DELETE" }); setF({ repo: "", base: "main", work: "", token: "", mode: "fragen" }); await load(); });
  };

  if (err) return <div className="py-8 text-center text-[13px] text-danger">{err}</div>;
  if (!s) return <div className="space-y-3" aria-busy="true"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-24 w-full" /></div>;
  if (channel.type !== "claude") return <p className="text-[13px] text-fg-muted">{t("chatCodeRepoTab.ein_repository_laesst_sich_nur")}</p>;

  if (!s.canUse) return (
    <div>
      <div className="surface p-4 flex gap-3 items-start" role="note">
        <Lock size={18} className="text-fg-muted shrink-0 mt-0.5" />
        <div className="text-[13px] leading-relaxed"><div className="font-medium text-fg-strong mb-0.5">{t("chatCodeRepoTab.code_modus_nicht_verfuegbar")}</div><div className="text-fg-muted">{s.accessReason}</div>
          {s.configured && <div className="mt-2 text-fg-muted">{t("chatCodeRepoTab.in_diesem_kanal_ist")} <b className="text-fg">{s.repo}</b> (Branch <span className="font-mono">{s.work}</span>) verbunden. Du kannst den Kanal lesen; Claude arbeitet dort nur für den Server-Besitzer am Repository.</div>}</div>
      </div>
    </div>
  );

  const ready = s.configured;
  return (
    <div>
      <p className="text-[13px] text-fg-muted mb-4">Hier arbeitest du mit Claude Code an einem GitHub-Repository – wie in einer Claude-Code-Sitzung, nur im Chat. Es läuft auf diesem Rechner über dein Claude-Abo; nur du als Server-Besitzer kannst es nutzen.</p>
      {s.git === null && <div className="mb-4 flex gap-2 text-[12.5px] text-warn items-start" role="alert"><TriangleAlert size={15} className="shrink-0 mt-0.5" /><span>{t("chatCodeRepoTab.git_wurde_auf_diesem_rechner")}</span></div>}
      {s.abo === false && <div className="mb-4 flex gap-2 text-[12.5px] text-warn items-start" role="alert"><TriangleAlert size={15} className="shrink-0 mt-0.5" /><span>{t("chatCodeRepoTab.dein_claude_abo_ist_noch")} <button type="button" className="underline" onClick={() => useStore.getState().openModal("userSettings", { tab: "claude-abo" })}>{t("chatCodeRepoTab.jetzt_verbinden")}</button></span></div>}

      <Group title="Repository">
        <div className="p-4 grid gap-x-4 sm:grid-cols-2">
          <Input label="Repository" hint="owner/name" value={f.repo} onChange={(e: any) => setF({ ...f, repo: e.target.value })} placeholder="acme/webshop" icon={<FolderGit2 size={14} />} autoComplete="off" spellCheck={false} wrapClassName="sm:col-span-2" />
          <Input label={t("chatCodeRepoTab.basis_branch")} value={f.base} onChange={(e: any) => setF({ ...f, base: e.target.value })} placeholder="main" icon={<GitBranch size={14} />} autoComplete="off" spellCheck={false} />
          <Input label={t("chatCodeRepoTab.arbeits_branch")} hint={t("chatCodeRepoTab.wird_gepusht")} value={f.work} onChange={(e: any) => setF({ ...f, work: e.target.value })} placeholder={`claude/${channel.name}`} icon={<GitBranch size={14} />} autoComplete="off" spellCheck={false} />
          <div className="sm:col-span-2">
            <Input type="password" label={t("chatCodeRepoTab.github_token")} hint={s.hasToken ? `gespeichert · …${s.tokenHint}` : t("chatCodeRepoTab.optional_fuer_oeffentliche_repos")} value={f.token} onChange={(e: any) => setF({ ...f, token: e.target.value })}
              placeholder={s.hasToken ? t("chatCodeRepoTab.neues_token_einfuegen_um_es") : "github_pat_…"} icon={<KeyRound size={14} />} autoComplete="new-password" spellCheck={false} />
            <p className="text-[12px] text-fg-subtle -mt-1.5 mb-1 leading-relaxed">Fine-grained Token nur für dieses Repository mit „Contents: Read and write“. Es wird verschlüsselt gespeichert, nie angezeigt und nur für Aktualisieren und Pushen genutzt – Claude bekommt es nie.{" "}
              {s.hasToken && <button type="button" className="underline hover:text-fg" onClick={removeToken} disabled={!!busy}>{t("chatCodeRepoTab.token_entfernen")}</button>}</p>
          </div>
        </div>
        <div className="px-4 py-2.5 flex items-center gap-2 flex-wrap bg-bg-0/30">
          <Button size="sm" loading={busy === "save"} onClick={save} disabled={!f.repo.trim()} icon={<Check size={14} />}>{t("chatCodeRepoTab.repository_speichern")}</Button>
          {ready && <Button size="sm" kind="secondary" loading={busy === "test"} onClick={test} icon={<PlugZap size={14} />}>{t("chatCodeRepoTab.verbindung_testen")}</Button>}
          {ready && <Button size="sm" kind="secondary" loading={busy === "sync"} onClick={sync} icon={<RefreshCw size={14} />} disabled={!!s.running}>{t("chatCodePanel.repo_aktualisieren")}</Button>}
          {ready && <span className="ml-auto text-[12px] text-fg-subtle">{s.cloned ? <Badge tone="ok"><Check size={11} />geladen</Badge> : <Badge tone="neutral">{t("chatCodeRepoTab.noch_nicht_geladen")}</Badge>}</span>}
        </div>
      </Group>
      {note && <div className={`-mt-3 mb-5 text-[12.5px] px-1 leading-relaxed ${note.ok ? "text-fg-muted" : "text-danger"}`} role={note.ok ? "status" : "alert"}>{note.text}</div>}
      {s.lastSyncError && !note && <div className="-mt-3 mb-5 text-[12.5px] px-1 text-danger leading-relaxed" role="alert">{t("chatCodeRepoTab.letzter_versuch_fehlgeschlagen_lastsyncerror", { lastSyncError: s.lastSyncError })}</div>}

      <Group title={t("chatCodeRepoTab.berechtigungen_fuer_claude")} description={t("chatCodeRepoTab.pushen_macht_immer_nur_nexus")}>
        <div className="p-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("chatCodeRepoTab.berechtigungsmodus")}>
          {(Object.keys(MODE_INFO) as Mode[]).map((m) => (
            <ChoiceCard key={m} selected={f.mode === m} onClick={() => setF({ ...f, mode: m })} label={MODE_INFO[m].label} className="!p-3">
              <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-fg-strong">{m === "alles" ? <ShieldAlert size={15} className="text-warn" /> : <ShieldCheck size={15} className="text-ok" />}{MODE_INFO[m].label}{m === "fragen" && <Badge tone="ok" className="ml-1">{t("callDevices.standard")}</Badge>}</div>
              <div className="text-[12px] text-fg-muted mt-1 leading-snug">{MODE_INFO[m].text}</div>
            </ChoiceCard>
          ))}
        </div>
        {f.mode === "alles" && (
          <div className="px-4 py-3 text-[12.5px] flex gap-2 items-start text-warn" role="alert" style={{ background: "color-mix(in oklab, var(--warn) 10%, transparent)" }}>
            <TriangleAlert size={16} className="shrink-0 mt-0.5" /><span><b>{t("chatCodeRepoTab.achtung")}</b> {t("chatCodeRepoTab.im_modus_alles_frei_fuehrt")}</span>
          </div>
        )}
        <div className="px-4 py-2.5 text-[12px] text-fg-subtle">{t("chatCodeRepoTab.gilt_ab_dem_naechsten_auftrag")}</div>
      </Group>

      {ready && (
        <Group title={t("chatCodeRepoTab.uebergabe_aufraeumen")}>
          <Row label="NEXUS-UEBERGABE.md" description={t("chatCodeRepoTab.ziel_stand_offenes_claude_liest")}><Button size="sm" kind="secondary" loading={busy === "ho"} icon={<FilePlus2 size={14} />} onClick={handover} disabled={!s.cloned || !!s.running}>{t("chatCodePanel.vorlage_anlegen")}</Button></Row>
          <Row label={t("chatCodeRepoTab.repository_trennen")} description={t("chatCodeRepoTab.loescht_klon_und_token_von")}><Button size="sm" kind="ghost" className="!text-danger" icon={<Trash2 size={14} />} onClick={disconnect} disabled={!!busy || !!s.running}>{t("chatCodeRepoTab.trennen")}</Button></Row>
        </Group>
      )}
    </div>
  );
}
