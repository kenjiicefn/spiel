// Detail-Schublade eines Anbieters: Einrichtungsschritte, Zugangsdaten, Verbinden/Trennen, Webhooks mit Ereignisprotokoll.
import { t, getLocale } from "../../i18n";
import { useEffect, useState, type ReactNode } from "react";
import {
  Check, Copy, ExternalLink, Eye, EyeOff, FlaskConical, KeyRound, Link2, Plus, RefreshCw, RotateCw, ShieldAlert, Trash2, Unplug, ChevronRight,
  CircleCheck, CircleX, CircleSlash, CircleAlert, Info, ShieldCheck, User, Building2, Webhook, MessageSquareText,
} from "lucide-react";
import { renderMarkdown } from "../../markdown";
import { api, BASE } from "../../api";
import { useStore } from "../../store";
import { Sheet, Button, Input, Select, Switch, Badge, Spinner, toast, confirmDialog, IconButton } from "../../components/ui";
import { motion, AnimatePresence, Collapse, spring } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { ProviderTile, statusOf, copy, relTime, cx, authKindOf, AUTH_KINDS, type Provider, type Catalog, type Hook } from "./shared";
import NowPlaying from "./NowPlaying";
import { HealthPanel } from "./Health";

type Props = { guild: any; p: Provider; data: Catalog; reload: () => void; onClose: () => void };

