// Postfächer verbinden und verwalten: Server, Verbindungstest, Teilen mit dem Team, Abrufstatus.
import { t, fmtRelative } from "../../i18n";
import { useEffect, useState } from "react";
import { Mail, Plus, RefreshCw, Trash2, CheckCircle2, AlertTriangle, ShieldCheck, Pencil, Users, Loader2, ArrowLeft } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, IconButton, Input, Modal, Select, Toggle, confirmDialog, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { presetFor, SEC_LABEL, type Account, type Security } from "./shared";

interface Form {
  label: string; email: string; from_name: string; username: string; password: string;
  imap_host: string; imap_port: string; imap_security: Security; smtp_host: string; smtp_port: string; smtp_security: Security;
  crm_link: boolean; share_mode: "none" | "all" | "role"; share_role_id: string; share_send: boolean; enabled: boolean;
}
const blank = (): Form => ({ label: "", email: "", from_name: "", username: "", password: "", imap_host: "", imap_port: "993", imap_security: "tls", smtp_host: "", smtp_port: "587", smtp_security: "starttls", crm_link: true, share_mode: "none", share_role_id: "", share_send: false, enabled: true });
const fromAccount = (a: Account): Form => ({ label: a.label, email: a.email, from_name: a.from_name, username: a.username ?? a.email, password: "", imap_host: a.imap_host ?? "", imap_port: String(a.imap_port ?? 993), imap_security: a.imap_security ?? "tls", smtp_host: a.smtp_host ?? "", smtp_port: String(a.smtp_port ?? 587), smtp_security: a.smtp_security ?? "starttls", crm_link: a.crm_link, share_mode: a.share_mode, share_role_id: a.share_role_id ?? "", share_send: a.share_send, enabled: a.enabled });
const SecSelect = ({ label, value, onChange }: { label: string; value: Security; onChange: (v: Security) => void }) => (
  <Select label={label} value={value} onChange={(e: any) => onChange(e.target.value)}>{(["tls", "starttls", "none"] as Security[]).map((s) => <option key={s} value={s}>{SEC_LABEL(s)}</option>)}</Select>);

type TestResult = { ok: boolean; imap: { ok: boolean; error?: string; detail?: string }; smtp: { ok: boolean; error?: string } };

