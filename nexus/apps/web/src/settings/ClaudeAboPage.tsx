// Einstellungen → Claude über mein Abo: Claude Code prüfen, Abo-Token verbinden (verschlüsselt gespeichert), testen, trennen.
// Danach antwortet @Claude bzw. der Claude-Kanal über das eigene Abo – in der Desktop-App und im Browser gleich.
import { t } from "../i18n";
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
      if (recheck) { toast(r.cli.found ? `Claude Code ${r.cli.version} gefunden` : t("settingsClaudeAboPage.claude_code_ist_noch_nicht"), { kind: r.cli.found ? "success" : "info" }); }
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
    if (!(await confirmDialog({ title: "Claude-Abo trennen?", text: t("settingsClaudeAboPage.dein_token_und_deine_claude"), confirm: t("chatCodeRepoTab.trennen"), danger: true }))) return;
    await api("/me/claude-abo", { method: "DELETE" });
    setTest(null); setReplace(false); toast(t("settingsClaudeAboPage.claude_abo_getrennt")); load();
  };

  const connected = !!s?.account;
  const step = !s ? 0 : !s.cli.found ? 1 : !connected || replace ? 2 : 3;

  return (
    <div>
      <PageHeader item={item} title={t("userSettings.claude_ueber_mein_abo")}
        description={t("settingsClaudeAboPage.nutze_dein_eigenes_claude_abo")} />

      {!s ? <div className="space-y-3"><div className="skeleton h-[92px] rounded-[14px]" /><div className="skeleton h-[160px] rounded-[14px]" /></div> : <>
        <Hero connected={connected} cliFound={s.cli.found} account={s.account} />

        {/* Schritt 1: Claude Code */}
        <Step n={1} done={s.cli.found} active={step === 1} title={t("settingsClaudeAboPage.claude_code_auf_dem_nexus")}
          meta={s.cli.found ? <Badge tone="ok">Version {s.cli.version}</Badge> : <Badge tone="warn">{t("settingsClaudeAboPage.nicht_gefunden")}</Badge>}>
          {s.cli.found ? (
            <p className="text-[13px] text-fg-muted">{t("settingsClaudeAboPage.claude_code_ist_installiert_nexus")}</p>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] text-fg-muted leading-relaxed">
                {t("settingsClaudeAboPage.nexus_braucht_das_kostenlose_programm")} <b className="text-fg">Claude Code</b> auf dem Rechner, auf dem Nexus läuft{s.canOpenTerminal ? " (also diesem PC)" : ""}.
                Öffne {s.platform === "win32" ? <><b className="text-fg">PowerShell</b> {t("settingsClaudeAboPage.startmenue_powershell")}</> : <>ein <b className="text-fg">Terminal</b></>} und füge diesen Befehl ein:
              </p>
              <CopyCode code={s.install.cmd} label={t("settingsClaudeAboPage.installationsbefehl")} />
              <div className="flex flex-wrap gap-2">
                {s.canOpenTerminal && <Button kind="secondary" size="sm" icon={<Download size={14} />} onClick={() => api("/me/claude-abo/terminal", { body: { what: "install" } }).then(() => toast(t("settingsClaudeAboPage.installation_im_terminal_gestartet_danach"), { kind: "success" })).catch((e) => toast(e.message))}>{t("settingsClaudeAboPage.im_terminal_installieren")}</Button>}
                <Button size="sm" icon={<RefreshCw size={14} className={checking ? "animate-spin" : ""} />} onClick={() => load(true)} disabled={checking}>{t("connectorsProviderSheet.erneut_pruefen")}</Button>
              </div>
            </div>
          )}
        </Step>

        {/* Schritt 2: Abo verbinden */}
        <Step n={2} done={connected && !replace} active={step === 2} title={t("settingsAdminPages.abo_verbinden")} disabled={!s.cli.found}
          meta={connected ? <Badge tone="ok">verbunden</Badge> : undefined}>
          {connected && !replace ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-fg-muted">
              <span className="inline-flex items-center gap-1.5"><KeyRound size={14} className="text-fg-subtle" />Token <code className="font-mono text-fg">sk-ant-…{s.account!.tokenHint}</code></span>
              <span>verbunden {fmtTime(s.account!.connectedAt)}</span>
              <div className="flex gap-2 ml-auto">
                <Button kind="ghost" size="sm" onClick={() => setReplace(true)}>{t("settingsClaudeAboPage.token_ersetzen")}</Button>
                <Button kind="ghost" size="sm" icon={<Unplug size={14} />} className="!text-danger" onClick={disconnect}>{t("chatCodeRepoTab.trennen")}</Button>
              </div>
            </div>
          ) : (
            <ConnectForm canOpenTerminal={s.canOpenTerminal} disabled={!s.cli.found} platform={s.platform}
              onCancel={connected ? () => setReplace(false) : undefined}
              onSaved={async () => { setReplace(false); await load(); runTest(); }} />
          )}
        </Step>

        {/* Schritt 3: Testen */}
        <Step n={3} done={!!(test?.ok ?? s.account?.lastTestOk)} active={step === 3} title={t("chatCodeRepoTab.verbindung_testen")} disabled={!connected} last>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" icon={testing ? undefined : <Zap size={14} />} loading={testing} disabled={!connected || testing} onClick={runTest}>{t("chatCodeRepoTab.verbindung_testen")}</Button>
            {!test && !testing && s.account?.lastTestAt && (
              <span className="text-[12.5px] text-fg-muted">Zuletzt {fmtTime(s.account.lastTestAt)}: {s.account.lastTestOk ? "erfolgreich" : "fehlgeschlagen"}</span>
            )}
            {testing && <span className="text-[12.5px] text-fg-muted">{t("settingsClaudeAboPage.claude_wird_gefragt_das_dauert")}</span>}
          </div>
          <AnimatePresence>
            {test && (
              <motion.div key="res" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}
                className={`mt-3 rounded-xl p-3 text-[13px] flex gap-2.5 items-start border ${test.ok ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10"}`} role="status">
                {test.ok ? <Check size={16} className="text-ok shrink-0 mt-px" /> : <AlertTriangle size={16} className="text-danger shrink-0 mt-px" />}
                <div className="min-w-0">
                  <div className="font-semibold text-fg-strong">{test.ok ? t("settingsClaudeAboPage.alles_bereit_claude_antwortet_ueber") : t("chatCodePanel.das_hat_nicht_geklappt")}</div>
                  <div className="text-fg-muted mt-0.5 break-words">{test.ok ? `Antwort „${test.message}“ in ${(test.ms / 1000).toFixed(1)} s${test.model ? ` · ${test.model}` : ""}` : test.message}</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {!test && s.account?.lastTestOk === false && s.account.lastError && (
            <p className="mt-2 text-[12.5px] text-danger">{s.account.lastError}</p>
          )}
        </Step>

        <Group title={t("settingsClaudeAboPage.so_funktioniert_s")} className="mt-7">
          <Info icon={<MessagesSquare size={15} />} title={t("settingsClaudeAboPage.wie_in_claude_selbst")}>{t("settingsClaudeAboPage.schreib_im_claude_kanal_oder")}</Info>
          <Info icon={<FolderInput size={15} />} title={t("chatClaudeSessions.sitzung_uebernehmen")}>{s.canImportSessions
            ? t("settingsClaudeAboPage.im_claude_kanal_findest_du")
            : t("settingsClaudeAboPage.eine_claude_code_sitzung_von")}</Info>
          <Info icon={<ShieldCheck size={15} />} title={t("settingsClaudeAboPage.sicher")}>{t("settingsClaudeAboPage.dein_token_wird_verschluesselt_gespeichert")}</Info>
          <Info icon={<Sparkles size={15} />} title={t("settingsClaudeAboPage.jede_person_ihr_eigenes_abo")}>Fragst du, läuft es über dein Abo; fragt jemand anderes, über dessen Abo. Ohne verbundenes Abo nutzt Nexus den API-Key des Servers, falls ein Admin einen hinterlegt hat.</Info>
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
          {ok ? t("settingsClaudeAboPage.claude_laeuft_ueber_dein_abo") : connected ? t("settingsClaudeAboPage.abo_verbunden_bitte_testen") : cliFound ? t("settingsClaudeAboPage.noch_nicht_verbunden") : t("settingsClaudeAboPage.claude_code_fehlt_noch")}
        </div>
        <div className="text-[13px] text-fg-muted mt-0.5">
          {ok ? t("settingsClaudeAboPage.wenn_du_claude_schreibst_antwortet") : connected ? t("settingsClaudeAboPage.der_letzte_test_ist_fehlgeschlagen") : t("settingsClaudeAboPage.in_drei_kurzen_schritten_eingerichtet")}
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
        {!disabled || done ? children : <p className="text-[13px] text-fg-subtle">{t("settingsClaudeAboPage.zuerst_den_schritt_davor_erledigen")}</p>}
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
    try { await api("/me/claude-abo", { method: "PUT", body: { token } }); setToken(""); toast(t("settingsClaudeAboPage.claude_abo_verbunden"), { kind: "success" }); onSaved(); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const terminal = () => api("/me/claude-abo/terminal", { body: { what: "setup-token" } }).then(() => toast(t("settingsClaudeAboPage.terminal_geoeffnet_folge_den_schritten"), { kind: "success" })).catch((e) => toast(e.message));
  return (
    <div className="space-y-4">
      <ol className="space-y-3 text-[13px] text-fg-muted">
        <li className="flex gap-2.5"><Num>a</Num><div className="flex-1 min-w-0">
          Öffne {platform === "win32" ? t("settingsClaudeAboPage.powershell_oder_die_eingabeaufforderung") : "ein Terminal"} auf deinem Computer und starte:
          <div className="mt-2 flex flex-wrap items-center gap-2"><CopyCode code="claude setup-token" label={t("settingsClaudeAboPage.befehl")} inline />
            {canOpenTerminal && <Button kind="secondary" size="sm" icon={<TerminalSquare size={14} />} onClick={terminal} disabled={disabled}>{t("settingsClaudeAboPage.terminal_oeffnen")}</Button>}</div>
        </div></li>
        <li className="flex gap-2.5"><Num>b</Num><div>{t("settingsClaudeAboPage.es_oeffnet_sich_der_browser")} <span className="text-fg-subtle">(Öffnet sich nichts, den angezeigten Link kopieren und im Browser öffnen; den Code von der Seite im Terminal einfügen.)</span></div></li>
        <li className="flex gap-2.5"><Num>c</Num><div>{t("settingsClaudeAboPage.das_terminal_zeigt_deinen_token")} <code className="font-mono text-fg">sk-ant-oat01-</code>). Kopiere ihn und füge ihn hier ein:</div></li>
      </ol>
      <form onSubmit={save} className="flex gap-2 items-start" autoComplete="off">
        <div className="flex-1 min-w-0">
          <div className="relative">
            <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
            <input type={show ? "text" : "password"} value={token} onChange={(e) => { setToken(e.target.value); setErr(""); }} disabled={disabled || busy}
              placeholder="sk-ant-oat01-…" aria-label={t("settingsClaudeAboPage.abo_token")} autoComplete="new-password" spellCheck={false} name="claude-abo-token"
              className={`field w-full !pl-9 !pr-10 font-mono !text-[13px] ${err ? "!border-danger" : ""}`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? t("settingsClaudeAboPage.token_verbergen") : t("settingsClaudeAboPage.token_anzeigen")} title={show ? t("settingsClaudeAboPage.token_verbergen") : t("settingsClaudeAboPage.token_anzeigen")}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-bg-hover">{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
          </div>
          <AnimatePresence>{err && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={tween(DUR.fast)} className="text-[12.5px] text-danger mt-1.5" role="alert">{err}</motion.p>}</AnimatePresence>
          <p className="text-[12px] text-fg-subtle mt-1.5 flex items-center gap-1"><ShieldCheck size={12} />{t("settingsClaudeAboPage.wird_verschluesselt_gespeichert_und_nie")}</p>
        </div>
        <Button type="submit" loading={busy} disabled={disabled || !token.trim()}>{t("guildSettings.verbinden")}</Button>
        {onCancel && <Button type="button" kind="ghost" onClick={onCancel}>{t("chatChatDialogs.abbrechen")}</Button>}
      </form>
      <a href="https://docs.claude.com/en/docs/claude-code/setup" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12.5px] text-link hover:underline">{t("settingsClaudeAboPage.hilfe_zu_claude_code")}<ExternalLink size={12} /></a>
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
      <IconButton label={copied ? t("channelSettings.kopiert") : `${label} kopieren`} size="sm" onClick={copy}>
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