export default function ProviderSheet({ guild, p, data, reload, onClose }: Props) {
  const me = useStore((s) => s.me);
  const st = statusOf(p, data, me?.id);
  return (
    <Sheet width={600} onClose={onClose} title={<span className="flex items-center gap-2.5"><ProviderTile p={p} size={26} />{p.name}</span>}>
      <div className="flex items-start gap-4 mb-5">
        <ProviderTile p={p} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[20px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{p.name}</h2>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          <div className="text-[12.5px] text-fg-muted mt-0.5">{p.category}{p.scope === "user" ? " · jede Person verbindet ihr eigenes Konto" : ""}</div>
          <p className="text-[13.5px] text-fg-muted mt-2">{p.description}</p>
        </div>
      </div>

      <Facts p={p} />

      <ul className="grid gap-1.5 mb-5">
        {p.capabilities.map((c) => <li key={c} className="flex gap-2 text-[13px] text-fg"><Check size={15} className="text-ok shrink-0 mt-[2px]" />{c}</li>)}
      </ul>

      {!p.verified && (
        <div className="flex gap-2.5 items-start rounded-xl px-3 py-2.5 mb-5 text-[12.5px]" style={{ background: "color-mix(in oklab, var(--warn) 12%, transparent)" }}>
          <ShieldAlert size={16} className="text-warn shrink-0 mt-px" />
          <span className="text-fg">Die hinterlegten Endpunkte bzw. Berechtigungen dieses Anbieters ändern sich häufig (Versionen, Domains). Bitte beim Einrichten mit der Entwickler-Doku abgleichen.</span>
        </div>
      )}

      <Section title={t("connectorsProviderSheet.einrichtung")} action={<a href={p.docsUrl} target="_blank" rel="noreferrer" className="text-[12.5px] text-brand font-medium inline-flex items-center gap-1 hover:underline">{t("connectorsProviderSheet.entwicklerkonsole")} <ExternalLink size={12} /></a>}>
        <ol className="grid gap-2.5">
          {p.setup.map((s, i) => (
            <li key={i} className="flex gap-3 text-[13.5px] text-fg">
              <span className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[12px] font-semibold tabular-nums" style={{ background: `color-mix(in oklab, ${p.color} 18%, transparent)`, color: `color-mix(in oklab, ${p.color} 70%, var(--fg-strong))` }}>{i + 1}</span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
      </Section>

      {p.webhook && (p.webhook.events.length > 0 || p.webhook.preview) && <EventsPreview p={p} />}

      {(p.authType === "oauth2" || p.authType === "custom_oauth2") && <OAuthPanel {...{ guild, p, data, reload }} />}
      {p.authType === "apikey" && <ApiKeyPanel {...{ guild, p, data, reload }} />}
      {(p.authType === "oauth2" || p.authType === "custom_oauth2" || p.authType === "apikey") && <HealthPanel {...{ guild, p, data, reload }} />}
      {p.authType === "mcp" && <McpPanel {...{ guild, data, reload }} />}
      {p.authType === "anthropic" && <AnthropicPanel {...{ guild, data, reload }} />}
      {p.webhook && <HooksPanel {...{ guild, p, data, reload }} />}
      {(p.id === "webhook" || p.authType === "webhook") && data.canManage && <OutgoingPanel {...{ guild, data, reload }} />}
    </Sheet>
  );
}

// ------------------------------------------------------------------ Steckbrief & Ereignisse
function Facts({ p }: { p: Provider }) {
  const k = AUTH_KINDS[authKindOf(p)];
  const auth = p.authType === "oauth2" ? `OAuth 2.0${p.pkce ? " mit PKCE" : ""}` : p.authType === "custom_oauth2" ? "OAuth 2.0 (eigene Endpunkte)" : p.authType === "mcp" ? "MCP-Server-URL" : p.authType === "webhook" ? "Eingehender Webhook" : t("connectorsProviderSheet.api_schluessel");
  const items: { icon: ReactNode; label: string; value: string }[] = [
    { icon: <k.icon size={14} />, label: t("callQuality.verbindung"), value: auth },
    { icon: p.scope === "user" ? <User size={14} /> : <Building2 size={14} />, label: t("connectorsProviderSheet.gilt_fuer"), value: p.scope === "user" ? "jede Person einzeln" : "den ganzen Server" },
  ];
  if (p.webhook) items.push({ icon: <ShieldCheck size={14} />, label: "Webhook-Prüfung", value: p.webhook.verifyLabel ?? t("connectorsProviderSheet.signatur") });
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2 mb-5">
      {items.map((i) => (
        <div key={i.label} className="rounded-xl bg-bg-3 px-3 py-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[11.5px] text-fg-muted">{i.icon}{i.label}</div>
          <div className="text-[12.5px] text-fg-strong font-medium mt-0.5 leading-snug">{i.value}</div>
        </div>
      ))}
    </div>
  );
}

function EventsPreview({ p }: { p: Provider }) {
  const w = p.webhook!;
  return (
    <Section title={t("connectorsProviderSheet.ereignisse_im_chat")} hint={w.events.length ? t("connectorsProviderSheet.diese_ereignisse_kann_nexus_in") : t("connectorsProviderSheet.nexus_postet_jedes_eingehende_ereignis")}>
      {w.events.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {w.events.map((e) => (
            <span key={e.type} title={e.type} className="inline-flex items-center gap-1 h-6 px-2 rounded-lg bg-bg-3 text-[12px] text-fg">
              <Webhook size={11} className="text-fg-subtle" />{e.label}{e.markPaid && <span className="text-ok font-medium"> {t("connectorsProviderSheet.rechnung_bezahlt_2")}</span>}
            </span>
          ))}
        </div>
      )}
      {w.preview && (
        <div className="rounded-[14px] border border-[var(--separator)] p-3 flex gap-3" data-testid="event-preview">
          <ProviderTile p={p} size={32} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[12.5px]">
              <span className="font-semibold text-fg-strong">{p.name}</span>
              <span className="text-[10.5px] font-semibold px-1 rounded bg-brand text-brand-fg leading-4">APP</span>
              <span className="text-fg-muted inline-flex items-center gap-1"><MessageSquareText size={11} />{t("connectorsProviderSheet.beispiel")}</span>
            </div>
            <div className="md text-[13.5px] text-fg mt-1 leading-relaxed break-words" dangerouslySetInnerHTML={{ __html: renderMarkdown(w.preview) }} />
          </div>
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------ Bausteine
function Section({ title, action, children, hint }: { title: string; action?: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="section-label">{title}</h3>
        {action}
      </div>
      {hint && <p className="text-[12.5px] text-fg-muted -mt-1 mb-2.5">{hint}</p>}
      {children}
    </section>
  );
}

function CopyRow({ label, value, secret, testId }: { label: string; value: string; secret?: boolean; testId?: string }) {
  const [show, setShow] = useState(!secret);
  return (
    <div className="mb-3">
      <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{label}</div>
      <div className="flex items-center gap-1 rounded-[10px] bg-bg-3 border border-[var(--separator)] pl-3 pr-1 h-9">
        <code className="flex-1 min-w-0 truncate text-[12.5px] text-fg-strong font-mono" data-testid={testId}>{show ? value : "•".repeat(Math.min(32, value.length))}</code>
        {secret && <IconButton size="sm" label={show ? t("chatMessageItem.verbergen") : t("chatComposer.anzeigen")} onClick={() => setShow(!show)}>{show ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>}
        <IconButton size="sm" label={`${label} kopieren`} onClick={() => copy(value, `${label} kopiert`)}><Copy size={14} /></IconButton>
      </div>
    </div>
  );
}

function NoPermission() {
  return <div className="flex gap-2 items-center text-[13px] text-fg-muted glass-subtle rounded-xl px-3 py-2.5"><Info size={15} className="shrink-0" />{t("connectorsProviderSheet.einrichten_koennen_nur_personen_mit")}</div>;
}

const errMsg = (e: any) => e?.message ?? String(e);

// ------------------------------------------------------------------ OAuth2
function OAuthPanel({ guild, p, data, reload }: { guild: any; p: Provider; data: Catalog; reload: () => void }) {
  const me = useStore((s) => s.me);
  const app = data.apps.find((a) => a.provider === p.id);
  const personal = p.scope === "user";
  const conn = data.connections.find((c) => c.provider === p.id && (personal ? c.userId === me?.id : !c.personal));
  const custom = p.authType === "custom_oauth2";
  const [f, setF] = useState(() => ({
    clientId: app?.clientId ?? "", clientSecret: "", params: { ...Object.fromEntries((p.urlParams ?? []).map((u) => [u.key, u.default ?? ""])), ...(app?.params ?? {}) } as Record<string, string>,
    authorizeUrl: app?.custom?.authorizeUrl ?? "", tokenUrl: app?.custom?.tokenUrl ?? "", scopes: app?.custom?.scopes ?? "", userInfoUrl: app?.custom?.userInfoUrl ?? "",
  }));
  const [editing, setEditing] = useState(!app);
  const [busy, setBusy] = useState<string | null>(null);

  const save = async () => {
    setBusy("save");
    try {
      await api(`/guilds/${guild.id}/integrations/${p.id}/app`, { method: "PUT", body: {
        clientId: f.clientId, clientSecret: f.clientSecret || undefined, params: f.params,
        custom: custom ? { authorizeUrl: f.authorizeUrl, tokenUrl: f.tokenUrl, scopes: f.scopes, userInfoUrl: f.userInfoUrl } : undefined,
      } });
      toast(t("connectorsProviderSheet.zugangsdaten_gespeichert"), { kind: "success" });
      setEditing(false); setF({ ...f, clientSecret: "" }); reload();
    } catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setBusy(null); }
  };
  const connect = () => {
    playUi("open");
    const w = window.open(`${BASE}/api/guilds/${guild.id}/integrations/${p.id}/authorize`, "nexus-oauth", "width=560,height=760");
    if (!w) toast(t("connectorsProviderSheet.bitte_erlaube_pop_ups_fuer"), { kind: "warn" });
  };
  const refresh = async () => {
    setBusy("refresh");
    try { await api(`/guilds/${guild.id}/integrations/${p.id}/refresh`, { body: {} }); toast(t("connectorsProviderSheet.token_erneuert"), { kind: "success" }); reload(); }
    catch (e) { toast(errMsg(e), { kind: "error" }); reload(); } finally { setBusy(null); }
  };
  const disconnect = async () => {
    if (!(await confirmDialog({ title: `${p.name} trennen?`, text: "Die gespeicherten Token werden gelöscht. Den Zugriff beim Anbieter kannst du zusätzlich in dessen Kontoeinstellungen widerrufen.", confirm: t("chatCodeRepoTab.trennen"), danger: true }))) return;
    await api(`/guilds/${guild.id}/integrations/${p.id}/connection`, { method: "DELETE" });
    playUi("toggleOff"); toast(`${p.name} getrennt`); reload();
  };
  const removeApp = async () => {
    if (!(await confirmDialog({ title: "Zugangsdaten entfernen?", text: "Client-ID und Secret werden gelöscht. Bestehende Verbindungen können danach nicht mehr erneuert werden.", confirm: t("callRoster.entfernen"), danger: true }))) return;
    await api(`/guilds/${guild.id}/integrations/${p.id}/app`, { method: "DELETE" });
    setEditing(true); reload();
  };

  return (
    <>
      <Section title={personal ? t("connectorsProviderSheet.app_des_servers") : t("connectorsProviderSheet.app_zugangsdaten")} hint={personal ? "Ein Admin hinterlegt einmal die App; danach kann jede Person ihr eigenes Konto verbinden." : undefined}>
        <CopyRow label="Weiterleitungs-URL (Redirect-URI)" value={data.redirectUri} testId="redirect-uri" />
        {!data.canManage ? (app ? <div className="text-[13px] text-fg-muted flex items-center gap-2"><CircleCheck size={15} className="text-ok" /> {t("connectorsProviderSheet.die_app_ist_eingerichtet")}</div> : <NoPermission />) : editing ? (
          <div className="surface p-4">
            {custom && <>
              <Input label="Autorisierungs-URL" placeholder="https://anbieter.de/oauth/authorize" value={f.authorizeUrl} onChange={(e) => setF({ ...f, authorizeUrl: e.target.value })} />
              <Input label="Token-URL" placeholder="https://anbieter.de/oauth/token" value={f.tokenUrl} onChange={(e) => setF({ ...f, tokenUrl: e.target.value })} />
              <Input label="Scopes" hint={t("connectorsProviderSheet.mit_leerzeichen_getrennt")} placeholder="read write" value={f.scopes} onChange={(e) => setF({ ...f, scopes: e.target.value })} />
              <Input label="Nutzerinfo-URL" hint="optional" placeholder="https://anbieter.de/userinfo" value={f.userInfoUrl} onChange={(e) => setF({ ...f, userInfoUrl: e.target.value })} />
            </>}
            {(p.urlParams ?? []).map((u) => (
              <Input key={u.key} label={u.label} hint={u.hint} placeholder={u.placeholder} value={f.params[u.key] ?? ""} onChange={(e) => setF({ ...f, params: { ...f.params, [u.key]: e.target.value } })} />
            ))}
            <Input label="Client-ID" value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })} autoComplete="off" />
            <Input label="Client-Secret" type="password" autoComplete="new-password" placeholder={app?.hasSecret ? t("connectorsProviderSheet.gespeichert_leer_lassen_um_es") : ""}
              value={f.clientSecret} onChange={(e) => setF({ ...f, clientSecret: e.target.value })} hint={t("connectorsProviderSheet.wird_verschluesselt_gespeichert")} />
            <div className="flex justify-end gap-2 mt-1">
              {app && <Button kind="ghost" onClick={() => setEditing(false)}>{t("chatChatDialogs.abbrechen")}</Button>}
              <Button onClick={save} loading={busy === "save"} disabled={!f.clientId || (!app?.hasSecret && !f.clientSecret) || (custom && (!f.authorizeUrl || !f.tokenUrl))}>{t("chatMessageItem.speichern")}</Button>
            </div>
          </div>
        ) : (
          <div className="surface p-3.5 flex items-center gap-3">
            <KeyRound size={16} className="text-fg-muted" />
            <div className="min-w-0 flex-1 text-[13px]">
              <div className="text-fg-strong truncate">Client-ID <code className="font-mono text-[12.5px]">{app?.clientId}</code></div>
              <div className="text-fg-muted text-[12px]">Secret {app?.hasSecret ? "hinterlegt" : "fehlt"}{Object.entries(app?.params ?? {}).map(([k, v]) => ` · ${k}: ${v}`).join("")}{app?.updated_at ? ` · geändert ${relTime(app.updated_at)}` : ""}</div>
            </div>
            <Button size="sm" kind="secondary" onClick={() => setEditing(true)}>{t("userSettings.aendern_2")}</Button>
            <IconButton size="sm" tone="danger" label={t("connectorsProviderSheet.zugangsdaten_entfernen")} onClick={removeApp}><Trash2 size={14} /></IconButton>
          </div>
        )}
        {p.scopes && p.scopes.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">{p.scopes.map((s) => <span key={s} className="text-[11.5px] font-mono px-1.5 py-0.5 rounded-md bg-bg-3 text-fg-muted">{s.replace("https://www.googleapis.com/auth/", "")}</span>)}{p.pkce && <Badge tone="info">PKCE</Badge>}</div>
        )}
      </Section>

      <Section title={personal ? t("connectorsProviderSheet.mein_konto") : t("callQuality.verbindung")}>
        {conn ? (
          <div className="surface p-4">
            <div className="flex items-center gap-3">
              {conn.account?.avatar ? <img src={conn.account.avatar} alt="" className="w-10 h-10 rounded-full object-cover" /> : <ProviderTile p={p} size={40} />}
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-fg-strong truncate">{conn.account?.name ?? p.name}</div>
                <div className="text-[12px] text-fg-muted">Verbunden {relTime(conn.created_at)}{conn.expires_at ? ` · Token gültig bis ${new Date(conn.expires_at).toLocaleString(getLocale(), { dateStyle: "short", timeStyle: "short" })}` : ""}{conn.hasRefresh ? " · erneuert sich automatisch" : ""}</div>
              </div>
              <Badge tone={conn.status === "active" ? "ok" : "danger"}>{conn.status === "active" ? t("userSettings.aktiv") : t("designsounds.fehler")}</Badge>
            </div>
            {conn.last_error && <div className="mt-3 text-[12.5px] text-danger flex gap-2"><CircleAlert size={14} className="shrink-0 mt-px" />{conn.last_error}</div>}
            {personal && p.id === "spotify" && (
              <div className="mt-4 pt-3 border-t border-[var(--separator)]">
                <NowPlaying />
                <div className="flex items-center justify-between mt-3 text-[13px]">
                  <span className="text-fg">{t("connectorsProviderSheet.im_profil_fuer_mitglieder_anzeigen")}</span>
                  <Switch checked={conn.settings?.showOnProfile !== false} onChange={async (v) => { await api(`/guilds/${guild.id}/integrations/${p.id}/connection`, { method: "PATCH", body: { showOnProfile: v } }); reload(); }} label={t("connectorsProviderSheet.im_profil_anzeigen")} />
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2 mt-4">
              <Button size="sm" kind="secondary" icon={<RefreshCw size={13} />} onClick={connect} disabled={!app}>{t("connectorsProviderSheet.neu_verbinden")}</Button>
              {conn.hasRefresh && <Button size="sm" kind="secondary" icon={<RotateCw size={13} />} loading={busy === "refresh"} onClick={refresh}>{t("connectorsProviderSheet.token_erneuern")}</Button>}
              <div className="flex-1" />
              {(personal || data.canManage) && <Button size="sm" kind="ghost" className="text-danger" icon={<Unplug size={13} />} onClick={disconnect}>{t("chatCodeRepoTab.trennen")}</Button>}
            </div>
          </div>
        ) : (
          <div className="surface p-4 flex items-center gap-3">
            <div className="min-w-0 flex-1 text-[13px] text-fg-muted">{app ? (personal ? t("connectorsProviderSheet.verbinde_dein_eigenes_konto_es") : t("connectorsProviderSheet.alles_bereit_es_oeffnet_sich")) : t("connectorsProviderSheet.hinterlege_zuerst_client_id_und")}</div>
            {(personal || data.canManage) && <Button icon={<Link2 size={15} />} onClick={connect} disabled={!app}>{personal ? `Mein ${p.name} verbinden` : t("guildSettings.verbinden")}</Button>}
          </div>
        )}
      </Section>
    </>
  );
}

// ------------------------------------------------------------------ API-Schlüssel
function ApiKeyPanel({ guild, p, data, reload }: { guild: any; p: Provider; data: Catalog; reload: () => void }) {
  const conn = data.connections.find((c) => c.provider === p.id && !c.personal);
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries((p.fields ?? []).map((f) => [f.key, f.secret ? "" : conn?.account?.fields?.[f.key] ?? f.default ?? ""])));
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!conn);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/integrations/${p.id}/apikey`, { body: { fields: vals } });
      if (!r.test.tested) toast(t("connectorsProviderSheet.gespeichert_dieser_dienst_wird_nicht"), { kind: "success" });
      else if (r.test.ok) { playUi("success"); toast(`Verbunden${r.test.account?.name ? ` als ${r.test.account.name}` : ""}`, { kind: "success" }); }
      else toast(t("connectorsProviderSheet.gespeichert_aber_pruefung_fehlgeschlagen_error", { error: r.test.error }), { kind: "warn", duration: 7000 });
      setEditing(false); reload();
    } catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setBusy(false); }
  };
  const disconnect = async () => {
    if (!(await confirmDialog({ title: `${p.name} entfernen?`, text: t("connectorsProviderSheet.der_gespeicherte_schluessel_wird_geloescht"), confirm: t("callRoster.entfernen"), danger: true }))) return;
    await api(`/guilds/${guild.id}/integrations/${p.id}/connection`, { method: "DELETE" });
    setEditing(true); reload();
  };
  if (!data.canManage) return <Section title={t("connectorsProviderSheet.zugang")}>{conn ? <div className="text-[13px] text-fg-muted">{t("connectorsProviderSheet.ein_schluessel_ist_hinterlegt")}</div> : <NoPermission />}</Section>;
  return (
    <Section title={t("connectorsProviderSheet.zugang")}>
      {conn && !editing ? (
        <div className="surface p-4">
          <div className="flex items-center gap-3">
            <KeyRound size={18} className="text-fg-muted" />
            <div className="min-w-0 flex-1 text-[13px]">
              <div className="text-fg-strong">{conn.account?.name ?? t("connectorsProviderSheet.schluessel_hinterlegt")}</div>
              <div className="text-fg-muted text-[12px]">{Object.entries(conn.account?.hints ?? {}).map(([k, v]) => `${p.fields?.find((f) => f.key === k)?.label ?? k}: ${v}`).join(" · ")} · gespeichert {relTime(conn.updated_at)}</div>
            </div>
            {conn.account?.tested ? (conn.account?.testedOk ? <Badge tone="ok">{t("connectorsProviderSheet.geprueft")}</Badge> : <Badge tone="warn">{t("connectorsProviderSheet.pruefung_fehlgeschlagen")}</Badge>) : <Badge tone="info">{t("connectorsProviderSheet.nicht_geprueft")}</Badge>}
          </div>
          {conn.last_error && <div className="mt-3 text-[12.5px] text-warn flex gap-2"><CircleAlert size={14} className="shrink-0 mt-px" />{conn.last_error}</div>}
          <div className="flex gap-2 mt-4">
            <Button size="sm" kind="secondary" onClick={() => setEditing(true)}>{t("userSettings.aendern_2")}</Button>
            {p.hasTest && <Button size="sm" kind="secondary" icon={<FlaskConical size={13} />} loading={busy} onClick={save}>{t("connectorsProviderSheet.erneut_pruefen")}</Button>}
            <div className="flex-1" />
            <Button size="sm" kind="ghost" className="text-danger" icon={<Trash2 size={13} />} onClick={disconnect}>{t("callRoster.entfernen")}</Button>
          </div>
        </div>
      ) : (
        <div className="surface p-4">
          {(p.fields ?? []).map((f) => (
            <Input key={f.key} label={f.label} hint={f.hint ?? (f.secret ? t("connectorsProviderSheet.wird_verschluesselt_gespeichert") : undefined)} type={f.secret ? "password" : "text"} autoComplete={f.secret ? "new-password" : "off"}
              placeholder={f.secret && conn?.account?.hints?.[f.key] ? t("connectorsProviderSheet.v_leer_lassen_um_ihn", { v: conn.account.hints[f.key] }) : f.placeholder}
              value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
          ))}
          <div className="flex justify-end gap-2">
            {conn && <Button kind="ghost" onClick={() => setEditing(false)}>{t("chatChatDialogs.abbrechen")}</Button>}
            <Button onClick={save} loading={busy} disabled={(p.fields ?? []).some((f) => !f.optional && !vals[f.key] && !(f.secret && conn?.account?.hints?.[f.key]) && !f.default)}>{p.hasTest ? t("connectorsProviderSheet.speichern_pruefen") : t("chatMessageItem.speichern")}</Button>
          </div>
        </div>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------ MCP (bestehende Endpunkte)
function McpPanel({ guild, data, reload }: { guild: any; data: Catalog; reload: () => void }) {
  const [f, setF] = useState({ name: "", url: "", auth: "", requireApproval: true });
  const [busy, setBusy] = useState(false);
  const list = data.legacy.filter((l) => l.kind === "mcp");
  if (!data.canManage) return <Section title={t("guildSettings.mcp_server")}><NoPermission /></Section>;
  const add = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/connectors`, { body: { kind: "mcp", name: f.name, url: f.url, requireApproval: f.requireApproval, headers: f.auth ? { Authorization: f.auth } : undefined } });
      playUi("success"); toast(`Verbunden: ${r.tools?.length ?? 0} Werkzeuge`, { kind: "success" });
      setF({ name: "", url: "", auth: "", requireApproval: true }); reload();
    } catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Section title={t("guildSettings.mcp_server")} hint={t("connectorsProviderSheet.werkzeuge_verbundener_server_stehen_claude")}>
      <div className="grid gap-2 mb-3">
        {list.map((l) => <LegacyRow key={l.id} guild={guild} l={l} reload={reload} sub={<>{l.config.url}{l.config.requireApproval ? t("connectorsProviderSheet.mit_freigabe") : ""}</>} />)}
      </div>
      <div className="surface p-4">
        <div className="grid grid-cols-2 gap-x-3">
          <Input label="Name" placeholder={t("connectorsProviderSheet.z_b_notion")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input label="URL" placeholder="https://…/mcp" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
        </div>
        <Input label={t("guildSettings.authorization_header")} hint="optional" type="password" autoComplete="new-password" placeholder="Bearer …" value={f.auth} onChange={(e) => setF({ ...f, auth: e.target.value })} />
        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-[13px] text-fg"><Switch checked={f.requireApproval} onChange={(v) => setF({ ...f, requireApproval: v })} label={t("guildSettings.freigabe_noetig")} />{t("connectorsProviderSheet.jede_aktion_braucht_eine_freigabe")}</label>
          <Button onClick={add} loading={busy} disabled={!f.name || !f.url}>{t("guildSettings.verbinden")}</Button>
        </div>
      </div>
    </Section>
  );
}

