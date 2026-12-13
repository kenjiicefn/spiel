// Einstellungen → Claude über mein Abo: Claude Code prüfen, Abo-Token verbinden (verschlüsselt gespeichert), testen, trennen.
// Danach antwortet @Claude bzw. der Claude-Kanal über das eigene Abo – in der Desktop-App und im Browser gleich.
import { useEffect, useState } from "react";
import { Check, Copy, RefreshCw, TerminalSquare, KeyRound, Zap, Unplug, Sparkles, ShieldCheck, MessagesSquare, AlertTriangle, ExternalLink, Download, Eye, EyeOff, FolderInput } from "lucide-react";
import { api, fmtTime } from "../api";
import { Button, IconButton, Badge, toast, confirmDialog } from "../components/ui";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { Group, PageHeader, type SettingsItem } from "./kit";

type Status = {
  cli: { found: boolean; version?: string };
  platform: string;
  install: { shell: string; cmd: string };
  canOpenTerminal: boolean;
  canImportSessions?: boolean;
  account: null | { tokenHint: string; connectedAt: string; lastTestAt: string | null; lastTestOk: boolean | null; lastError: string | null };
};
type TestResult = { ok: boolean; message: string; ms: number; model?: string };

const CLAUDE = "#d97757";

export default function ClaudeAboPage({ item }: { item: SettingsItem }) {
  const [s, setS] = useState<Status | null>(null);
  const [checking, setChecking] = useState(false);
  const [replace, setReplace] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);

  const load = async (recheck = false) => {
    if (recheck) setChecking(true);
    try {
      const r = await api<Status>(`/me/claude-abo${recheck ? "?recheck=1" : ""}`);
      setS(r);
      if (recheck) { toast(r.cli.found ? `Claude Code ${r.cli.version} gefunden` : "Claude Code ist noch nicht installiert", { kind: r.cli.found ? "success" : "info" }); }
    } catch (e: any) { toast(e.message); }
    setChecking(false);
  };
  useEffect(() => { load(); }, []);

  const runTest = async () => {
    setTesting(true); setTest(null);
    try { const r = await api<TestResult>("/me/claude-abo/test", { body: {} }); setTest(r); playUi(r.ok ? "success" : "error"); load(); }
    catch (e: any) { setTest({ ok: false, message: e.message, ms: 0 }); playUi("error"); }
    setTesting(false);
  };
  const disconnect = async () => {
    if (!(await confirmDialog({ title: "Claude-Abo trennen?", text: "Dein Token und deine Claude-Unterhaltungen auf diesem Server werden gelöscht. @Claude nutzt danach wieder den API-Key des Servers (falls vorhanden).", confirm: "Trennen", danger: true }))) return;
    await api("/me/claude-abo", { method: "DELETE" });
    setTest(null); setReplace(false); toast("Claude-Abo getrennt"); load();
  };

  const connected = !!s?.account;
  const step = !s ? 0 : !s.cli.found ? 1 : !connected || replace ? 2 : 3;

  return (
    <div>
      <PageHeader item={item} title="Claude über mein Abo"
        description="Nutze dein eigenes Claude-Abo (Pro oder Max) für @Claude und den Claude-Kanal – in der Desktop-App, im Browser und auf dem Handy. Keine API-Kosten: Es gelten die Limits deines Abos." />

      {!s ? <div className="space-y-3"><div className="skeleton h-[92px] rounded-[14px]" /><div className="skeleton h-[160px] rounded-[14px]" /></div> : <>
        <Hero connected={connected} cliFound={s.cli.found} account={s.account} />

        {/* Schritt 1: Claude Code */}
        <Step n={1} done={s.cli.found} active={step === 1} title="Claude Code auf dem Nexus-Rechner"
          meta={s.cli.found ? <Badge tone="ok">Version {s.cli.version}</Badge> : <Badge tone="warn">nicht gefunden</Badge>}>
          {s.cli.found ? (
            <p className="text-[13px] text-fg-muted">Claude Code ist installiert. Nexus startet es für dich – nur mit den Nexus-Werkzeugen, ohne Zugriff auf Dateien oder die Kommandozeile.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] text-fg-muted leading-relaxed">
                Nexus braucht das kostenlose Programm <b className="text-fg">Claude Code</b> auf dem Rechner, auf dem Nexus läuft{s.canOpenTerminal ? " (also diesem PC)" : ""}.
                Öffne {s.platform === "win32" ? <><b className="text-fg">PowerShell</b> (Startmenü → „PowerShell“)</> : <>ein <b className="text-fg">Terminal</b></>} und füge diesen Befehl ein:
              </p>
              <CopyCode code={s.install.cmd} label="Installationsbefehl" />
              <div className="flex flex-wrap gap-2">
                {s.canOpenTerminal && <Button kind="secondary" size="sm" icon={<Download size={14} />} onClick={() => api("/me/claude-abo/terminal", { body: { what: "install" } }).then(() => toast("Installation im Terminal gestartet – danach „Erneut prüfen“", { kind: "success" })).catch((e) => toast(e.message))}>Im Terminal installieren</Button>}
                <Button size="sm" icon={<RefreshCw size={14} className={checking ? "animate-spin" : ""} />} onClick={() => load(true)} disabled={checking}>Erneut prüfen</Button>
              </div>
            </div>
          )}
        </Step>

        {/* Schritt 2: Abo verbinden */}
        <Step n={2} done={connected && !replace} active={step === 2} title="Abo verbinden" disabled={!s.cli.found}
          meta={connected ? <Badge tone="ok">verbunden</Badge> : undefined}>
          {connected && !replace ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-fg-muted">
              <span className="inline-flex items-center gap-1.5"><KeyRound size={14} className="text-fg-subtle" />Token <code className="font-mono text-fg">sk-ant-…{s.account!.tokenHint}</code></span>
              <span>verbunden {fmtTime(s.account!.connectedAt)}</span>
              <div className="flex gap-2 ml-auto">
                <Button kind="ghost" size="sm" onClick={() => setReplace(true)}>Token ersetzen</Button>
                <Button kind="ghost" size="sm" icon={<Unplug size={14} />} className="!text-danger" onClick={disconnect}>Trennen</Button>
              </div>
            </div>
          ) : (
            <ConnectForm canOpenTerminal={s.canOpenTerminal} disabled={!s.cli.found} platform={s.platform}
              onCancel={connected ? () => setReplace(false) : undefined}
              onSaved={async () => { setReplace(false); await load(); runTest(); }} />
          )}
        </Step>

        {/* Schritt 3: Testen */}
        <Step n={3} done={!!(test?.ok ?? s.account?.lastTestOk)} active={step === 3} title="Verbindung testen" disabled={!connected} last>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" icon={testing ? undefined : <Zap size={14} />} loading={testing} disabled={!connected || testing} onClick={runTest}>Verbindung testen</Button>
            {!test && !testing && s.account?.lastTestAt && (
              <span className="text-[12.5px] text-fg-muted">Zuletzt {fmtTime(s.account.lastTestAt)}: {s.account.lastTestOk ? "erfolgreich" : "fehlgeschlagen"}</span>
            )}
            {testing && <span className="text-[12.5px] text-fg-muted">Claude wird gefragt … das dauert ein paar Sekunden.</span>}
          </div>
          <AnimatePresence>
            {test && (
              <motion.div key="res" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}
                className={`mt-3 rounded-xl p-3 text-[13px] flex gap-2.5 items-start border ${test.ok ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10"}`} role="status">
                {test.ok ? <Check size={16} className="text-ok shrink-0 mt-px" /> : <AlertTriangle size={16} className="text-danger shrink-0 mt-px" />}
                <div className="min-w-0">
                  <div className="font-semibold text-fg-strong">{test.ok ? "Alles bereit – Claude antwortet über dein Abo." : "Das hat nicht geklappt"}</div>
                  <div className="text-fg-muted mt-0.5 break-words">{test.ok ? `Antwort „${test.message}“ in ${(test.ms / 1000).toFixed(1)} s${test.model ? ` · ${test.model}` : ""}` : test.message}</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {!test && s.account?.lastTestOk === false && s.account.lastError && (
            <p className="mt-2 text-[12.5px] text-danger">{s.account.lastError}</p>
          )}
        </Step>

        <Group title="So funktioniert’s" className="mt-7">
          <Info icon={<MessagesSquare size={15} />} title="Wie in Claude selbst">Schreib im Claude-Kanal oder erwähne @Claude. Die Antwort erscheint live, Folgefragen setzen die Unterhaltung fort. „Neuer Chat“ beginnt von vorn, „Abbrechen“ stoppt Claude.</Info>
          <Info icon={<FolderInput size={15} />} title="Sitzung übernehmen">{s.canImportSessions
            ? "Im Claude-Kanal findest du oben den Knopf „Sitzung übernehmen“: Damit setzt du eine Claude-Code-Sitzung von diesem PC in Nexus fort. Cloud-Sitzungen von claude.ai lassen sich nicht auslesen – hol sie vorher mit „claude --teleport“ auf den PC."
            : "Eine Claude-Code-Sitzung von deinem PC in Nexus fortzusetzen geht nur in der Desktop-App (Nexus und Claude Code auf demselben Rechner)."}</Info>
          <Info icon={<ShieldCheck size={15} />} title="Sicher">Dein Token wird verschlüsselt gespeichert und nie wieder angezeigt. Claude bekommt nur die Nexus-Werkzeuge mit deinen Rechten – keine Kommandozeile, keine Dateien auf dem Rechner.</Info>
          <Info icon={<Sparkles size={15} />} title="Jede Person ihr eigenes Abo">Fragst du, läuft es über dein Abo; fragt jemand anderes, über dessen Abo. Ohne verbundenes Abo nutzt Nexus den API-Key des Servers, falls ein Admin einen hinterlegt hat.</Info>
        </Group>
      </>}
    </div>
  );
}

