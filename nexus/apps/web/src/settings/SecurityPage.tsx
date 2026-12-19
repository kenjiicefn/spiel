// Konto-Sicherheit: Benutzername ändern, 2FA mit Wiederherstellungscodes, API-Token-Rechte.
import { t, getLocale } from "../i18n";
import { useState } from "react";
import { Copy, ShieldCheck, Lock, Download, RefreshCw, AtSign } from "lucide-react";
import { useStore } from "../store";
import { api } from "../api";
import { Button, IconButton, Input, Segmented, toast, confirmDialog } from "../components/ui";
import { Group, Row, Pad } from "./kit";

const err = (e: any) => toast(e?.message ?? t("designsounds.fehler"), { kind: "error" });

export const TOKEN_SCOPES = [
  { value: "read", label: t("userSettings.nur_lesen") }, { value: "write", label: t("userSettings.lesen_schreiben") }, { value: "full", label: t("userSettings.voller_zugriff") },
] as const;
export const SCOPE_HELP: Record<string, string> = {
  read: t("settingsSecurityPage.darf_nur_daten_abrufen_nichts"),
  write: t("settingsSecurityPage.darf_nachrichten_senden_und_daten"),
  full: t("settingsSecurityPage.darf_alles_was_du_darfst"),
};

export function UsernameGroup() {
  const { me, loadMe } = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const next = me?.username_next_change_at ? new Date(me.username_next_change_at) : null;
  const save = async () => {
    setBusy(true);
    try { await api("/me/username", { method: "PATCH", body: { username: f.username.trim().toLowerCase(), password: f.password } }); toast(t("settingsSecurityPage.benutzername_geaendert"), { kind: "success" }); setOpen(false); setF({ username: "", password: "" }); loadMe(); }
    catch (e) { err(e); } finally { setBusy(false); }
  };
  return (
    <Group>
      <Row label={t("settingsProfilePage.benutzername")} description={next ? t("settingsSecurityPage.du_kannst_ihn_wieder_ab", { v: next.toLocaleDateString(getLocale()) }) : t("settingsSecurityPage.damit_meldest_du_dich_an")}>
        <code className="text-[13px] text-fg-strong bg-bg-3 rounded-md px-2 py-1">{me.username}</code>
        <Button kind="secondary" size="sm" disabled={!!next} onClick={() => setOpen((v) => !v)}>{t("userSettings.aendern_2")}</Button>
      </Row>
      {open && (
        <Pad>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Input label={t("settingsSecurityPage.neuer_benutzername")} hint="a–z, 0–9, _ und ." icon={<AtSign size={14} />} value={f.username} maxLength={32} onChange={(e: any) => setF({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, "") })} autoComplete="off" />
            <Input label={t("settingsSecurityPage.passwort_zur_bestaetigung")} type="password" autoComplete="current-password" icon={<Lock size={14} />} value={f.password} onChange={(e: any) => setF({ ...f, password: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setOpen(false)}>{t("chatChatDialogs.abbrechen")}</Button><Button onClick={save} loading={busy} disabled={f.username.length < 2 || !f.password}>{t("chatMessageItem.speichern")}</Button></div>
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
      <div className="text-[13.5px] font-semibold text-fg-strong mb-1">{t("settingsSecurityPage.deine_wiederherstellungscodes")}</div>
      <p className="text-[12.5px] text-fg-muted mb-3">{t("settingsSecurityPage.bewahre_sie_sicher_auf_zum")}</p>
      <div className="grid grid-cols-2 gap-1.5 mb-3" data-testid="recovery-codes">
        {codes.map((c) => <code key={c} className="bg-bg-0 rounded-lg px-3 py-2 text-[13px] font-mono tracking-wider text-fg-strong text-center">{c}</code>)}
      </div>
      <div className="flex gap-2 justify-end">
        <Button kind="secondary" icon={<Copy size={14} />} onClick={() => { navigator.clipboard.writeText(text); toast(t("channelSettings.kopiert")); }}>{t("modals.kopieren")}</Button>
        <Button kind="secondary" icon={<Download size={14} />} onClick={download}>{t("chatLightbox.herunterladen")}</Button>
        <Button onClick={onDone}>{t("settingsSecurityPage.ich_habe_sie_gespeichert")}</Button>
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
    try { const r = await api("/me/2fa/enable", { body: { secret: totp!.secret, code } }); setTotp(null); setCode(""); setCodes(r.recoveryCodes); await loadMe(); setRemaining(r.recoveryCodes.length); toast(t("settingsSecurityPage.2fa_aktiv"), { kind: "success" }); }
    catch (e) { err(e); }
  };
  const submit = async () => {
    setBusy(true);
    try {
      if (form === "disable") { await api("/me/2fa/disable", { body: f }); toast(t("settingsSecurityPage.2fa_deaktiviert")); setRemaining(null); await loadMe(); }
      else { const r = await api("/me/2fa/recovery-codes", { body: f }); setCodes(r.recoveryCodes); setRemaining(r.recoveryCodes.length); }
      setForm(null); setF({ password: "", code: "" });
    } catch (e) { err(e); } finally { setBusy(false); }
  };
  return (
    <Group title={t("settingsSecurityPage.zwei_faktor_authentifizierung")}>
      <Row label={me.totp_enabled ? t("settingsSecurityPage.2fa_ist_aktiv") : t("settingsSecurityPage.2fa_ist_aus")}
        description={me.totp_enabled ? t("settingsSecurityPage.bei_der_anmeldung_fragen_wir", { v: remaining !== null ? t("settingsSecurityPage.wiederherstellungscodes_uebrig_remaining", { remaining }) : "" }) : t("settingsSecurityPage.schuetze_deinen_account_mit_einem")}
        icon={<span className={`w-9 h-9 rounded-full flex items-center justify-center ${me.totp_enabled ? "bg-ok/15 text-ok" : "bg-bg-3 text-fg-muted"}`}><ShieldCheck size={17} /></span>}>
        {me.totp_enabled
          ? <><Button kind="secondary" size="sm" icon={<RefreshCw size={13} />} onClick={() => setForm(form === "regen" ? null : "regen")}>{t("settingsSecurityPage.neue_codes")}</Button><Button kind="secondary" size="sm" onClick={() => setForm(form === "disable" ? null : "disable")}>{t("settingsSecurityPage.2fa_deaktivieren")}</Button></>
          : !totp && <Button onClick={async () => setTotp(await api("/me/2fa/setup", { body: {} }))}>{t("settingsSecurityPage.2fa_einrichten")}</Button>}
      </Row>
      {form && (
        <Pad>
          <p className="text-[13px] text-fg-muted mb-3">{form === "disable" ? t("settingsSecurityPage.dein_account_ist_danach_nur") : t("settingsSecurityPage.die_bisherigen_wiederherstellungscodes_werden_ungueltig")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Input label={t("settingsSecurityPage.passwort")} type="password" autoComplete="current-password" value={f.password} onChange={(e: any) => setF({ ...f, password: e.target.value })} />
            <Input label={t("settingsSecurityPage.2fa_code")} inputMode="numeric" autoComplete="one-time-code" value={f.code} onChange={(e: any) => setF({ ...f, code: e.target.value })} placeholder="123456" />
          </div>
          <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setForm(null)}>{t("chatChatDialogs.abbrechen")}</Button><Button kind={form === "disable" ? "danger" : "primary"} loading={busy} disabled={!f.password || !f.code} onClick={submit}>{form === "disable" ? t("settingsSecurityPage.deaktivieren") : t("settingsSecurityPage.neue_codes_erstellen")}</Button></div>
        </Pad>
      )}
      {totp && !me.totp_enabled && (
        <Pad>
          <p className="text-[13px] text-fg-muted mb-2">{t("settingsSecurityPage.1_fuege_diesen_schluessel_in")} <a href={totp.uri} className="text-[var(--link)] hover:underline">{t("settingsSecurityPage.oeffne_ihn_direkt")}</a>:</p>
          <div className="flex items-center gap-2 mb-4">
            <code className="flex-1 bg-bg-0 rounded-lg px-3 py-2 break-all text-[13px] font-mono tracking-wider text-fg-strong">{totp.secret}</code>
            <IconButton label={t("settingsSecurityPage.schluessel_kopieren")} onClick={() => { navigator.clipboard.writeText(totp.secret); toast(t("channelSettings.kopiert")); }}><Copy size={15} /></IconButton>
          </div>
          <p className="text-[13px] text-fg-muted mb-2">{t("settingsSecurityPage.2_gib_den_6_stelligen")}</p>
          <div className="flex gap-2 items-start">
            <Input value={code} onChange={(e: any) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" inputMode="numeric" className="w-36 tracking-[0.3em] font-mono" wrapClassName="!mb-0" />
            <Button disabled={code.length !== 6} onClick={enable}>{t("notificationsNotificationPanel.aktivieren")}</Button>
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
      <div><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{t("settingsRolesPage.rechte")}</div>
        <Segmented size="sm" value={scope as any} onChange={setScope} options={TOKEN_SCOPES.map((s) => ({ value: s.value, label: s.label }))} />
        <div className="text-[12px] text-fg-subtle mt-1.5">{SCOPE_HELP[scope]}</div></div>
      <div><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{t("settingsAdminPages.gueltig_fuer")}</div>
        <Segmented size="sm" value={days} onChange={setDays} options={[{ value: "30", label: t("charts.30_tage") }, { value: "90", label: t("charts.90_tage") }, { value: "365", label: t("charts.1_jahr") }, { value: "", label: t("chatChatDialogs.unbegrenzt") }]} /></div>
    </div>
  );
}
export { confirmDialog };
