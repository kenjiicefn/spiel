// Kanal bearbeiten → „Repository“: Repo, Branches, GitHub-Token, Berechtigungsmodus, Repo aktualisieren, Übergabe-Datei.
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
    toast("Repository gespeichert");
    setNote({ ok: true, text: "Gespeichert. Klicke „Repo aktualisieren“, um das Repository auf diesen Rechner zu laden." });
    await load();
  });
  const sync = () => run("sync", async () => {
    const r = await api(`/channels/${channel.id}/code/sync`, { body: {} });
    setNote({ ok: true, text: r.cloned ? "Repository geklont und Arbeits-Branch angelegt." : r.note ?? "Repository ist aktuell." });
    await load();
  });
  const test = () => run("test", async () => {
    const r = await api(`/channels/${channel.id}/code/test`, { body: {} });
    setNote({ ok: true, text: `Verbindung steht${r.hasToken ? " (mit Token)" : " (ohne Token – nur öffentliche Repos)"}. Basis-Branch ${r.baseExists ? "gefunden" : "NICHT gefunden"}; Arbeits-Branch ${r.workExists ? "existiert schon" : "wird neu angelegt"}.` });
  });
  const removeToken = () => run("tok", async () => { await api(`/channels/${channel.id}/code`, { method: "PUT", body: { repo: f.repo, base: f.base, work: f.work, mode: f.mode, token: "" } }); toast("Token entfernt"); await load(); });
  const handover = () => run("ho", async () => { const r = await api(`/channels/${channel.id}/code/handover`, { body: {} }); setNote({ ok: true, text: r.created ? "NEXUS-UEBERGABE.md angelegt (noch nicht committet)." : "NEXUS-UEBERGABE.md gibt es schon." }); });
  const disconnect = async () => {
    if (!(await confirmDialog({ title: "Repository trennen?", text: "Der lokale Klon (inklusive nicht gepushter Änderungen) und das Token werden gelöscht. Auf GitHub bleibt alles, wie es ist.", confirm: "Trennen", danger: true }))) return;
    run("del", async () => { await api(`/channels/${channel.id}/code`, { method: "DELETE" }); setF({ repo: "", base: "main", work: "", token: "", mode: "fragen" }); await load(); });
  };

  if (err) return <div className="py-8 text-center text-[13px] text-danger">{err}</div>;
  if (!s) return <div className="space-y-3" aria-busy="true"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-24 w-full" /></div>;
  if (channel.type !== "claude") return <p className="text-[13px] text-fg-muted">Ein Repository lässt sich nur in einem Claude-Kanal einrichten.</p>;

  if (!s.canUse) return (
    <div>
      <div className="surface p-4 flex gap-3 items-start" role="note">
        <Lock size={18} className="text-fg-muted shrink-0 mt-0.5" />
        <div className="text-[13px] leading-relaxed"><div className="font-medium text-fg-strong mb-0.5">Code-Modus nicht verfügbar</div><div className="text-fg-muted">{s.accessReason}</div>
          {s.configured && <div className="mt-2 text-fg-muted">In diesem Kanal ist <b className="text-fg">{s.repo}</b> (Branch <span className="font-mono">{s.work}</span>) verbunden. Du kannst den Kanal lesen; Claude arbeitet dort nur für den Server-Besitzer am Repository.</div>}</div>
      </div>
    </div>
  );

  const ready = s.configured;
  return (
    <div>
      <p className="text-[13px] text-fg-muted mb-4">Hier arbeitest du mit Claude Code an einem GitHub-Repository – wie in einer Claude-Code-Sitzung, nur im Chat. Es läuft auf diesem Rechner über dein Claude-Abo; nur du als Server-Besitzer kannst es nutzen.</p>
      {s.git === null && <div className="mb-4 flex gap-2 text-[12.5px] text-warn items-start" role="alert"><TriangleAlert size={15} className="shrink-0 mt-0.5" /><span>Git wurde auf diesem Rechner nicht gefunden. Installiere Git (Windows: „Git für Windows“ – Claude Code braucht es auch für die Shell).</span></div>}
      {s.abo === false && <div className="mb-4 flex gap-2 text-[12.5px] text-warn items-start" role="alert"><TriangleAlert size={15} className="shrink-0 mt-0.5" /><span>Dein Claude-Abo ist noch nicht verbunden. <button type="button" className="underline" onClick={() => useStore.getState().openModal("userSettings", { tab: "claude-abo" })}>Jetzt verbinden</button></span></div>}

      <Group title="Repository">
        <div className="p-4 grid gap-x-4 sm:grid-cols-2">
          <Input label="Repository" hint="owner/name" value={f.repo} onChange={(e: any) => setF({ ...f, repo: e.target.value })} placeholder="acme/webshop" icon={<FolderGit2 size={14} />} autoComplete="off" spellCheck={false} wrapClassName="sm:col-span-2" />
          <Input label="Basis-Branch" value={f.base} onChange={(e: any) => setF({ ...f, base: e.target.value })} placeholder="main" icon={<GitBranch size={14} />} autoComplete="off" spellCheck={false} />
          <Input label="Arbeits-Branch" hint="wird gepusht" value={f.work} onChange={(e: any) => setF({ ...f, work: e.target.value })} placeholder={`claude/${channel.name}`} icon={<GitBranch size={14} />} autoComplete="off" spellCheck={false} />
          <div className="sm:col-span-2">
            <Input type="password" label="GitHub-Token" hint={s.hasToken ? `gespeichert · …${s.tokenHint}` : "optional für öffentliche Repos"} value={f.token} onChange={(e: any) => setF({ ...f, token: e.target.value })}
              placeholder={s.hasToken ? "Neues Token einfügen, um es zu ersetzen" : "github_pat_…"} icon={<KeyRound size={14} />} autoComplete="new-password" spellCheck={false} />
            <p className="text-[12px] text-fg-subtle -mt-1.5 mb-1 leading-relaxed">Fine-grained Token nur für dieses Repository mit „Contents: Read and write“. Es wird verschlüsselt gespeichert, nie angezeigt und nur für Aktualisieren und Pushen genutzt – Claude bekommt es nie.{" "}
              {s.hasToken && <button type="button" className="underline hover:text-fg" onClick={removeToken} disabled={!!busy}>Token entfernen</button>}</p>
          </div>
        </div>
        <div className="px-4 py-2.5 flex items-center gap-2 flex-wrap bg-bg-0/30">
          <Button size="sm" loading={busy === "save"} onClick={save} disabled={!f.repo.trim()} icon={<Check size={14} />}>Repository speichern</Button>
          {ready && <Button size="sm" kind="secondary" loading={busy === "test"} onClick={test} icon={<PlugZap size={14} />}>Verbindung testen</Button>}
          {ready && <Button size="sm" kind="secondary" loading={busy === "sync"} onClick={sync} icon={<RefreshCw size={14} />} disabled={!!s.running}>Repo aktualisieren</Button>}
          {ready && <span className="ml-auto text-[12px] text-fg-subtle">{s.cloned ? <Badge tone="ok"><Check size={11} />geladen</Badge> : <Badge tone="neutral">noch nicht geladen</Badge>}</span>}
        </div>
      </Group>
      {note && <div className={`-mt-3 mb-5 text-[12.5px] px-1 leading-relaxed ${note.ok ? "text-fg-muted" : "text-danger"}`} role={note.ok ? "status" : "alert"}>{note.text}</div>}
      {s.lastSyncError && !note && <div className="-mt-3 mb-5 text-[12.5px] px-1 text-danger leading-relaxed" role="alert">Letzter Versuch fehlgeschlagen: {s.lastSyncError}</div>}

      <Group title="Berechtigungen für Claude" description="Pushen macht immer nur Nexus – über den Knopf „Pushen“, nur auf den Arbeits-Branch, nie auf main/master und ohne Force.">
        <div className="p-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Berechtigungsmodus">
          {(Object.keys(MODE_INFO) as Mode[]).map((m) => (
            <ChoiceCard key={m} selected={f.mode === m} onClick={() => setF({ ...f, mode: m })} label={MODE_INFO[m].label} className="!p-3">
              <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-fg-strong">{m === "alles" ? <ShieldAlert size={15} className="text-warn" /> : <ShieldCheck size={15} className="text-ok" />}{MODE_INFO[m].label}{m === "fragen" && <Badge tone="ok" className="ml-1">Standard</Badge>}</div>
              <div className="text-[12px] text-fg-muted mt-1 leading-snug">{MODE_INFO[m].text}</div>
            </ChoiceCard>
          ))}
        </div>
        {f.mode === "alles" && (
          <div className="px-4 py-3 text-[12.5px] flex gap-2 items-start text-warn" role="alert" style={{ background: "color-mix(in oklab, var(--warn) 10%, transparent)" }}>
            <TriangleAlert size={16} className="shrink-0 mt-0.5" /><span><b>Achtung:</b> Im Modus „Alles frei“ führt Claude Befehle auf deinem Rechner ohne Rückfrage aus. Prompt-Injection über Repo-Inhalte ist ein reales Risiko – nutze ihn nur für Repos, denen du vertraust. Änderungen sind erst nach deinem Klick auf „Pushen“ auf GitHub.</span>
          </div>
        )}
        <div className="px-4 py-2.5 text-[12px] text-fg-subtle">Gilt ab dem nächsten Auftrag – speichere mit „Repository speichern“.</div>
      </Group>

      {ready && (
        <Group title="Übergabe & Aufräumen">
          <Row label="NEXUS-UEBERGABE.md" description="Ziel, Stand, Offenes – Claude liest die Datei zu Beginn und aktualisiert sie am Ende."><Button size="sm" kind="secondary" loading={busy === "ho"} icon={<FilePlus2 size={14} />} onClick={handover} disabled={!s.cloned || !!s.running}>Vorlage anlegen</Button></Row>
          <Row label="Repository trennen" description="Löscht Klon und Token von diesem Rechner."><Button size="sm" kind="ghost" className="!text-danger" icon={<Trash2 size={14} />} onClick={disconnect} disabled={!!busy || !!s.running}>Trennen</Button></Row>
        </Group>
      )}
    </div>
  );
}