function Hero({ connected, cliFound, account }: { connected: boolean; cliFound: boolean; account: Status["account"] }) {
  const ok = connected && account?.lastTestOk !== false;
  return (
    <div className="surface p-4 mb-6 flex items-center gap-4 overflow-hidden relative" style={ok ? { borderColor: "color-mix(in oklab, var(--ok) 35%, transparent)" } : undefined}>
      <div className="absolute -right-10 -top-16 w-48 h-48 rounded-full pointer-events-none" style={{ background: `radial-gradient(closest-side, color-mix(in oklab, ${CLAUDE} 22%, transparent), transparent)` }} />
      <span className="relative w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-1" style={{ background: `linear-gradient(135deg, #e8977a, #c4623f)` }}>
        <Sparkles size={22} />
        <span className="absolute -right-0.5 -bottom-0.5 w-3.5 h-3.5 rounded-full" style={{ background: ok ? "var(--ok)" : connected ? "var(--warn)" : "var(--fg-subtle)", boxShadow: "0 0 0 2.5px var(--bg-2)" }} />
      </span>
      <div className="relative min-w-0">
        <div className="text-[15px] font-semibold text-fg-strong tracking-tight">
          {ok ? "Claude läuft über dein Abo" : connected ? "Abo verbunden – bitte testen" : cliFound ? "Noch nicht verbunden" : "Claude Code fehlt noch"}
        </div>
        <div className="text-[13px] text-fg-muted mt-0.5">
          {ok ? "Wenn du @Claude schreibst, antwortet Claude über dein eigenes Claude-Abo." : connected ? "Der letzte Test ist fehlgeschlagen. Prüfe den Token unten." : "In drei kurzen Schritten eingerichtet – dauert etwa zwei Minuten."}
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, done, active, disabled, meta, children, last }: { n: number; title: string; done?: boolean; active?: boolean; disabled?: boolean; meta?: React.ReactNode; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`relative flex gap-4 ${disabled ? "opacity-55" : ""}`}>
      <div className="flex flex-col items-center shrink-0">
        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[12.5px] font-bold tabular-nums transition-colors ${done ? "bg-ok text-white" : active ? "text-white" : "bg-bg-3 text-fg-muted"}`}
          style={!done && active ? { background: CLAUDE, boxShadow: `0 0 0 4px color-mix(in oklab, ${CLAUDE} 22%, transparent)` } : undefined}>
          {done ? <Check size={14} strokeWidth={3} /> : n}
        </span>
        {!last && <span className={`w-px flex-1 my-1.5 ${done ? "bg-ok/50" : "bg-[var(--separator)]"}`} />}
      </div>
      <div className={`flex-1 min-w-0 ${last ? "" : "pb-6"}`}>
        <div className="flex items-center gap-2 h-7 mb-1.5">
          <h3 className="text-[14.5px] font-semibold text-fg-strong tracking-tight">{title}</h3>
          {meta}
        </div>
        {!disabled || done ? children : <p className="text-[13px] text-fg-subtle">Zuerst den Schritt davor erledigen.</p>}
      </div>
    </div>
  );
}

function ConnectForm({ canOpenTerminal, disabled, platform, onSaved, onCancel }: { canOpenTerminal: boolean; disabled: boolean; platform: string; onSaved: () => void; onCancel?: () => void }) {
  const [token, setToken] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!token.trim()) return;
    setBusy(true); setErr("");
    try { await api("/me/claude-abo", { method: "PUT", body: { token } }); setToken(""); toast("Claude-Abo verbunden", { kind: "success" }); onSaved(); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const terminal = () => api("/me/claude-abo/terminal", { body: { what: "setup-token" } }).then(() => toast("Terminal geöffnet – folge den Schritten dort", { kind: "success" })).catch((e) => toast(e.message));
  return (
    <div className="space-y-4">
      <ol className="space-y-3 text-[13px] text-fg-muted">
        <li className="flex gap-2.5"><Num>a</Num><div className="flex-1 min-w-0">
          Öffne {platform === "win32" ? "PowerShell oder die Eingabeaufforderung" : "ein Terminal"} auf deinem Computer und starte:
          <div className="mt-2 flex flex-wrap items-center gap-2"><CopyCode code="claude setup-token" label="Befehl" inline />
            {canOpenTerminal && <Button kind="secondary" size="sm" icon={<TerminalSquare size={14} />} onClick={terminal} disabled={disabled}>Terminal öffnen</Button>}</div>
        </div></li>
        <li className="flex gap-2.5"><Num>b</Num><div>Es öffnet sich der Browser: Melde dich bei Claude an und bestätige. <span className="text-fg-subtle">(Öffnet sich nichts, den angezeigten Link kopieren und im Browser öffnen; den Code von der Seite im Terminal einfügen.)</span></div></li>
        <li className="flex gap-2.5"><Num>c</Num><div>Das Terminal zeigt deinen Token (beginnt mit <code className="font-mono text-fg">sk-ant-oat01-</code>). Kopiere ihn und füge ihn hier ein:</div></li>
      </ol>
      <form onSubmit={save} className="flex gap-2 items-start" autoComplete="off">
        <div className="flex-1 min-w-0">
          <div className="relative">
            <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
            <input type={show ? "text" : "password"} value={token} onChange={(e) => { setToken(e.target.value); setErr(""); }} disabled={disabled || busy}
              placeholder="sk-ant-oat01-…" aria-label="Abo-Token" autoComplete="new-password" spellCheck={false} name="claude-abo-token"
              className={`field w-full !pl-9 !pr-10 font-mono !text-[13px] ${err ? "!border-danger" : ""}`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Token verbergen" : "Token anzeigen"} title={show ? "Token verbergen" : "Token anzeigen"}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-bg-hover">{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
          </div>
          <AnimatePresence>{err && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={tween(DUR.fast)} className="text-[12.5px] text-danger mt-1.5" role="alert">{err}</motion.p>}</AnimatePresence>
          <p className="text-[12px] text-fg-subtle mt-1.5 flex items-center gap-1"><ShieldCheck size={12} />Wird verschlüsselt gespeichert und nie wieder angezeigt.</p>
        </div>
        <Button type="submit" loading={busy} disabled={disabled || !token.trim()}>Verbinden</Button>
        {onCancel && <Button type="button" kind="ghost" onClick={onCancel}>Abbrechen</Button>}
      </form>
      <a href="https://docs.claude.com/en/docs/claude-code/setup" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12.5px] text-link hover:underline">Hilfe zu Claude Code<ExternalLink size={12} /></a>
    </div>
  );
}

const Num = ({ children }: { children: React.ReactNode }) => (
  <span className="w-5 h-5 rounded-md bg-bg-3 text-fg-muted text-[11px] font-bold flex items-center justify-center shrink-0 mt-px uppercase">{children}</span>
);

function CopyCode({ code, label, inline }: { code: string; label: string; inline?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(code); setCopied(true); playUi("tap"); setTimeout(() => setCopied(false), 1400); };
  return (
    <div className={`flex items-center gap-1.5 bg-bg-0 rounded-lg pl-3 pr-1 py-1 ${inline ? "" : "w-full"}`}>
      <code className="flex-1 min-w-0 font-mono text-[12.5px] text-fg-strong break-all select-all">{code}</code>
      <IconButton label={copied ? "Kopiert" : `${label} kopieren`} size="sm" onClick={copy}>
        {copied ? <Check size={14} className="text-ok" /> : <Copy size={14} />}
      </IconButton>
    </div>
  );
}

function Info({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3 flex gap-3">
      <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${CLAUDE} 15%, transparent)`, color: CLAUDE }}>{icon}</span>
      <div><div className="text-[13.5px] font-medium text-fg-strong">{title}</div><div className="text-[12.5px] text-fg-muted mt-0.5 leading-relaxed">{children}</div></div>
    </div>
  );
}