function LegacyRow({ guild, l, reload, sub }: { guild: any; l: any; reload: () => void; sub: ReactNode }) {
  const del = async () => {
    if (!(await confirmDialog({ title: `„${l.name}“ entfernen?`, confirm: t("callRoster.entfernen"), danger: true }))) return;
    await api(`/guilds/${guild.id}/connectors/${l.id}`, { method: "DELETE" }); reload();
  };
  return (
    <div className="surface px-3.5 py-2.5 flex items-center gap-3">
      <CircleCheck size={16} className="text-ok shrink-0" />
      <div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium text-fg-strong truncate">{l.name}</div><div className="text-[12px] text-fg-muted truncate">{sub}</div></div>
      <IconButton size="sm" tone="danger" label={t("callRoster.entfernen")} onClick={del}><Trash2 size={14} /></IconButton>
    </div>
  );
}

function AnthropicPanel({ guild, data, reload }: { guild: any; data: Catalog; reload: () => void }) {
  const cur = data.legacy.find((l) => l.kind === "anthropic");
  const [key, setKey] = useState("");
  const [model, setModel] = useState(cur?.config?.model ?? "");
  const [busy, setBusy] = useState(false);
  if (!data.canManage) return <Section title={t("connectorsProviderSheet.api_schluessel")}><NoPermission /></Section>;
  const save = async () => {
    setBusy(true);
    try { await api(`/guilds/${guild.id}/connectors`, { body: { kind: "anthropic", apiKey: key, model: model || undefined } }); toast(t("chatChatPanel.gespeichert"), { kind: "success" }); setKey(""); reload(); }
    catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Section title={t("connectorsProviderSheet.api_schluessel")}>
      {cur && <div className="mb-3"><LegacyRow guild={guild} l={cur} reload={reload} sub={`Modell ${cur.config.model}`} /></div>}
      <div className="surface p-4">
        <Input label={cur ? t("connectorsProviderSheet.neuer_api_schluessel") : t("connectorsProviderSheet.api_schluessel")} type="password" autoComplete="new-password" placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} hint={t("connectorsProviderSheet.wird_verschluesselt_gespeichert")} />
        <Input label={t("guildSettings.modell")} hint="optional" placeholder={t("connectorsProviderSheet.standard_des_servers")} value={model} onChange={(e) => setModel(e.target.value)} />
        <div className="flex justify-end"><Button onClick={save} loading={busy} disabled={key.length < 10}>{t("chatMessageItem.speichern")}</Button></div>
      </div>
    </Section>
  );
}

