// Verbindungsgesundheit eines Konnektors: Prüfung per Knopfdruck, letzter Erfolg, Antwortzeit, Token-Ablauf, Verlauf; bei Social-Diensten die Veröffentlichen-Fähigkeit.
import { t, getLocale } from "../../i18n";
import { useEffect, useState } from "react";
import { Activity, CircleCheck, CircleX, RotateCw, Megaphone, Info, Clock } from "lucide-react";
import { api } from "../../api";
import { Button, Badge, Spinner, Input, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { relTime, cx, type Provider, type Catalog } from "./shared";

type LogRow = { id: string; provider: string; kind: string; ok: boolean; message: string; ms: number | null; at: string };
const KIND: Record<string, string> = { health: t("connectorsHealth.pruefung"), refresh: "Token", publish: t("connectorsHealth.veroeffentlichen"), error: t("designsounds.fehler"), connect: t("guildSettings.verbinden") };

export function HealthPanel({ guild, p, data, reload }: { guild: any; p: Provider; data: Catalog; reload: () => void }) {
  const conn = data.connections.find((c) => c.provider === p.id && !c.personal);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<LogRow[] | null>(null);
  const [res, setRes] = useState<{ ok: boolean; message: string; ms: number } | null>(null);
  const loadLog = () => { if (data.canManage) api<LogRow[]>(`/guilds/${guild.id}/integrations/log?provider=${p.id}&limit=12`).then(setLog).catch(() => setLog([])); };
  useEffect(() => { if (conn) loadLog(); }, [conn?.id, conn?.last_checked_at, conn?.status, conn?.updated_at]);
  if (!conn || !data.canManage) return null;
  const check = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/integrations/${p.id}/check`, { body: {} });
      setRes(r); playUi(r.ok ? "success" : "error"); reload(); loadLog();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const exp = conn.expires_at ? new Date(conn.expires_at) : null;
  const expSoon = exp && exp.getTime() - Date.now() < 3600_000;
  return (
    <section className="mb-6" data-testid="health-panel">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="section-label flex items-center gap-1.5"><Activity size={13} />{t("connectorsHealth.gesundheit")}</h3>
        <Button size="sm" kind="secondary" icon={<RotateCw size={13} />} loading={busy} onClick={check} data-testid="health-check">{t("connectorsHealth.jetzt_pruefen")}</Button>
      </div>
      <div className="surface p-3.5">
        <div className="flex items-center gap-3 flex-wrap text-[13px]">
          <Badge tone={conn.status === "active" ? "ok" : "danger"}>{conn.status === "active" ? t("connectorsHealth.gesund") : t("connectorsHealth.gestoert")}</Badge>
          <span className="text-fg-muted">{conn.last_checked_at ? <>Zuletzt geprüft {relTime(conn.last_checked_at)}{conn.last_check_ms != null ? ` · ${conn.last_check_ms} ms` : ""}</> : t("connectorsHealth.noch_nicht_geprueft")}</span>
          {conn.last_ok_at && conn.status !== "active" && <span className="text-fg-muted">Letzter Erfolg {relTime(conn.last_ok_at)}</span>}
        </div>
        {exp && <div className={cx("mt-2 text-[12.5px] flex items-center gap-1.5", expSoon ? "text-warn" : "text-fg-muted")}><Clock size={13} />Token läuft {relTime(conn.expires_at)} ab{conn.hasRefresh ? t("connectorsHealth.nexus_erneuert_ihn_automatisch_im") : t("connectorsHealth.kein_refresh_token_bitte_rechtzeitig")}</div>}
        {res && <div className={cx("mt-2 text-[12.5px] flex items-center gap-1.5", res.ok ? "text-ok" : "text-danger")} data-testid="health-result">{res.ok ? <CircleCheck size={14} /> : <CircleX size={14} />}{res.message}</div>}
        <div className="mt-3 pt-3 border-t border-[var(--separator)]">
          <div className="text-[12px] text-fg-muted mb-1.5">{t("connectorsHealth.verlauf")}</div>
          {log === null ? <Spinner size={14} /> : !log.length ? <div className="text-[12.5px] text-fg-muted">{t("connectorsHealth.noch_keine_eintraege")}</div> : (
            <ul className="grid gap-1" data-testid="health-log">
              {log.map((l) => (
                <li key={l.id} className="flex items-start gap-2 text-[12.5px]">
                  {l.ok ? <CircleCheck size={13} className="text-ok shrink-0 mt-[3px]" /> : <CircleX size={13} className="text-danger shrink-0 mt-[3px]" />}
                  <span className="text-fg min-w-0 flex-1 break-words"><span className="text-fg-muted">{KIND[l.kind] ?? l.kind}:</span> {l.message}</span>
                  <span className="text-fg-muted tabular-nums shrink-0">{relTime(l.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {p.socialPlatforms?.length ? <SocialInfo guild={guild} p={p} conn={conn} reload={reload} /> : null}
    </section>
  );
}

function SocialInfo({ guild, p, conn, reload }: { guild: any; p: Provider; conn: any; reload: () => void }) {
  const [info, setInfo] = useState<Record<string, any> | null>(null);
  const [board, setBoard] = useState(conn.settings?.boardId ?? "");
  useEffect(() => { api(`/guilds/${guild.id}/social/platforms`).then(setInfo).catch(() => setInfo({})); }, [guild.id]);
  const pls = (p.socialPlatforms ?? []).map((id) => ({ id, i: info?.[id] })).filter((x) => x.i);
  if (!pls.length) return null;
  return (
    <div className="surface p-3.5 mt-3" data-testid="social-info">
      <div className="text-[12.5px] font-medium text-fg-strong flex items-center gap-1.5 mb-2"><Megaphone size={13} />{t("connectorsHealth.social_planer")}</div>
      {pls.map(({ id, i }) => (
        <div key={id} className="text-[12.5px] text-fg-muted mb-2 last:mb-0">
          {i.mode === "api" ? (
            <><span className="text-fg">{t("connectorsHealth.veroeffentlichen_aus_dem_planer_moeglich")}</span> · bis {i.limit.toLocaleString(getLocale())} Zeichen{i.media.maxCount > 0 ? ` · bis ${i.media.maxCount} ${i.media.maxCount === 1 ? t("chatChatPanel.bild") : t("connectorsHealth.medien")}` : " · nur Text"}
              {i.review && <div className="flex gap-1.5 mt-1 text-warn"><Info size={13} className="shrink-0 mt-px" /><span>{i.review}</span></div>}</>
          ) : <div className="flex gap-1.5"><Info size={13} className="shrink-0 mt-px" /><span>{i.reason}</span></div>}
        </div>
      ))}
      {p.id === "pinterest" && (
        <div className="flex gap-2 items-end mt-2">
          <div className="flex-1"><Input label="Board-ID (optional)" hint="leer = erstes Board" value={board} onChange={(e) => setBoard(e.target.value)} /></div>
          <Button size="sm" kind="secondary" className="mb-3" onClick={async () => { await api(`/guilds/${guild.id}/integrations/${p.id}/connection`, { method: "PATCH", body: { boardId: board } }); toast(t("chatChatPanel.gespeichert"), { kind: "success" }); reload(); }}>{t("chatMessageItem.speichern")}</Button>
        </div>
      )}
    </div>
  );
}
