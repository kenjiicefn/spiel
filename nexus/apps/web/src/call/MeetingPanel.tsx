// Besprechungsprotokoll im Call: Banner „Protokoll läuft“ (für alle sichtbar), Einwilligung, Panel mit Live-Feed, Notizen, Transkript einfügen.
import { t, fmtTime } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { NotebookPen, Mic, MicOff, ShieldCheck, Square, Trash2, FileText, ExternalLink, Info, Play } from "lucide-react";
import { api } from "../api";
import { useStore } from "../store";
import { Avatar, Badge, Button, Input, Select, Switch, confirmDialog, toast } from "../components/ui";
import { motion, spring } from "../design/motion";
import { useMeeting, startMeeting, giveConsent, endMeeting, addNote, setWantSpeech, speechSupported } from "./meeting";
import { setPanel } from "./ui";
import { TranscriptDialog } from "../modules/meetings/Dialogs";
import { consentLabel, COLOR } from "../modules/meetings/shared";
import { openTarget } from "../deeplink";
import { useVoice } from "../voice";

const statusText = (s: string, detail: string) => s === "listening" ? t("meetings.speech_listening") : s === "starting" ? t("meetings.speech_starting") : s === "paused" ? t("meetings.speech_paused")
  : s === "error" ? (detail === "unsupported" ? t("meetings.speech_unsupported") : detail === "not-allowed" || detail === "service-not-allowed" || detail === "audio-capture" ? t("meetings.speech_denied") : t("meetings.speech_failed")) : t("meetings.speech_off");