const EVENT_PRESETS = ["message.create", "*"];
function OutgoingPanel({ guild, data, reload }: { guild: any; data: Catalog; reload: () => void }) {
  const list = data.legacy.filter((l) => l.kind === "webhook_out");
  const [f, setF] = useState({ name: "", url: "", events: "message.create", secret: "" });
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    try {
      await api(`/guilds/${guild.id}/connectors`, { body: { kind: "webhook_out", name: f.name, url: f.url, events: f.events.split(",").map((s) => s.trim()).filter(Boolean), secret: f.secret || undefined } });
      toast(t("connectorsProviderSheet.ausgehender_webhook_gespeichert"), { kind: "success" }); setF({ name: "", url: "", events: "message.create", secret: "" }); reload();
    } catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Section title={t("connectorsProviderSheet.ausgehend")} hint={t("connectorsProviderSheet.nexus_schickt_ereignisse_z_b")}>
      <div className="grid gap-2 mb-3">{list.map((l) => <LegacyRow key={l.id} guild={guild} l={l} reload={reload} sub={<>{l.config.url} · {l.config.events?.join(", ")}</>} />)}</div>
      <div className="surface p-4">
        <div className="grid grid-cols-2 gap-x-3">
          <Input label="Name" placeholder={t("connectorsProviderSheet.z_b_zapier")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input label={t("connectorsProviderSheet.ziel_url")} placeholder="https://hooks.zapier.com/…" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
          <Input label={t("connectorsProviderSheet.ereignisse")} hint={EVENT_PRESETS.join(" oder ")} value={f.events} onChange={(e) => setF({ ...f, events: e.target.value })} />
          <Input label="Secret" hint="optional, Header X-Nexus-Secret" type="password" autoComplete="new-password" value={f.secret} onChange={(e) => setF({ ...f, secret: e.target.value })} />
        </div>
        <div className="flex justify-end"><Button onClick={add} loading={busy} disabled={!f.name || !f.url}>{t("guildSettings.hinzufuegen")}</Button></div>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ Eingehende Webhooks
function textChannels(guild: any) {
  return (guild.channels ?? []).filter((c: any) => c.type === "text" || c.type === "announcement");
}

function HooksPanel({ guild, p, data, reload }: { guild: any; p: Provider; data: Catalog; reload: () => void }) {
  const hooks = data.hooks.filter((h) => h.provider === p.id);
  const chans = textChannels(guild);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: p.id === "webhook" ? "" : p.name, channelId: chans[0]?.id ?? "", secret: "" });
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ id: string; secret?: string } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(hooks.length === 1 ? hooks[0].id : null);
  const needSecret = p.webhook!.secretFrom === "provider";

  if (!data.canManage) return <Section title={t("connectorsProviderSheet.eingehende_webhooks")}>{hooks.length ? <div className="text-[13px] text-fg-muted">{t("connectorsProviderSheet.length_webhook_s_eingerichtet", { length: hooks.length })}</div> : <NoPermission />}</Section>;
  const create = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/integrations/hooks`, { body: { provider: p.id, name: f.name, channelId: f.channelId || null, secret: needSecret ? f.secret || undefined : undefined } });
      playUi("success"); toast(t("connectorsProviderSheet.webhook_angelegt"), { kind: "success" });
      setCreated({ id: r.id, secret: r.secret }); setExpanded(r.id); setAdding(false); setF({ ...f, secret: "" }); reload();
    } catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Section title={t("connectorsProviderSheet.eingehende_webhooks")} action={!adding && <Button size="sm" kind="secondary" icon={<Plus size={13} />} onClick={() => setAdding(true)}>{t("connectorsProviderSheet.webhook_anlegen")}</Button>}
      hint={p.webhook!.signature === "generic" ? "Jede Anfrage wird per HMAC-SHA256 (Header X-Nexus-Signature) geprüft."
        : p.webhook!.signature === "path" ? `${p.name} signiert keine Webhooks – die URL enthält deshalb einen geheimen Schlüssel. Behandle sie wie ein Passwort; Anfragen ohne gültigen Schlüssel werden abgelehnt und protokolliert.`
          : `Jede Anfrage wird geprüft – ${p.webhook!.verifyLabel ?? `${p.name}-Signatur`}. Ungültige Anfragen werden abgelehnt und protokolliert.`}>
      <Collapse open={adding}>
        <div className="surface p-4 mb-3">
          <div className="grid grid-cols-2 gap-x-3">
            <Input label="Name" placeholder={p.id === "webhook" ? "z. B. Website-Formular" : p.name} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
            <Select label={t("connectorsProviderSheet.kanal")} value={f.channelId} onChange={(e: any) => setF({ ...f, channelId: e.target.value })}>
              <option value="">{t("connectorsProviderSheet.nicht_posten")}</option>
              {chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </Select>
          </div>
          {needSecret && <Input label="Signatur-Secret" hint={p.webhook!.secretHint ?? "vom Anbieter"} type="password" autoComplete="new-password" value={f.secret} onChange={(e) => setF({ ...f, secret: e.target.value })} placeholder={t("connectorsProviderSheet.kannst_du_auch_spaeter_eintragen")} />}
          <div className="flex justify-end gap-2">
            <Button kind="ghost" onClick={() => setAdding(false)}>{t("chatChatDialogs.abbrechen")}</Button>
            <Button onClick={create} loading={busy} disabled={!f.name.trim()}>{t("connectorsProviderSheet.anlegen")}</Button>
          </div>
        </div>
      </Collapse>
      {!hooks.length && !adding && (
        <button onClick={() => setAdding(true)} className="w-full rounded-[14px] border border-dashed border-[var(--separator)] py-6 text-center text-[13px] text-fg-muted hover:bg-bg-hover transition-colors">
          {t("connectorsProviderSheet.noch_kein_webhook")} <span className="text-brand font-medium">{t("connectorsProviderSheet.jetzt_anlegen")}</span>
        </button>
      )}
      <div className="grid gap-2">
        {hooks.map((h) => <HookItem key={h.id} guild={guild} p={p} h={h} open={expanded === h.id} onToggle={() => setExpanded(expanded === h.id ? null : h.id)} fresh={created?.id === h.id ? created.secret : undefined} reload={reload} />)}
      </div>
    </Section>
  );
}

function HookItem({ guild, p, h, open, onToggle, fresh, reload }: { guild: any; p: Provider; h: Hook; open: boolean; onToggle: () => void; fresh?: string; reload: () => void }) {
  const chans = textChannels(guild);
  const chan = chans.find((c: any) => c.id === h.channel_id);
  const [secret, setSecret] = useState<string | null>(fresh ?? null);
  const [newSecret, setNewSecret] = useState("");
  const [testing, setTesting] = useState(false);
  const generic = p.webhook!.signature === "generic";
  const pathHook = p.webhook!.signature === "path";
  const patch = async (body: any) => { try { await api(`/integrations/hooks/${h.id}`, { method: "PATCH", body }); reload(); } catch (e) { toast(errMsg(e), { kind: "error" }); } };
  const reveal = async () => { const r = await api(`/integrations/hooks/${h.id}/secret`); setSecret(r.secret); };
  const rotate = async () => {
    if (!(await confirmDialog({ title: pathHook ? "Neuen URL-Schlüssel erzeugen?" : "Neues Secret erzeugen?", text: pathHook ? "Die bisherige URL ist danach sofort ungültig. Trage die neue URL beim Anbieter ein." : "Das alte Secret ist danach sofort ungültig. Trage das neue im sendenden System ein.", confirm: t("connectorsProviderSheet.neu_erzeugen"), danger: true }))) return;
    const r = await api(`/integrations/hooks/${h.id}/rotate`, { body: {} }); setSecret(r.secret); toast(pathHook ? "Neuer Schlüssel erzeugt – trage die neue URL beim Anbieter ein" : t("connectorsProviderSheet.neues_secret_erzeugt"), { kind: "success" });
    if (pathHook) reload();
  };
  const test = async () => {
    setTesting(true);
    try {
      const r = await api(`/integrations/hooks/${h.id}/test`, { body: {} });
      if (r.status === 200) { playUi("success"); toast(r.ignored ? t("connectorsProviderSheet.test_empfangen_fuer_dieses_ereignis") : chan ? t("connectorsProviderSheet.test_ereignis_in_name_gepostet", { name: chan.name }) : t("connectorsProviderSheet.test_ereignis_empfangen"), { kind: "success" }); }
      else toast(`Test abgelehnt: ${r.error ?? r.status}`, { kind: "error" });
    } catch (e) { toast(errMsg(e), { kind: "error" }); } finally { setTesting(false); }
  };
  const del = async () => {
    if (!(await confirmDialog({ title: t("connectorsProviderSheet.webhook_name_loeschen", { name: h.name }), text: t("connectorsProviderSheet.die_url_nimmt_danach_keine"), confirm: t("chatChatPanel.loeschen"), danger: true }))) return;
    await api(`/integrations/hooks/${h.id}`, { method: "DELETE" }); reload();
  };
  const rules = h.actions?.events ?? {};
  const setRule = (type: string, k: "post" | "markPaid", v: boolean) => patch({ actions: { events: { ...rules, [type]: { ...rules[type], [k]: v } } } });
  const lastTone = h.last_status === "ok" ? "text-ok" : h.last_status === "rejected" || h.last_status === "error" ? "text-danger" : "text-fg-muted";

  return (
    <div className="surface overflow-hidden" data-testid="hook-item">
      <button className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-bg-hover transition-colors" onClick={onToggle} aria-expanded={open}>
        <span className={cx("w-2 h-2 rounded-full shrink-0", h.enabled ? "bg-ok" : "bg-fg-subtle")} />
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-medium text-fg-strong truncate">{h.name}</div>
          <div className="text-[12px] text-fg-muted truncate">{chan ? <>→ #{chan.name}</> : "postet nicht"} · {h.last_event_at ? <span className={lastTone}>letztes Ereignis {relTime(h.last_event_at)}</span> : t("connectorsProviderSheet.noch_keine_ereignisse")}</div>
        </div>
        {!h.enabled && <Badge>{t("connectorsProviderSheet.pausiert")}</Badge>}
        <motion.span animate={{ rotate: open ? 90 : 0 }} transition={spring}><ChevronRight size={16} className="text-fg-subtle" /></motion.span>
      </button>
      <Collapse open={open}>
        <div className="px-3.5 pb-4 pt-1 border-t border-[var(--separator)]">
          <div className="mt-3"><CopyRow label={t("connectorsProviderSheet.webhook_url")} value={h.url} testId="hook-url" secret={pathHook} /></div>
          {pathHook ? (
            <div className="flex items-center gap-2 mb-3 text-[12.5px] text-fg-muted">
              <ShieldCheck size={14} className="shrink-0" /><span className="flex-1">Der Schlüssel am Ende der URL ersetzt die Signatur.</span>
              <Button size="sm" kind="ghost" icon={<RotateCw size={13} />} onClick={rotate}>{t("connectorsProviderSheet.neuen_schluessel_erzeugen")}</Button>
            </div>
          ) : p.webhook!.secretFrom === "nexus" ? (
            secret ? <CopyRow label="Secret" value={secret} secret={!fresh} />
              : <div className="flex items-center gap-2 mb-3"><Button size="sm" kind="secondary" icon={<Eye size={13} />} onClick={reveal}>{t("connectorsProviderSheet.secret_anzeigen")}</Button><Button size="sm" kind="ghost" icon={<RotateCw size={13} />} onClick={rotate}>{t("connectorsProviderSheet.neu_erzeugen")}</Button></div>
          ) : (
            <div className="flex items-end gap-2 mb-1">
              <Input wrapClassName="flex-1" label="Signatur-Secret" hint={p.webhook!.secretHint} type="password" autoComplete="new-password" placeholder="•••••••• – neues Secret eintragen, um es zu ersetzen" value={newSecret} onChange={(e) => setNewSecret(e.target.value)} />
              <Button className="mb-3" kind="secondary" disabled={!newSecret} onClick={async () => { await patch({ secret: newSecret }); setNewSecret(""); toast(t("connectorsProviderSheet.secret_gespeichert"), { kind: "success" }); }}>{t("chatMessageItem.speichern")}</Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-3 items-end">
            <Select label={t("connectorsProviderSheet.kanal")} value={h.channel_id ?? ""} onChange={(e: any) => patch({ channelId: e.target.value || null })}>
              <option value="">{t("connectorsProviderSheet.nicht_posten")}</option>
              {chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </Select>
            <div className="flex items-center justify-between h-9 mb-3 px-1 text-[13px]"><span className="text-fg">{t("userSettings.aktiv")}</span><Switch checked={h.enabled} onChange={(v) => patch({ enabled: v })} label={t("connectorsProviderSheet.webhook_aktiv")} /></div>
          </div>

          {p.webhook!.events.length > 0 && (
            <div className="rounded-xl border border-[var(--separator)] mb-3 divide-y divide-[var(--separator)]">
              {p.webhook!.events.map((e) => (
                <div key={e.type} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                  <div className="min-w-0 flex-1"><div className="text-fg">{e.label}</div><code className="text-[11.5px] text-fg-muted">{e.type}</code></div>
                  <label className="flex items-center gap-2 text-[12px] text-fg-muted">{t("chatChatDialogs.posten")}<Switch checked={!!rules[e.type]?.post} onChange={(v) => setRule(e.type, "post", v)} label={`${e.label} posten`} /></label>
                  {e.markPaid && <label className="flex items-center gap-2 text-[12px] text-fg-muted">{t("connectorsProviderSheet.rechnung_bezahlt")}<Switch checked={!!rules[e.type]?.markPaid} onChange={(v) => setRule(e.type, "markPaid", v)} label={`${e.label}: Rechnung als bezahlt markieren`} /></label>}
                </div>
              ))}
              <div className="flex items-center gap-3 px-3 py-2 text-[13px]">
                <div className="flex-1 text-fg">{t("connectorsProviderSheet.andere_ereignisse_posten")}</div>
                <Switch checked={!!h.actions?.defaultPost} onChange={(v) => patch({ actions: { defaultPost: v } })} label={t("connectorsProviderSheet.andere_ereignisse_posten")} />
              </div>
            </div>
          )}
          {generic && (
            <div className="flex items-center justify-between gap-3 px-1 mb-3 text-[13px]">
              <div><div className="text-fg">Ohne Signatur annehmen</div><div className="text-[12px] text-fg-muted">Nur für Dienste ohne HMAC (z. B. Zapier). Die URL ist dann das einzige Geheimnis.</div></div>
              <Switch checked={!!h.actions?.allowUnsigned} onChange={(v) => patch({ actions: { allowUnsigned: v } })} label="Ohne Signatur annehmen" />
            </div>
          )}

          <div className="flex gap-2">
            <Button size="sm" icon={<FlaskConical size={13} />} loading={testing} onClick={test}>{t("connectorsProviderSheet.testen")}</Button>
            <div className="flex-1" />
            <Button size="sm" kind="ghost" className="text-danger" icon={<Trash2 size={13} />} onClick={del}>{t("chatChatPanel.loeschen")}</Button>
          </div>
          <EventLog hookId={h.id} stamp={h.last_event_at} />
        </div>
      </Collapse>
    </div>
  );
}

type Ev = { id: string; event_type: string; status: "ok" | "ignored" | "rejected" | "error"; summary: string; detail: string | null; payload: any; test: boolean; received_at: string };
const EV_META = {
  ok: { icon: CircleCheck, cls: "text-ok", label: t("connectorsProviderSheet.verarbeitet") },
  ignored: { icon: CircleSlash, cls: "text-fg-muted", label: t("connectorsProviderSheet.ignoriert") },
  rejected: { icon: CircleX, cls: "text-danger", label: t("chatCodeCards.abgelehnt") },
  error: { icon: CircleAlert, cls: "text-warn", label: t("designsounds.fehler") },
};
function EventLog({ hookId, stamp }: { hookId: string; stamp: string | null }) {
  const [list, setList] = useState<Ev[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { api<Ev[]>(`/integrations/hooks/${hookId}/events`).then(setList).catch(() => setList([])); }, [hookId, stamp]);
  return (
    <div className="mt-4">
      <div className="section-label mb-2 flex items-center gap-2">Ereignisprotokoll {list && <span className="text-fg-muted tabular-nums">{list.length}</span>}</div>
      {!list ? <div className="py-3 flex justify-center"><Spinner /></div> : !list.length ? (
        <div className="text-[12.5px] text-fg-muted py-2">{t("connectorsProviderSheet.noch_keine_ereignisse_klick_auf")}</div>
      ) : (
        <div className="rounded-xl border border-[var(--separator)] divide-y divide-[var(--separator)] max-h-[320px] overflow-y-auto" data-testid="event-log">
          <AnimatePresence initial={false}>
            {list.map((e) => {
              const M = EV_META[e.status];
              return (
                <motion.div key={e.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="text-[12.5px]">
                  <button className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-bg-hover" onClick={() => setOpen(open === e.id ? null : e.id)}>
                    <M.icon size={14} className={cx("shrink-0", M.cls)} aria-label={M.label} />
                    <span className="font-mono text-[11.5px] text-fg-muted shrink-0 max-w-[140px] truncate">{e.event_type}</span>
                    <span className="flex-1 min-w-0 truncate text-fg">{e.summary}</span>
                    {e.test && <Badge>Test</Badge>}
                    <span className="text-fg-muted shrink-0 tabular-nums">{new Date(e.received_at).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                  </button>
                  <Collapse open={open === e.id}>
                    <div className="px-3 pb-3">
                      {e.detail && <div className={cx("mb-2", M.cls)}>{M.label}: {e.detail}</div>}
                      {e.payload && <pre className="text-[11.5px] font-mono bg-bg-3 rounded-lg p-2.5 max-h-48 overflow-auto whitespace-pre-wrap break-all text-fg-muted">{JSON.stringify(e.payload, null, 2)}</pre>}
                    </div>
                  </Collapse>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

