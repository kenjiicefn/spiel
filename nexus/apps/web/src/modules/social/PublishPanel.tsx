// „Veröffentlichen“ im Editor: Prüfung je Plattform, direktes Senden über Konnektoren, Status/Wiederholung je Plattform, Auto-Veröffentlichen, Protokoll.
import { t as tr, getLocale } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Send, RotateCw, XCircle, AlertTriangle, CircleAlert, Clock, Zap, Info, ChevronDown, Plug } from "lucide-react";
import { api, getSocket } from "../../api";
import { useStore } from "../../store";
import { Button, Badge, Switch, toast, confirmDialog } from "../../components/ui";
import { Collapse } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { PLATFORM, PlatformDot, DELIVERY, cx, textFor, relTimeShort, type Post, type PlatformId, type Check as CheckT, type Delivery, type PlatformInfo } from "./shared";

type Log = { id: string; platform: string | null; level: "info" | "warn" | "error"; message: string; at: string };
type Info = { deliveries: Delivery[]; log: Log[]; autoPublish: { enabled: boolean; by: string | null; at: string | null } };

export default function PublishPanel({ post, draft, dirty, info, onDone }: { post: Post; draft: any; dirty: boolean; info: Record<string, PlatformInfo> | null; onDone: () => void }) {
  const members = useStore((s) => s.members[post.guild_id]) ?? [];
  const [checks, setChecks] = useState<CheckT[] | null>(null);
  const [d, setD] = useState<Info | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [showLog, setShowLog] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const synced = useRef(new Set<string>());
  const postRef = useRef(post); postRef.current = post;
  const onDoneRef = useRef(onDone); onDoneRef.current = onDone;

  const load = useCallback(async () => {
    try {
      const [c, i] = await Promise.all([api<CheckT[]>(`/social/posts/${post.id}/check`), api<Info>(`/social/posts/${post.id}/deliveries`)]);
      setChecks(c); setD(i);
      const fresh = i.deliveries.filter((x) => x.status === "sent" && !(x.platform in (postRef.current.published_urls ?? {})) && !synced.current.has(x.id));
      if (fresh.length) { fresh.forEach((x) => synced.current.add(x.id)); onDoneRef.current(); }
    } catch { /* bleibt leer */ }
  }, [post.id]);
  useEffect(() => { load(); }, [load, post.updated_at, post.platforms.join(","), post.media.length]);
  useEffect(() => {
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === post.guild_id && (e?.module === "social" || e?.module === "connectors")) { clearTimeout(t.current); t.current = setTimeout(load, 250); } };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(t.current); };
  }, [post.guild_id, load]);
  // solange etwas läuft oder wartet, regelmäßig nachsehen (Wartezeiten laufen ohne Ereignis ab)
  const pending = !!d?.deliveries.some((x) => x.status === "queued" || x.status === "sending");
  useEffect(() => { if (!pending) return; const iv = setInterval(load, 4000); return () => clearInterval(iv); }, [pending, load]);

  const delivery = (pl: PlatformId) => d?.deliveries.find((x) => x.platform === pl);
  const check = (pl: PlatformId) => checks?.find((c) => c.platform === pl);
  const done = (pl: PlatformId) => pl in (post.published_urls ?? {});
  const errorsOf = (pl: PlatformId) => check(pl)?.issues.filter((i) => i.level === "error") ?? [];
  const sendable = post.platforms.filter((pl) => check(pl)?.mode === "api" && !done(pl) && !errorsOf(pl).length && !["queued", "sending"].includes(delivery(pl)?.status ?? ""));

  const publish = async (pls: PlatformId[]) => {
    if (dirty) { toast(tr("socialPublishPanel.speichere_den_beitrag_zuerst_veroeffentlicht"), { kind: "warn" }); return; }
    const names = pls.map((p) => PLATFORM[p].label).join(", ");
    if (!(await confirmDialog({ title: tr("socialPublishPanel.jetzt_auf_names_veroeffentlichen", { names }), text: tr("socialPublishPanel.der_beitrag_wird_sofort_oeffentlich"), confirm: tr("socialPublishPanel.jetzt_veroeffentlichen") }))) return;
    setBusy(pls.join(","));
    try { await api(`/social/posts/${post.id}/publish`, { body: { platforms: pls } }); playUi("send"); toast(tr("socialPublishPanel.wird_gesendet"), { kind: "info" }); await load(); onDone(); }
    catch (e: any) { toast(e.message, { kind: "error", duration: 9000 }); } finally { setBusy(null); }
  };
  const retry = async (x: Delivery) => {
    const unclear = /unklar/i.test(x.last_error ?? "");
    if (unclear && !(await confirmDialog({ title: tr("socialPublishPanel.erst_pruefen_dann_wiederholen"), text: tr("socialPublishPanel.beim_letzten_versuch_ist_unklar"), confirm: tr("socialPublishPanel.trotzdem_erneut_senden"), danger: true }))) return;
    try { await api(`/social/deliveries/${x.id}/retry`, { body: {} }); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const cancel = async (x: Delivery) => { try { await api(`/social/deliveries/${x.id}/cancel`, { body: {} }); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const setAuto = async (enabled: boolean) => {
    if (enabled) {
      if (dirty) { toast(tr("socialPublishPanel.speichere_den_beitrag_zuerst"), { kind: "warn" }); return; }
      if (!(await confirmDialog({ title: "Automatisch veröffentlichen?", text: `Nexus postet diesen freigegebenen Beitrag zum Planzeitpunkt (${new Date(post.scheduled_at ?? 0).toLocaleString(getLocale(), { dateStyle: "short", timeStyle: "short" })}) ohne weitere Rückfrage auf allen direkt unterstützten Plattformen. Änderst du den Text danach, wird das wieder ausgeschaltet.`, confirm: tr("socialPublishPanel.automatisch_veroeffentlichen") }))) return;
    }
    try { await api(`/social/posts/${post.id}/auto-publish`, { method: "PUT", body: { enabled } }); playUi(enabled ? "toggleOn" : "toggleOff"); await load(); onDone(); }
    catch (e: any) { toast(e.message, { kind: "error", duration: 8000 }); }
  };
  const mark = async (pl: PlatformId) => {
    try { await api(`/social/posts/${post.id}/published`, { body: { platform: pl, url: urls[pl] || "" } }); playUi("complete"); toast(tr("socialPublishPanel.auf_v_als_veroeffentlicht_markiert", { v: PLATFORM[pl].label }), { kind: "success" }); onDone(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const copyOpen = async (pl: PlatformId) => {
    const text = textFor(draft, pl);
    try { await navigator.clipboard.writeText(text); } catch { /* */ }
    window.open(PLATFORM[pl].compose(text), "_blank", "noopener");
    setOpened({ ...opened, [pl]: true });
    toast(tr("socialPublishPanel.text_kopiert_v_geoeffnet", { v: PLATFORM[pl].label }), { kind: "success" });
  };

  const approved = ["freigegeben", "geplant", "veroeffentlicht"].includes(post.status);
  const canAuto = !!post.approved_by && ["freigegeben", "geplant"].includes(post.status) && !!post.scheduled_at && new Date(post.scheduled_at).getTime() > Date.now() + 30_000 && post.platforms.some((p) => check(p)?.mode === "api");
  const autoOn = !!d?.autoPublish.enabled;
  const autoBy = members.find((m: any) => m.id === d?.autoPublish.by);

  return (
    <div className="surface p-4" data-testid="publish-box">
      <div className="flex items-center gap-2 mb-2">
        <div className="section-label flex-1">{tr("connectorsHealth.veroeffentlichen")}</div>
        {sendable.length > 1 && <Button size="sm" icon={<Send size={13} />} loading={busy === sendable.join(",")} onClick={() => publish(sendable)} data-testid="publish-all">{tr("socialPublishPanel.alle_jetzt_senden")}</Button>}
      </div>
      {!approved && <div className="flex gap-2 text-[12px] text-fg-muted mb-3"><Info size={14} className="shrink-0 mt-px" />{tr("socialPublishPanel.noch_nicht_freigegeben_direktes_veroeffentlichen")}</div>}
      {dirty && <div className="flex gap-2 text-[12px] text-warn mb-3"><AlertTriangle size={14} className="shrink-0 mt-px" />{tr("socialPublishPanel.ungespeicherte_aenderungen_veroeffentlicht_wird_der")}</div>}

      <div className="flex flex-col gap-2.5">
        {post.platforms.map((pl) => {
          const c = check(pl); const x = delivery(pl); const isDone = done(pl);
          const pi = info?.[pl]; const errs = errorsOf(pl);
          const warns = c?.issues.filter((i) => i.level === "warn") ?? [];
          return (
            <div key={pl} className="rounded-xl border border-[var(--separator)] p-2.5" data-testid={`pub-${pl}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <PlatformDot id={pl} size={20} />
                <span className="text-[13px] font-medium text-fg-strong flex-1 min-w-[80px]">{PLATFORM[pl].label}</span>
                {isDone ? <Badge tone="ok"><Check size={11} />{tr("socialInsights.veroeffentlicht")}</Badge>
                  : x ? <span className="inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-[11.5px] font-semibold" data-testid="delivery-status" data-status={x.status}
                      style={{ color: `color-mix(in oklab, ${DELIVERY[x.status].color} 80%, var(--fg-strong))`, background: `color-mix(in oklab, ${DELIVERY[x.status].color} 16%, transparent)` }}>{DELIVERY[x.status].label}</span>
                  : null}
                {!isDone && c?.mode === "api" && (!x || x.status === "canceled") && (
                  <Button size="sm" icon={<Send size={12} />} disabled={!!errs.length || !c.connected} loading={busy === pl} onClick={() => publish([pl])} data-testid={`publish-${pl}`}>{tr("chatChatPanel.jetzt_senden")}</Button>
                )}
                {x?.status === "failed" && <Button size="sm" kind="secondary" icon={<RotateCw size={12} />} onClick={() => retry(x)} data-testid="delivery-retry">{tr("socialPublishPanel.erneut")}</Button>}
                {x?.status === "queued" && <Button size="sm" kind="ghost" icon={<XCircle size={12} />} onClick={() => cancel(x)}>{tr("chatChatDialogs.abbrechen")}</Button>}
                {!isDone && c?.mode === "manual" && <Button size="sm" kind="secondary" icon={<Copy size={12} />} onClick={() => copyOpen(pl)}>{tr("socialPublishPanel.kopieren_oeffnen")}</Button>}
              </div>
              {isDone && post.published_urls[pl] && <a href={post.published_urls[pl]} target="_blank" rel="noreferrer" className="text-[12px] text-brand hover:underline flex items-center gap-1 mt-1.5 truncate"><ExternalLink size={11} />{post.published_urls[pl]}</a>}
              {x && x.status === "queued" && x.attempts > 0 && <div className="text-[11.5px] text-fg-muted mt-1.5 flex items-center gap-1.5"><Clock size={12} />Versuch {x.attempts} fehlgeschlagen – nächster {relTimeShort(x.next_attempt_at)}</div>}
              {x && (x.status === "failed" || (x.status === "queued" && x.attempts > 0)) && x.last_error && <div className="text-[12px] text-danger mt-1.5 flex gap-1.5" data-testid="delivery-error"><CircleAlert size={13} className="shrink-0 mt-px" /><span className="break-words min-w-0">{x.last_error}</span></div>}
              {!isDone && c?.mode === "api" && !c.connected && <div className="text-[12px] text-fg-muted mt-1.5 flex items-center gap-1.5"><Plug size={12} />Nicht verbunden – verbinde {PLATFORM[pl].label} unter „Konnektoren“.</div>}
              {!isDone && errs.map((i, k) => <div key={k} className="text-[12px] text-danger mt-1.5 flex gap-1.5" data-testid="check-error"><CircleAlert size={13} className="shrink-0 mt-px" />{i.message}</div>)}
              {!isDone && warns.map((i, k) => <div key={k} className="text-[12px] text-warn mt-1.5 flex gap-1.5"><AlertTriangle size={13} className="shrink-0 mt-px" />{i.message}</div>)}
              {!isDone && c?.mode === "manual" && c.reason && <div className="text-[11.5px] text-fg-muted mt-1.5">{c.reason}</div>}
              {!isDone && c?.mode === "api" && pi?.review && !x && <div className="text-[11.5px] text-fg-muted mt-1.5">{pi.review}</div>}
              <Collapse open={!isDone && c?.mode === "manual" && !!opened[pl]}>
                <div className="flex gap-1.5 mt-2">
                  <input className="field h-8 text-[12.5px] flex-1" placeholder={tr("socialPublishPanel.link_zum_beitrag_optional")} value={urls[pl] ?? ""} onChange={(e) => setUrls({ ...urls, [pl]: e.target.value })} />
                  <Button size="sm" kind="success" onClick={() => mark(pl)}>{tr("insights.erledigt")}</Button>
                </div>
              </Collapse>
              {!isDone && (c?.mode === "manual" || (c?.mode === "api" && x?.status !== "queued" && x?.status !== "sending")) && !opened[pl] && (
                <button className="text-[11.5px] text-fg-muted hover:text-fg mt-1.5" onClick={() => setOpened({ ...opened, [pl]: true })}>{c?.mode === "api" ? "Manuell gepostet?" : "Schon gepostet?"} Als veröffentlicht markieren</button>
              )}
              {!isDone && c?.mode === "api" && opened[pl] && (
                <div className="flex gap-1.5 mt-2"><input className="field h-8 text-[12.5px] flex-1" placeholder={tr("socialPublishPanel.link_zum_beitrag_optional")} value={urls[pl] ?? ""} onChange={(e) => setUrls({ ...urls, [pl]: e.target.value })} /><Button size="sm" kind="success" onClick={() => mark(pl)}>{tr("insights.erledigt")}</Button></div>
              )}
            </div>
          );
        })}
      </div>

      {post.platforms.some((p) => check(p)?.mode === "api") && (
        <div className={cx("mt-3 rounded-xl p-3 border", autoOn ? "border-brand/50" : "border-[var(--separator)]")} data-testid="auto-publish">
          <div className="flex items-center gap-2.5">
            <Zap size={15} className={autoOn ? "text-brand" : "text-fg-muted"} />
            <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-fg-strong">{tr("socialPublishPanel.automatisch_zum_planzeitpunkt")}</div>
              <div className="text-[11.5px] text-fg-muted">{autoOn ? `Aktiv${autoBy ? tr("socialPublishPanel.bestaetigt_von_display_name", { display_name: autoBy.display_name }) : ""}${post.scheduled_at ? ` · ${new Date(post.scheduled_at).toLocaleString(getLocale(), { dateStyle: "short", timeStyle: "short" })}` : ""}`
                : canAuto ? tr("socialPublishPanel.nexus_postet_den_freigegebenen_beitrag") : !post.approved_by ? tr("socialPublishPanel.erst_nach_der_freigabe_moeglich") : !post.scheduled_at ? tr("socialPublishPanel.lege_einen_planzeitpunkt_in_der") : tr("socialPublishPanel.planzeitpunkt_liegt_in_der_vergangenheit")}</div></div>
            <Switch checked={autoOn} onChange={setAuto} label={tr("socialPublishPanel.automatisch_veroeffentlichen")} disabled={!autoOn && !canAuto} />
          </div>
        </div>
      )}

      {d && d.log.length > 0 && (
        <div className="mt-3">
          <button className="flex items-center gap-1 text-[12px] text-fg-muted hover:text-fg" onClick={() => setShowLog(!showLog)} aria-expanded={showLog}><ChevronDown size={13} className={cx("transition-transform", showLog && "rotate-180")} />{tr("socialPublishPanel.protokoll_length", { length: d.log.length })}</button>
          <Collapse open={showLog}>
            <ul className="mt-2 grid gap-1" data-testid="publish-log">
              {d.log.slice(0, 12).map((l) => (
                <li key={l.id} className="flex gap-2 text-[12px]"><span className={cx("shrink-0 w-1.5 h-1.5 rounded-full mt-[6px]", l.level === "error" ? "bg-danger" : l.level === "warn" ? "bg-warn" : "bg-ok")} />
                  <span className="text-fg min-w-0 flex-1 break-words">{l.platform ? <b className="font-medium">{PLATFORM[l.platform as PlatformId]?.label ?? l.platform}: </b> : null}{l.message}</span>
                  <span className="text-fg-muted shrink-0 tabular-nums">{new Date(l.at).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" })}</span></li>
              ))}
            </ul>
          </Collapse>
        </div>
      )}
    </div>
  );
}
