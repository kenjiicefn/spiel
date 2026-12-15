// Konto-Sicherheit: Benutzername ändern, 2FA mit Wiederherstellungscodes, API-Token-Rechte.
import { useState } from "react";
import { Copy, ShieldCheck, Lock, Download, RefreshCw, AtSign } from "lucide-react";
import { useStore } from "../store";
import { api } from "../api";
import { Button, IconButton, Input, Segmented, toast, confirmDialog } from "../components/ui";
import { Group, Row, Pad } from "./kit";

const err = (e: any) => toast(e?.message ?? "Fehler", { kind: "error" });

export const TOKEN_SCOPES = [
  { value: "read", label: "Nur lesen" }, { value: "write", label: "Lesen & schreiben" }, { value: "full", label: "Voller Zugriff" },
] as const;
export const SCOPE_HELP: Record<string, string> = {
  read: "Darf nur Daten abrufen – nichts ändern oder senden.",
  write: "Darf Nachrichten senden und Daten ändern, aber keine Server-, Rollen- oder Kanalverwaltung.",
  full: "Darf alles, was du darfst – außer Konto-Sicherheit (Passwort, 2FA, Tokens).",
};

export function UsernameGroup() {
  const { me, loadMe } = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const next = me?.username_next_change_at ? new Date(me.username_next_change_at) : null;
  const save = async () => {
    setBusy(true);
    try { await api("/me/username", { method: "PATCH", body: { username: f.username.trim().toLowerCase(), password: f.password } }); toast("Benutzername geändert", { kind: "success" }); setOpen(false); setF({ username: "", password: "" }); loadMe(); }
    catch (e) { err(e); } finally { setBusy(false); }
  };
  return (
    <Group>
      <Row label="Benutzername" description={next ? `Du kannst ihn wieder ab ${next.toLocaleDateString("de-DE")} ändern.` : "Damit meldest du dich an. Änderbar alle 7 Tage."}>
        <code className="text-[13px] text-fg-strong bg-bg-3 rounded-md px-2 py-1">{me.username}</code>
        <Button kind="secondary" size="sm" disabled={!!next} onClick={() => setOpen((v) => !v)}>Ändern</Button>
      </Row>
      {open && (
        <Pad>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Input label="Neuer Benutzername" hint="a–z, 0–9, _ und ." icon={<AtSign size={14} />} value={f.username} maxLength={32} onChange={(e: any) => setF({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, "") })} autoComplete="off" />
            <Input label="Passwort zur Bestätigung" type="password" autoComplete="current-password" icon={<Lock size={14} />} value={f.password} onChange={(e: any) => setF({ ...f, password: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setOpen(false)}>Abbrechen</Button><Button onClick={save} loading={busy} disabled={f.username.length < 2 || !f.password}>Speichern</Button></div>
        </Pad>
      )}
    </Group>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const text = codes.join("\n");
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`Nexus – 2FA-Wiederherstellungscodes\nJeder Code funktioniert genau einmal.\n\n${text}\n`], { type: "text/plain" })); a.download = "nexus-wiederherstellungscodes.txt"; a.click(); URL.revokeObjectURL(a.href); };
  return (
    <Pad>
      <div className="text-[13.5px] font-semibold text-fg-strong mb-1">Deine Wiederherstellungscodes</div>
      <p className="text-[12.5px] text-fg-muted mb-3">Bewahre sie sicher auf, zum Beispiel im Passwortmanager. Mit jedem Code kannst du dich einmal anmelden, wenn du dein Handy nicht hast. Sie werden nur jetzt angezeigt.</p>
      <div className="grid grid-cols-2 gap-1.5 mb-3" data-testid="recovery-codes">
        {codes.map((c) => <code key={c} className="bg-bg-0 rounded-lg px-3 py-2 text-[13px] font-mono tracking-wider text-fg-strong text-center">{c}</code>)}
      </div>
      <div className="flex gap-2 justify-end">
        <Button kind="secondary" icon={<Copy size={14} />} onClick={() => { navigator.clipboard.writeText(text); toast("Kopiert"); }}>Kopieren</Button>
        <Button kind="secondary" icon={<Download size={14} />} onClick={download}>Herunterladen</Button>
        <Button onClick={onDone}>Ich habe sie gespeichert</Button>
      </div>
    </Pad>
  );
}