/** Sichtbarer Hinweis für ALLE im Call: Protokoll läuft; wer noch nicht entschieden hat, wird um Einwilligung gebeten. */
export function MeetingBanner() {
  const m = useMeeting((s) => s.meeting);
  const my = useMeeting((s) => s.myConsent);
  const busy = useMeeting((s) => s.busy);
  const speech = useMeeting((s) => s.speech);
  const want = useMeeting((s) => s.wantSpeech);
  if (!m || m.status !== "live") return null;
  const granted = m.participants.filter((p) => p.consent === "granted").length;
  const creator = m.participants.find((p) => p.user_id === m.created_by)?.display_name ?? "?";
  if (my === null || my === undefined) {
    return (
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={spring} role="alertdialog" aria-labelledby="mt-consent-h" aria-describedby="mt-consent-d" data-testid="meeting-consent"
        className="mx-4 max-md:mx-3 mb-2 rounded-2xl glass-subtle p-3.5 flex flex-col gap-2.5" style={{ boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${COLOR} 45%, transparent)` }}>
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" style={{ background: COLOR }}><NotebookPen size={17} /></span>
          <div className="min-w-0 flex-1">
            <div id="mt-consent-h" className="text-[14px] font-semibold text-fg-strong">{t("meetings.consent_title", { name: creator })}</div>
            <p id="mt-consent-d" className="text-[12.5px] text-fg-muted mt-0.5 leading-relaxed">{t("meetings.consent_text")}</p>
            {!speechSupported() && <p className="text-[12px] text-warn mt-1">{t("meetings.speech_unsupported_hint")}</p>}
            {speechSupported() && <p className="text-[12px] text-fg-subtle mt-1">{t("meetings.speech_privacy")}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pl-12 max-md:pl-0">
          <Button size="sm" loading={busy} onClick={() => giveConsent(true)} icon={<ShieldCheck size={14} />} data-testid="meeting-agree">{t("meetings.agree")}</Button>
          <Button size="sm" kind="secondary" disabled={busy} onClick={() => giveConsent(false)} data-testid="meeting-decline">{t("meetings.decline")}</Button>
          <span className="text-[12px] text-fg-subtle">{t("meetings.consent_count", { granted, total: m.participants.length })}</span>
        </div>
      </motion.div>
    );
  }
  const mine = my === "granted";
  return (
    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={spring} data-testid="meeting-banner" role="status"
      className="mx-4 max-md:mx-3 mb-2 min-h-8 px-3 py-1 rounded-full text-[12.5px] font-medium inline-flex items-center gap-2 self-start flex-wrap max-w-full"
      style={{ background: `color-mix(in oklab, ${COLOR} 18%, transparent)`, color: COLOR }}>
      <span className="w-2 h-2 rounded-full animate-pulse shrink-0" style={{ background: COLOR }} />
      <span>{t("meetings.running")}</span>
      <span className="text-fg-muted font-normal">{mine ? (speech === "listening" ? t("meetings.you_listening") : t("meetings.you_in")) : t("meetings.you_out")} · {t("meetings.consent_count", { granted, total: m.participants.length })}</span>
      <button onClick={() => setPanel("meeting")} className="press underline underline-offset-2 hover:no-underline" data-testid="meeting-open-panel">{t("meetings.details")}</button>
      {!mine && <button onClick={() => giveConsent(true)} className="press underline underline-offset-2">{t("meetings.agree_now")}</button>}
      {want && null}
    </motion.div>
  );
}

export function MeetingPanel({ channelId, guildId }: { channelId: string; guildId: string | null }) {
  const s = useMeeting();
  const m = s.meeting;
  const me = useStore((x) => x.me);
  const muted = useVoice((x) => x.muted);
  const [title, setTitle] = useState("");
  const [eventId, setEventId] = useState("");
  const [events, setEvents] = useState<{ id: string; title: string; start: string }[]>([]);
  const [note, setNote] = useState("");
  const [paste, setPaste] = useState(false);
  const feedEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { feedEnd.current?.scrollIntoView({ block: "end" }); }, [s.feed.length, s.interim]);
  useEffect(() => {
    if (!guildId || m) return;
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const to = new Date(from.getTime() + 36 * 3600_000);
    api<any[]>(`/guilds/${guildId}/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`)
      .then((r) => setEvents(r.map((e) => ({ id: e.id, title: e.title, start: e.start })))).catch(() => {});
  }, [guildId, m?.id]);
  const nameOf = (uid: string | null, fallback: string) => (uid && uid === me?.id ? t("meetings.you") : fallback);

  const header = (
    <div className="h-14 px-4 flex items-center gap-2.5 shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
      <span className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white" style={{ background: COLOR }}><NotebookPen size={16} /></span>
      <div className="min-w-0 flex-1"><div className="text-[14px] font-semibold text-fg-strong truncate">{t("meetings.panel_title")}</div><div className="text-[12px] text-fg-muted truncate">{m ? m.title : t("meetings.panel_idle")}</div></div>
    </div>
  );

  if (!s.loaded) return <div className="flex-1 flex flex-col min-w-0">{header}<div className="flex-1 flex items-center justify-center text-[13px] text-fg-muted">{t("app.laedt")}</div></div>;

  if (!m) {
    return (
      <div className="flex-1 flex flex-col min-w-0" data-testid="meeting-panel">
        {header}
        <div className="flex-1 overflow-y-auto p-4">
          <p className="text-[13px] text-fg-muted leading-relaxed mb-3">{t("meetings.start_intro")}</p>
          <ul className="text-[12.5px] text-fg-muted leading-relaxed mb-4 space-y-1.5">
            <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-ok" />{t("meetings.start_point1")}</li>
            <li className="flex gap-2"><Mic size={14} className="mt-0.5 shrink-0 text-ok" />{t("meetings.start_point2")}</li>
            <li className="flex gap-2"><FileText size={14} className="mt-0.5 shrink-0 text-ok" />{t("meetings.start_point3")}</li>
          </ul>
          <Input label={t("meetings.field_title")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder={t("meetings.title_ph")} data-testid="live-title" />
          {events.length > 0 && <Select label={t("meetings.field_event")} hint={t("meetings.optional")} value={eventId} onChange={(e: any) => { setEventId(e.target.value); const ev = events.find((x) => x.id === e.target.value); if (ev && !title.trim()) setTitle(ev.title); }}>
            <option value="">{t("meetings.no_event")}</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title} · {fmtTime(e.start)}</option>)}
          </Select>}
          <Button loading={s.busy} icon={<Play size={14} />} onClick={() => startMeeting(title, eventId || null)} data-testid="meeting-start" className="w-full justify-center">{t("meetings.start")}</Button>
          {!speechSupported() && <p className="text-[12px] text-warn mt-3 leading-relaxed">{t("meetings.speech_unsupported_hint")}</p>}
        </div>
      </div>
    );
  }

  const mine = s.myConsent === "granted";
  return (
    <div className="flex-1 flex flex-col min-w-0" data-testid="meeting-panel">
      {header}
      <div className="px-4 py-3 flex flex-col gap-2.5 shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
        <div className="flex flex-wrap gap-1.5" data-testid="meeting-participants">
          {m.participants.map((p) => (
            <span key={p.user_id} title={consentLabel(p.consent)} className="inline-flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-full text-[12px] bg-bg-3 text-fg">
              <Avatar user={{ display_name: p.display_name }} size={20} />{nameOf(p.user_id, p.display_name)}
              <span className={p.consent === "granted" ? "text-ok" : "text-fg-subtle"}>{p.consent === "granted" ? "✓" : p.consent === "declined" ? "✕" : "↩"}</span>
            </span>
          ))}
        </div>
        {mine ? (
          <div className="rounded-xl bg-bg-2/70 p-2.5 flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              {s.speech === "listening" ? <Mic size={15} className="text-ok shrink-0" /> : <MicOff size={15} className="text-fg-muted shrink-0" />}
              <div className="min-w-0 flex-1"><div className="text-[12.5px] font-medium text-fg-strong">{t("meetings.speech_label")}</div><div className="text-[12px] text-fg-muted truncate" data-testid="speech-status">{statusText(s.speech, s.speechDetail)}{muted && s.speech !== "off" ? ` · ${t("meetings.speech_muted")}` : ""}</div></div>
              <Switch checked={s.wantSpeech && speechSupported()} disabled={!speechSupported()} onChange={setWantSpeech} label={t("meetings.speech_label")} />
            </div>
            {!speechSupported() && <p className="text-[12px] text-warn leading-snug">{t("meetings.speech_unsupported_hint")}</p>}
            {speechSupported() && <p className="text-[11.5px] text-fg-subtle leading-snug flex gap-1.5"><Info size={12} className="mt-0.5 shrink-0" />{t("meetings.speech_privacy")}</p>}
          </div>
        ) : (
          <div className="rounded-xl bg-bg-2/70 p-2.5 flex items-center gap-2.5">
            <p className="text-[12.5px] text-fg-muted flex-1">{s.myConsent === null ? t("meetings.undecided") : t("meetings.not_in")}</p>
            <Button size="sm" loading={s.busy} onClick={() => giveConsent(true)} data-testid="panel-agree">{t("meetings.agree")}</Button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 flex flex-col gap-2" data-testid="meeting-feed" aria-live="polite" aria-label={t("meetings.feed")}>
        {s.feed.length === 0 && !s.interim && <p className="text-[12.5px] text-fg-subtle text-center my-auto">{mine ? t("meetings.feed_empty") : t("meetings.feed_empty_out")}</p>}
        {s.feed.map((f) => (
          <div key={f.id} className="text-[13px] leading-snug" data-testid="feed-seg">
            <span className="font-medium text-fg-strong">{f.mine ? t("meetings.you") : f.speaker}</span>{f.source === "note" && <Badge className="ml-1.5">{t("meetings.note")}</Badge>}
            <span className="text-fg"> {f.text}</span>
          </div>
        ))}
        {s.interim && <div className="text-[13px] text-fg-subtle italic" data-testid="feed-interim">{t("meetings.you")} … {s.interim}</div>}
        <div ref={feedEnd} />
      </div>

      <div className="p-3 flex flex-col gap-2 shrink-0" style={{ borderTop: "1px solid var(--separator)" }}>
        {mine && (
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const v = note.trim(); if (!v) return; setNote(""); await addNote(v); }}>
            <input className="field flex-1 min-w-0" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder={t("meetings.note_ph")} aria-label={t("meetings.note_ph")} data-testid="note-input" />
            <Button type="submit" kind="secondary" disabled={!note.trim() || s.busy} data-testid="note-send">{t("meetings.note_add")}</Button>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          {mine && <Button size="sm" kind="secondary" icon={<FileText size={14} />} onClick={() => setPaste(true)} data-testid="paste-open">{t("meetings.tr_title")}</Button>}
          {mine && <Button size="sm" kind="ghost" icon={<Trash2 size={14} />} onClick={async () => { if (await confirmDialog({ title: t("meetings.withdraw_title"), text: t("meetings.withdraw_text"), confirm: t("meetings.withdraw_do"), danger: true })) { await giveConsent(false, { deleteMine: true }); toast(t("meetings.withdrawn_toast"), { kind: "info" }); } }} data-testid="withdraw">{t("meetings.withdraw")}</Button>}
          {s.canEnd && <Button size="sm" kind="danger" loading={s.busy} icon={<Square size={13} />} onClick={async () => { if (await confirmDialog({ title: t("meetings.end_title"), text: t("meetings.end_text"), confirm: t("meetings.end_do") })) await endMeeting(); }} data-testid="meeting-end">{t("meetings.end")}</Button>}
        </div>
        {s.error && <div role="alert" className="text-[12px] text-danger">{s.error}</div>}
      </div>
      {paste && <TranscriptDialog meetingId={m.id} onClose={() => setPaste(false)} onDone={() => {}} />}
    </div>
  );
}

/** Nach dem Ende: Link zur Besprechungsseite (aus dem Banner/Toast). */
export function openMeetingPage(guildId: string, meetingId: string) {
  openTarget({ guildId, channelId: "hub:meetings", kind: "meeting", id: meetingId });
}
export { ExternalLink };