function AccountForm({ guild, account, onDone, onCancel }: { guild: any; account: Account | null; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState<Form>(account ? fromAccount(account) : blank());
  const [busy, setBusy] = useState(false); const [testing, setTesting] = useState(false);
  const [res, setRes] = useState<TestResult | null>(null); const [err, setErr] = useState("");
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((o) => ({ ...o, [k]: v })); setRes(null); };
  const roles = (guild.roles ?? []).filter((r: any) => !r.is_everyone);
  const preset = !account ? presetFor(f.email) : undefined;

  const applyEmail = (email: string) => {
    const p = presetFor(email);
    setF((o) => ({ ...o, email, username: !o.username || o.username === o.email ? email : o.username,
      ...(p && !account && !o.imap_host ? { imap_host: p.imap[0], imap_port: String(p.imap[1]), imap_security: p.imap[2], smtp_host: p.smtp[0], smtp_port: String(p.smtp[1]), smtp_security: p.smtp[2] } : {}) }));
    setRes(null);
  };
  const payload = () => ({
    label: f.label.trim() || f.email.trim(), email: f.email.trim(), from_name: f.from_name.trim(), username: f.username.trim() || f.email.trim(),
    ...(f.password ? { password: f.password } : {}),
    imap_host: f.imap_host.trim(), imap_port: Number(f.imap_port), imap_security: f.imap_security, smtp_host: f.smtp_host.trim(), smtp_port: Number(f.smtp_port), smtp_security: f.smtp_security,
    crm_link: f.crm_link, share_mode: f.share_mode, share_role_id: f.share_mode === "role" ? f.share_role_id || null : null, share_send: f.share_mode !== "none" && f.share_send, enabled: f.enabled,
  });
  const test = async () => {
    setTesting(true); setErr(""); setRes(null);
    try { setRes(await api<TestResult>(`/guilds/${guild.id}/mail/accounts/test`, { method: "POST", body: { ...payload(), account_id: account?.id } })); }
    catch (e: any) { setErr(e.message); } finally { setTesting(false); }
  };
  const save = async () => {
    setBusy(true); setErr("");
    try {
      if (account) await api(`/mail/accounts/${account.id}`, { method: "PATCH", body: payload() });
      else { if (!f.password) throw new Error(t("mail.acc.needPassword")); await api(`/guilds/${guild.id}/mail/accounts`, { method: "POST", body: payload() }); }
      playUi("success"); toast(account ? t("mail.acc.saved") : t("mail.acc.connected"), { kind: "success" }); onDone();
    } catch (e: any) { setErr(e.message); playUi("error"); } finally { setBusy(false); }
  };
  const ready = f.email.includes("@") && f.imap_host && f.smtp_host && (account || f.password);

  return (
    <div className="space-y-1" data-account-form>
      <button type="button" onClick={onCancel} className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg mb-2 min-h-[32px]"><ArrowLeft size={14} />{t("mail.acc.back")}</button>
      <div className="grid sm:grid-cols-2 gap-x-3">
        <Input label={t("mail.acc.email")} type="email" value={f.email} onChange={(e) => applyEmail(e.target.value)} autoComplete="off" data-field="email" />
        <Input label={t("mail.acc.name")} value={f.from_name} onChange={(e) => set("from_name", e.target.value)} placeholder={t("mail.acc.namePlaceholder")} />
        <Input label={t("mail.acc.user")} value={f.username} onChange={(e) => set("username", e.target.value)} autoComplete="off" data-field="username" />
        <Input label={account ? t("mail.acc.passwordKeep") : t("mail.acc.password")} type="password" value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" data-field="password" />
      </div>
      <div className="text-[12.5px] text-fg-muted -mt-1.5 mb-2">{preset?.hint === "app" ? t("mail.acc.appPassword", { name: preset.name }) : t("mail.acc.passwordHint")}</div>
      {preset && <div className="text-[12.5px] text-fg-muted flex items-center gap-1.5 mb-2"><CheckCircle2 size={13} className="text-ok" />{t("mail.acc.presetApplied", { name: preset.name })}</div>}
      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-0 pt-1">
        <fieldset className="min-w-0"><legend className="section-label mb-1.5">{t("mail.acc.incoming")}</legend>
          <Input label={t("mail.acc.server")} value={f.imap_host} onChange={(e) => set("imap_host", e.target.value)} placeholder="imap.example.com" data-field="imap_host" />
          <div className="grid grid-cols-[88px_1fr] gap-2"><Input label={t("mail.acc.port")} inputMode="numeric" value={f.imap_port} onChange={(e) => set("imap_port", e.target.value.replace(/\D/g, ""))} data-field="imap_port" /><SecSelect label={t("mail.acc.security")} value={f.imap_security} onChange={(v) => set("imap_security", v)} /></div>
        </fieldset>
        <fieldset className="min-w-0"><legend className="section-label mb-1.5">{t("mail.acc.outgoing")}</legend>
          <Input label={t("mail.acc.server")} value={f.smtp_host} onChange={(e) => set("smtp_host", e.target.value)} placeholder="smtp.example.com" data-field="smtp_host" />
          <div className="grid grid-cols-[88px_1fr] gap-2"><Input label={t("mail.acc.port")} inputMode="numeric" value={f.smtp_port} onChange={(e) => set("smtp_port", e.target.value.replace(/\D/g, ""))} data-field="smtp_port" /><SecSelect label={t("mail.acc.security")} value={f.smtp_security} onChange={(v) => set("smtp_security", v)} /></div>
        </fieldset>
      </div>
      <div className="rounded-xl border border-[var(--separator)] bg-bg-2/60 px-3.5 py-3 space-y-2.5 mt-1">
        <Toggle checked={f.crm_link} onChange={(v) => set("crm_link", v)} label={t("mail.acc.crmLink")} description={t("mail.acc.crmLinkDesc")} />
        <div>
          <Select label={<span className="inline-flex items-center gap-1.5"><Users size={13} />{t("mail.acc.share")}</span>} value={f.share_mode} onChange={(e: any) => set("share_mode", e.target.value)}>
            <option value="none">{t("mail.acc.shareNone")}</option><option value="all">{t("mail.acc.shareAll")}</option>{roles.length > 0 && <option value="role">{t("mail.acc.shareRole")}</option>}
          </Select>
          {f.share_mode === "role" && <Select label={t("mail.acc.shareRoleWhich")} value={f.share_role_id} onChange={(e: any) => set("share_role_id", e.target.value)}><option value="">{t("mail.acc.pickRole")}</option>{roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>}
          {f.share_mode !== "none" && <Toggle checked={f.share_send} onChange={(v) => set("share_send", v)} label={t("mail.acc.shareSend")} description={t("mail.acc.shareSendDesc")} />}
        </div>
      </div>
      <div className="flex items-start gap-2 text-[12px] text-fg-subtle pt-1"><ShieldCheck size={14} className="shrink-0 mt-px text-ok" />{t("mail.acc.securityNote")}</div>
      {res && (
        <div className="rounded-xl border border-[var(--separator)] p-3 space-y-1.5 text-[13px]" role="status" data-test-result={res.ok ? "ok" : "fail"}>
          {([["IMAP", res.imap], ["SMTP", res.smtp]] as const).map(([n, r]) => (
            <div key={n} className="flex items-start gap-2">{r.ok ? <CheckCircle2 size={15} className="text-ok shrink-0 mt-0.5" /> : <AlertTriangle size={15} className="text-danger shrink-0 mt-0.5" />}
              <span className="min-w-0"><b className="text-fg-strong">{n}</b> {r.ok ? t("mail.acc.testOk") : <span className="text-danger">{(r as any).error}</span>}{(r as any).detail && <span className="text-fg-muted"> · {(r as any).detail}</span>}</span></div>))}
        </div>)}
      {err && <div role="alert" className="text-[13px] text-danger">{err}</div>}
      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button kind="secondary" onClick={test} loading={testing} disabled={!ready}>{t("mail.acc.test")}</Button>
        <Button onClick={save} loading={busy} disabled={!ready}>{account ? t("mail.acc.save") : t("mail.acc.connect")}</Button>
      </div>
    </div>
  );
}

export function AccountsDialog({ guild, accounts, startNew, onClose, onChanged }: { guild: any; accounts: Account[]; startNew?: boolean; onClose: () => void; onChanged: () => void }) {
  const [mode, setMode] = useState<"list" | "new" | { edit: Account }>(startNew || !accounts.length ? "new" : "list");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (mode === "list" && !accounts.length) setMode("new"); }, [accounts.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  const sync = async (a: Account) => {
    setBusy(a.id);
    try { const r = await api<{ fetched: number; error?: string }>(`/mail/accounts/${a.id}/sync`, { method: "POST" }); if (r.error) toast(r.error, { kind: "error" }); else toast(t("mail.acc.synced", { count: r.fetched }), { kind: "success" }); onChanged(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(null); }
  };
  const remove = async (a: Account) => {
    if (!(await confirmDialog({ title: t("mail.acc.removeTitle", { name: a.email }), text: t("mail.acc.removeText"), confirm: t("mail.acc.remove"), danger: true }))) return;
    try { await api(`/mail/accounts/${a.id}`, { method: "DELETE" }); onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <Modal title={t("mail.acc.title")} subtitle={t("mail.acc.subtitle")} icon={<Mail size={18} />} size="lg" onClose={onClose}>
      {mode === "list" ? (
        <div className="space-y-2.5">
          {accounts.map((a) => (
            <div key={a.id} className="surface p-3.5 flex items-start gap-3 min-w-0" data-account={a.email}>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-fg-strong truncate">{a.label || a.email}</div>
                <div className="text-[12.5px] text-fg-muted truncate">{a.email}{!a.mine && a.owner_name ? ` · ${t("mail.acc.sharedBy", { name: a.owner_name })}` : ""}</div>
                <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[12px]">
                  {a.last_status === "error" ? <Badge tone="danger">{t("mail.acc.statusError")}</Badge> : a.last_sync_at ? <Badge tone="ok">{t("mail.acc.statusOk")}</Badge> : <Badge>{t("mail.acc.statusNew")}</Badge>}
                  {a.last_sync_at && <span className="text-fg-subtle">{t("mail.acc.lastSync", { when: fmtRelative(a.last_sync_at) })}</span>}
                  {a.share_mode !== "none" && <Badge tone="info">{a.share_mode === "all" ? t("mail.acc.shareAllBadge") : t("mail.acc.shareRoleBadge")}</Badge>}
                  {!a.enabled && <Badge tone="warn">{t("mail.acc.paused")}</Badge>}
                </div>
                {a.last_status === "error" && a.last_error && <div className="text-[12.5px] text-danger mt-2 flex gap-1.5"><AlertTriangle size={14} className="shrink-0 mt-0.5" />{a.last_error}</div>}
              </div>
              {a.mine && <div className="flex items-center gap-0.5 shrink-0">
                <IconButton label={t("mail.acc.syncNow")} onClick={() => sync(a)} disabled={busy === a.id}>{busy === a.id ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}</IconButton>
                <IconButton label={t("mail.acc.edit")} onClick={() => setMode({ edit: a })}><Pencil size={16} /></IconButton>
                <IconButton label={t("mail.acc.remove")} tone="danger" onClick={() => remove(a)}><Trash2 size={16} /></IconButton>
              </div>}
            </div>))}
          <Button kind="secondary" icon={<Plus size={15} />} onClick={() => setMode("new")} data-add-account>{t("mail.acc.add")}</Button>
        </div>
      ) : (
        <AccountForm guild={guild} account={mode === "new" ? null : mode.edit} onCancel={() => (accounts.length ? setMode("list") : onClose())} onDone={() => { onChanged(); setMode("list"); }} />
      )}
    </Modal>
  );
}