export function TwoFactorGroup() {
  const { me, loadMe } = useStore();
  const [totp, setTotp] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [form, setForm] = useState<null | "disable" | "regen">(null);
  const [f, setF] = useState({ password: "", code: "" });
  const [busy, setBusy] = useState(false);
  const refresh = () => api("/me/2fa/recovery-codes").then((r) => setRemaining(r.remaining)).catch(() => {});
  if (me.totp_enabled && remaining === null) refresh();
  const enable = async () => {
    try { const r = await api("/me/2fa/enable", { body: { secret: totp!.secret, code } }); setTotp(null); setCode(""); setCodes(r.recoveryCodes); await loadMe(); setRemaining(r.recoveryCodes.length); toast("2FA aktiv", { kind: "success" }); }
    catch (e) { err(e); }
  };
  const submit = async () => {
    setBusy(true);
    try {
      if (form === "disable") { await api("/me/2fa/disable", { body: f }); toast("2FA deaktiviert"); setRemaining(null); await loadMe(); }
      else { const r = await api("/me/2fa/recovery-codes", { body: f }); setCodes(r.recoveryCodes); setRemaining(r.recoveryCodes.length); }
      setForm(null); setF({ password: "", code: "" });
    } catch (e) { err(e); } finally { setBusy(false); }
  };
  return (
    <Group title="Zwei-Faktor-Authentifizierung">
      <Row label={me.totp_enabled ? "2FA ist aktiv" : "2FA ist aus"}
        description={me.totp_enabled ? `Bei der Anmeldung fragen wir zusätzlich nach einem Code aus deiner Authenticator-App.${remaining !== null ? ` Wiederherstellungscodes übrig: ${remaining}.` : ""}` : "Schütze deinen Account mit einem Code aus einer Authenticator-App (1Password, Aegis, Google Authenticator …)."}
        icon={<span className={`w-9 h-9 rounded-full flex items-center justify-center ${me.totp_enabled ? "bg-ok/15 text-ok" : "bg-bg-3 text-fg-muted"}`}><ShieldCheck size={17} /></span>}>
        {me.totp_enabled
          ? <><Button kind="secondary" size="sm" icon={<RefreshCw size={13} />} onClick={() => setForm(form === "regen" ? null : "regen")}>Neue Codes</Button><Button kind="secondary" size="sm" onClick={() => setForm(form === "disable" ? null : "disable")}>2FA deaktivieren</Button></>
          : !totp && <Button onClick={async () => setTotp(await api("/me/2fa/setup", { body: {} }))}>2FA einrichten</Button>}
      </Row>
      {form && (
        <Pad>
          <p className="text-[13px] text-fg-muted mb-3">{form === "disable" ? "Dein Account ist danach nur noch durch das Passwort geschützt. Bestätige mit Passwort und einem aktuellen Code (oder Wiederherstellungscode)." : "Die bisherigen Wiederherstellungscodes werden ungültig. Bestätige mit Passwort und einem aktuellen Code aus der App."}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Input label="Passwort" type="password" autoComplete="current-password" value={f.password} onChange={(e: any) => setF({ ...f, password: e.target.value })} />
            <Input label="2FA-Code" inputMode="numeric" autoComplete="one-time-code" value={f.code} onChange={(e: any) => setF({ ...f, code: e.target.value })} placeholder="123456" />
          </div>
          <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setForm(null)}>Abbrechen</Button><Button kind={form === "disable" ? "danger" : "primary"} loading={busy} disabled={!f.password || !f.code} onClick={submit}>{form === "disable" ? "Deaktivieren" : "Neue Codes erstellen"}</Button></div>
        </Pad>
      )}
      {totp && !me.totp_enabled && (
        <Pad>
          <p className="text-[13px] text-fg-muted mb-2">1. Füge diesen Schlüssel in deiner Authenticator-App hinzu oder <a href={totp.uri} className="text-[var(--link)] hover:underline">öffne ihn direkt</a>:</p>
          <div className="flex items-center gap-2 mb-4">
            <code className="flex-1 bg-bg-0 rounded-lg px-3 py-2 break-all text-[13px] font-mono tracking-wider text-fg-strong">{totp.secret}</code>
            <IconButton label="Schlüssel kopieren" onClick={() => { navigator.clipboard.writeText(totp.secret); toast("Kopiert"); }}><Copy size={15} /></IconButton>
          </div>
          <p className="text-[13px] text-fg-muted mb-2">2. Gib den 6-stelligen Code aus der App ein:</p>
          <div className="flex gap-2 items-start">
            <Input value={code} onChange={(e: any) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" inputMode="numeric" className="w-36 tracking-[0.3em] font-mono" wrapClassName="!mb-0" />
            <Button disabled={code.length !== 6} onClick={enable}>Aktivieren</Button>
          </div>
        </Pad>
      )}
      {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}
    </Group>
  );
}

/** Auswahl für neue API-Tokens: Rechte + Ablauf. */
export function TokenOptions({ scope, setScope, days, setDays }: { scope: string; setScope: (s: string) => void; days: string; setDays: (s: string) => void }) {
  return (
    <div className="mb-3 grid gap-3">
      <div><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Rechte</div>
        <Segmented size="sm" value={scope as any} onChange={setScope} options={TOKEN_SCOPES.map((s) => ({ value: s.value, label: s.label }))} />
        <div className="text-[12px] text-fg-subtle mt-1.5">{SCOPE_HELP[scope]}</div></div>
      <div><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Gültig für</div>
        <Segmented size="sm" value={days} onChange={setDays} options={[{ value: "30", label: "30 Tage" }, { value: "90", label: "90 Tage" }, { value: "365", label: "1 Jahr" }, { value: "", label: "Unbegrenzt" }]} /></div>
    </div>
  );
}
export { confirmDialog };
