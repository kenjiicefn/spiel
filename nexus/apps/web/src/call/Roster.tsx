import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import type { Participant } from "livekit-client";
import { MicOff, Mic, UserMinus, Hand, Crown, ShieldCheck, Shield, Radio, Headphones, X, ArrowUpFromLine, ArrowDownToLine } from "lucide-react";
import { useVoice, setUserVolume } from "../voice";
import { api } from "../api";
import { Avatar, Badge, IconButton, confirmDialog, toast } from "../components/ui";
import { motion, spring } from "../design/motion";
import { handOf } from "./features";
import { QualityIndicator } from "./Quality";
import { setPanel } from "./ui";

type RosterRow = { userId: string; role: "owner" | "admin" | "mod" | "member"; canSpeakPerm: boolean; onStage: boolean };
const ROLE: Record<string, { label: string; icon: any; tone: any }> = {
  owner: { label: t("callRoster.besitzer"), icon: Crown, tone: "warn" }, admin: { label: "Admin", icon: ShieldCheck, tone: "brand" }, mod: { label: "Moderator", icon: Shield, tone: "info" },
};

/** Teilnehmerliste mit Rollen/Rechten, Handreihenfolge und Moderationsaktionen (Rechte prüft der Server). */
export function Roster({ channelId, participants, userOf, isStage }: { channelId: string; participants: Participant[]; userOf: (p: Participant) => any; isStage: boolean }) {
  const v = useVoice();
  const [rows, setRows] = useState<Record<string, RosterRow>>({});
  const [busy, setBusy] = useState("");
  const key = participants.map((p) => p.identity).sort().join(",") + v.tick;
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, 1500 - (Date.now() - last.current));
    const h = setTimeout(() => {
      last.current = Date.now();
      api<RosterRow[]>(`/channels/${channelId}/voice/roster`).then((r) => setRows(Object.fromEntries(r.map((x) => [x.userId, x])))).catch(() => {});
    }, wait);
    return () => clearTimeout(h);
  }, [channelId, key.length, participants.length]);
  const me = v.room!.localParticipant;
  const hands = participants.filter((p) => handOf(p) > 0).sort((a, b) => handOf(a) - handOf(b));
  const act = async (what: "mute" | "kick" | "stage", p: Participant, body: any, ok: string) => {
    setBusy(p.identity + what);
    try { await api(`/channels/${channelId}/voice/${what}`, { method: "POST", body: { userId: p.identity, ...body } }); toast(ok, { kind: "success" }); }
    catch (e: any) { toast(e.message || t("callRoster.nicht_moeglich"), { kind: "error" }); }
    setBusy("");
  };
  const sorted = [...participants].sort((a, b) => {
    const ra = hands.indexOf(a), rb = hands.indexOf(b);
    if (ra >= 0 || rb >= 0) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
    return (a === me ? -1 : 0) - (b === me ? -1 : 0);
  });
  return (
    <div className="flex flex-col min-h-0 flex-1" data-testid="roster">
      <div className="h-14 px-4 flex items-center gap-2 shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
        <div className="font-semibold text-fg-strong flex-1">{t("callRoster.teilnehmer")} <span className="text-fg-muted font-normal tabular-nums">{participants.length}</span></div>
        <IconButton label={t("callRoster.schliessen")} size="sm" onClick={() => setPanel("")}><X size={16} /></IconButton>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {sorted.map((p) => {
          const local = p === me, u = userOf(p), r = rows[p.identity];
          const hand = hands.indexOf(p) + 1;
          const role = r ? ROLE[r.role] : undefined;
          const onStage = !!p.permissions?.canPublish;
          const micOn = p.isMicrophoneEnabled;
          const canAct = !local && v.canModerate && r?.role !== "owner";
          return (
            <motion.div layout transition={spring} key={p.identity} data-roster={p.identity} className="group rounded-xl px-2 py-2 hover:bg-bg-hover">
              <div className="flex items-center gap-2.5">
                <Avatar user={u} size={34} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[13.5px] text-fg-strong font-medium"><span className="truncate">{u?.nick ?? u?.display_name ?? p.name ?? t("callRoster.gast")}{local ? " (Du)" : ""}</span></div>
                  <div className="flex flex-wrap items-center gap-1 mt-0.5">
                    {role && <Badge tone={role.tone}><role.icon size={10} />{role.label}</Badge>}
                    {isStage && <Badge tone={onStage ? "ok" : "neutral"}>{onStage ? <><Radio size={10} />{t("callControls.sprecher")}</> : <><Headphones size={10} />{t("callRoster.zuhoerer")}</>}</Badge>}
                    {hand > 0 && <Badge tone="warn"><Hand size={10} />Hand · {hand}</Badge>}
                  </div>
                </div>
                {!isStage || onStage ? (micOn ? <Mic size={15} className="text-fg-muted" /> : <MicOff size={15} className="text-danger" />) : null}
                <QualityIndicator q={p.connectionQuality} />
              </div>
              {(canAct || (!local && !isStage)) && (
                <div className="flex items-center gap-1.5 mt-2 pl-[44px] flex-wrap">
                  {!local && <label className="flex items-center gap-1.5 text-[11.5px] text-fg-muted flex-1 min-w-24">{t("callRoster.laut")}<input aria-label={t("callRoster.lautstaerke_v", { v: u?.display_name ?? "" })} type="range" min={0} max={200} value={v.volumes[p.identity] ?? 100} onChange={(e) => setUserVolume(p.identity, Number(e.target.value))} className="flex-1 min-w-0 accent-[var(--brand)]" /></label>}
                  {canAct && micOn && <IconButton label={t("callControls.stummschalten")} size="sm" disabled={busy === p.identity + "mute"} onClick={() => act("mute", p, { muted: true }, `${u?.display_name ?? t("callRoster.teilnehmer")} stummgeschaltet`)}><MicOff size={15} /></IconButton>}
                  {canAct && isStage && v.canManageStage && (onStage
                    ? <IconButton label={t("callRoster.zum_zuhoerer_machen")} size="sm" onClick={() => act("stage", p, { speaker: false }, "Zurück ins Publikum")}><ArrowDownToLine size={15} /></IconButton>
                    : <IconButton label={t("callRoster.als_sprecher_einladen")} size="sm" tone="default" disabled={r && !r.canSpeakPerm} onClick={() => act("stage", p, { speaker: true }, "Als Sprecher eingeladen")}><ArrowUpFromLine size={15} /></IconButton>)}
                  {canAct && <IconButton label={t("callRoster.aus_dem_call_entfernen")} size="sm" tone="danger" onClick={async () => { if (await confirmDialog({ title: "Aus dem Call entfernen?", text: t("callRoster.v_wird_getrennt_und_kann", { v: u?.display_name ?? t("callRoster.das_mitglied") }), confirm: t("callRoster.entfernen"), danger: true })) act("kick", p, {}, "Entfernt"); }}><UserMinus size={15} /></IconButton>}
                </div>
              )}
              {local && isStage && onStage && !v.canManageStage && (
                <div className="pl-[44px] mt-2"><button onClick={() => act("stage", p, { speaker: false }, "Du bist wieder Zuhörer")} className="press h-7 px-2.5 rounded-lg text-[12px] bg-bg-3 text-fg hover:bg-bg-active">{t("callRoster.buehne_verlassen")}</button></div>
              )}
            </motion.div>
          );
        })}
      </div>
      <div className="px-4 py-3 text-[11.5px] text-fg-subtle" style={{ borderTop: "1px solid var(--separator)" }}>
        {v.canModerate ? t("callRoster.du_darfst_teilnehmer_stummschalten_und") : t("callRoster.moderation_ist_moderatoren_vorbehalten")}{isStage ? t("callRoster.auf_der_buehne_laden_moderatoren") : ""}
      </div>
    </div>
  );
}
