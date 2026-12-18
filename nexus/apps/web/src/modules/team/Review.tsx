// Team-Stand → Rückblick: Tages-/Wochenrückblick als Claude-Zusammenfassung mit Vorschau (nur über dein Abo, nichts nach außen ohne Freigabe)
// und Übergabe-Notizen („Das hat X heute gemacht / das ist offen“).
import { t, getLocale } from "../../i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CalendarRange, Sparkles, Loader2, Send, Trash2, Pencil, Copy, Check, RefreshCw, ClipboardList, Users, Lock, AlertTriangle, X } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Avatar, Badge, Button, Modal, Skeleton, Textarea, toast, confirmDialog } from "../../components/ui";
import { renderMarkdown } from "../../markdown";
import { playUi } from "../../design/sounds";
import { rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { type Digest, type Handover, fmtClock } from "./standApi";

const md = (s: string) => ({ __html: renderMarkdown(s) });

function rangeText(d: { from: string; to: string }) {
  const f = (x: string) => new Date(x).toLocaleDateString(getLocale(), { day: "numeric", month: "short" });
  const a = new Date(d.from), b = new Date(+new Date(d.to) - 1);
  return a.toDateString() === b.toDateString() ? f(d.from) : `${f(d.from)} – ${f(b.toISOString())}`;
}

/** Kanal wählen und ausdrücklich freigeben: erst dann wird irgendetwas gepostet. */
function PostDialog({ guild, text, busy, onPost, onClose }: { guild: any; text: string; busy: boolean; onPost: (channelId: string) => void; onClose: () => void }) {
  const chans = useMemo(() => (guild.channels ?? []).filter((c: any) => c.type === "text"), [guild]);
  const [cid, setCid] = useState<string>(chans[0]?.id ?? "");
  return (
    <Modal title={t("teamstand.review.post_title")} subtitle={t("teamstand.review.post_sub")} icon={<Send size={18} />} onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("teamstand.cancel")}</Button><Button kind="primary" icon={<Send size={14} />} loading={busy} disabled={!cid} onClick={() => onPost(cid)} data-testid="digest-post-confirm">{t("teamstand.review.post_confirm")}</Button></>}>
      <label className="block text-[12.5px] text-fg-muted mb-1" htmlFor="digest-channel">{t("teamstand.review.channel")}</label>
      <select id="digest-channel" className="field appearance-none pr-8 mb-3" value={cid} onChange={(e) => setCid(e.target.value)}>
        {chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
      </select>
      <div className="text-[12px] text-fg-subtle mb-1">{t("teamstand.review.post_preview")}</div>
      <div className="md surface p-3 text-[13px] max-h-56 overflow-auto" dangerouslySetInnerHTML={md(text)} />
      <p className="text-[12px] text-fg-muted mt-3 flex gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{t("teamstand.review.post_warn")}</p>
    </Modal>
  );
}

function DigestCard({ d, i, guild, reload }: { d: Digest; i: number; guild: any; reload: () => void }) {
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(d.text);
  const [busy, setBusy] = useState("");
  const [post, setPost] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!edit) setText(d.text); }, [d.text, edit]);
  const title = d.kind === "week" ? t("teamstand.review.week") : d.kind === "day" ? t("teamstand.review.day") : t("teamstand.review.handover");
  const run = async (what: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(what);
    try { await fn(); if (ok) toast(ok, { kind: "success" }); reload(); } catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy("");
  };
  const save = () => run("save", async () => { await api(`/team/digests/${d.id}`, { method: "PATCH", body: { text } }); setEdit(false); });
  const discard = async () => { if (await confirmDialog({ title: t("teamstand.review.discard_title"), text: t("teamstand.review.discard_text"), danger: true })) run("discard", () => api(`/team/digests/${d.id}`, { method: "DELETE" })); };
  const publish = async (channelId: string) => { setBusy("post"); try { await api(`/team/digests/${d.id}/post`, { body: { channelId } }); playUi("success"); toast(t("teamstand.review.posted"), { kind: "success" }); setPost(false); reload(); } catch (e: any) { toast(e.message, { kind: "error" }); } setBusy(""); };
  const copy = async () => { try { await navigator.clipboard.writeText(d.text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* egal */ } };
  const chan = (guild.channels ?? []).find((c: any) => c.id === d.channelId);
  return (
    <article {...rise(i)} className={`surface p-4 min-w-0 ${rise(i).className}`} data-digest={d.state} data-kind={d.kind} aria-label={`${title} ${rangeText(d)}`}>
      <header className="flex items-center gap-2.5 flex-wrap">
        <span className="font-semibold text-fg-strong">{title}</span>
        <span className="text-[12.5px] text-fg-muted">{rangeText(d)}</span>
        {d.state === "running" && <Badge tone="info"><Loader2 size={11} className="animate-spin" />{t("teamstand.review.running")}</Badge>}
        {d.state === "ready" && <Badge tone="brand">{t("teamstand.review.preview")}</Badge>}
        {d.state === "posted" && <Badge tone="ok"><Check size={11} />{t("teamstand.review.posted_in", { channel: chan?.name ?? "…" })}</Badge>}
        {d.state === "error" && <Badge tone="danger"><AlertTriangle size={11} />{t("teamstand.review.failed")}</Badge>}
        <span className="flex-1" />
        <time className="text-[11.5px] text-fg-subtle" dateTime={d.createdAt}>{fmtClock(d.createdAt)}</time>
      </header>
      {d.state === "running" && <div className="mt-3 space-y-2" aria-busy="true"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-2/3" /><p className="text-[12px] text-fg-subtle">{t("teamstand.review.running_hint")}</p></div>}
      {d.state === "error" && <p className="mt-2 text-[13px] text-danger" role="alert">{d.error}</p>}
      {(d.state === "ready" || d.state === "posted") && (
        edit
          ? <Textarea className="mt-3 min-h-[200px]" value={text} onChange={(e: any) => setText(e.target.value)} aria-label={t("teamstand.review.edit")} maxLength={8000} data-testid="digest-text" />
          : <div className="md mt-3 text-[13.5px] leading-relaxed" data-testid="digest-preview" dangerouslySetInnerHTML={md(d.text)} />
      )}
      {d.sources.length > 0 && d.state === "ready" && <p className="mt-2 text-[11.5px] text-fg-subtle">{t("teamstand.review.sources")}: {d.sources.map((s) => t(`teamstand.cat.${s}`)).join(", ")}</p>}
      <div className="mt-3 flex items-center gap-2 flex-wrap">
        {d.state === "ready" && !edit && (
          <>
            {d.kind !== "handover" && <Button kind="primary" size="sm" icon={<Send size={14} />} onClick={() => setPost(true)} data-testid="digest-post">{t("teamstand.review.post")}</Button>}
            <Button kind="secondary" size="sm" icon={<Pencil size={14} />} onClick={() => setEdit(true)}>{t("teamstand.review.edit")}</Button>
            <Button kind="ghost" size="sm" icon={copied ? <Check size={14} /> : <Copy size={14} />} onClick={copy}>{copied ? t("teamstand.review.copied") : t("teamstand.review.copy")}</Button>
          </>
        )}
        {d.state === "ready" && edit && (<><Button kind="primary" size="sm" loading={busy === "save"} onClick={save}>{t("teamstand.review.save")}</Button><Button kind="ghost" size="sm" onClick={() => { setEdit(false); setText(d.text); }}>{t("teamstand.cancel")}</Button></>)}
        {(d.state === "ready" || d.state === "error" || d.state === "running" || d.state === "posted") && <Button kind="ghost" size="sm" icon={<Trash2 size={14} />} loading={busy === "discard"} onClick={discard}>{d.state === "running" ? t("teamstand.review.cancel_run") : t("teamstand.review.discard")}</Button>}
      </div>
      {post && <PostDialog guild={guild} text={d.text} busy={busy === "post"} onPost={publish} onClose={() => setPost(false)} />}
    </article>
  );
}

/** Übergabe-Notiz schreiben: Entwurf aus deinen eigenen Daten, optional von Claude umformulieren lassen (Vorschau, nichts automatisch). */
function HandoverDialog({ guild, onClose, onSaved }: { guild: any; onClose: () => void; onSaved: () => void }) {
  const gid = guild.id as string;
  const me = useStore((s) => s.me);
  const members = useStore((s) => s.members[gid]) ?? [];
  const [text, setText] = useState("");
  const [facts, setFacts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [recipient, setRecipient] = useState("");
  const [channel, setChannel] = useState("");
  const [busy, setBusy] = useState(false);
  const [claude, setClaude] = useState<{ id: string; state: string; text: string; error: string | null } | null>(null);
  const chans = useMemo(() => (guild.channels ?? []).filter((c: any) => c.type === "text"), [guild]);
  useEffect(() => { api<any>(`/guilds/${gid}/team/handover/draft?lang=${getLocale().startsWith("en") ? "en" : "de"}`).then((d) => { setText(d.text); setFacts(d.facts); }).catch((e) => toast(e.message, { kind: "error" })).finally(() => setLoading(false)); }, [gid]);
  // Claude formuliert um – Ergebnis nur als Vorschau, übernommen wird per Klick
  useEffect(() => {
    if (!claude || claude.state !== "running") return;
    const tm = setInterval(async () => { try { const d = await api<Digest>(`/team/digests/${claude.id}`); if (d.state !== "running") setClaude({ id: d.id, state: d.state, text: d.text, error: d.error }); } catch { /* weiter */ } }, 1200);
    return () => clearInterval(tm);
  }, [claude]);
  const ask = async () => {
    try { const d = await api<Digest>(`/guilds/${gid}/team/digests`, { body: { kind: "handover" } }); setClaude({ id: d.id, state: d.state, text: d.text, error: d.error }); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const save = async () => {
    setBusy(true);
    try { await api(`/guilds/${gid}/team/handovers`, { body: { text, recipientId: recipient || null, channelId: channel || null } }); playUi("success"); toast(t("teamstand.handover.saved"), { kind: "success" }); onSaved(); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy(false);
  };
  return (
    <Modal title={t("teamstand.handover.title")} subtitle={t("teamstand.handover.sub")} icon={<ClipboardList size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("teamstand.cancel")}</Button><Button kind="primary" icon={<Send size={14} />} loading={busy} disabled={!text.trim() || loading} onClick={save} data-testid="handover-save">{recipient ? t("teamstand.handover.send_person") : t("teamstand.handover.send_team")}</Button></>}>
      {loading ? <Skeleton className="h-48 !rounded-xl" /> : (
        <div className="space-y-3">
          {facts && <p className="text-[12.5px] text-fg-muted">{t("teamstand.handover.facts", { done: facts.done + facts.other, running: facts.inProgress, open: facts.open })}</p>}
          <Textarea className="min-h-[240px] font-mono text-[12.5px]" value={text} onChange={(e: any) => setText(e.target.value)} aria-label={t("teamstand.handover.title")} maxLength={6000} data-testid="handover-text" />
          <div className="rounded-xl p-3 border border-[var(--separator)]">
            <div className="flex items-center gap-2 flex-wrap">
              <Button kind="secondary" size="sm" icon={<Sparkles size={14} />} onClick={ask} disabled={claude?.state === "running"} data-testid="handover-claude">{t("teamstand.handover.claude")}</Button>
              <span className="text-[12px] text-fg-subtle">{t("teamstand.handover.claude_hint")}</span>
            </div>
            {claude?.state === "running" && <p className="mt-2 text-[12.5px] text-fg-muted inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" />{t("teamstand.review.running")}</p>}
            {claude?.state === "error" && <p className="mt-2 text-[12.5px] text-danger" role="alert">{claude.error}</p>}
            {claude?.state === "ready" && (
              <div className="mt-2">
                <div className="md surface p-3 text-[13px] max-h-48 overflow-auto" dangerouslySetInnerHTML={md(claude.text)} />
                <div className="mt-2 flex gap-2"><Button size="sm" kind="primary" onClick={() => { setText(claude.text); setClaude(null); }} data-testid="handover-take">{t("teamstand.handover.take")}</Button><Button size="sm" kind="ghost" icon={<X size={13} />} onClick={() => setClaude(null)}>{t("teamstand.review.discard")}</Button></div>
              </div>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[12.5px] text-fg-muted">{t("teamstand.handover.to")}
              <select className="field appearance-none pr-8 mt-1" value={recipient} onChange={(e) => setRecipient(e.target.value)} data-testid="handover-to">
                <option value="">{t("teamstand.handover.to_team")}</option>
                {members.filter((m: any) => m.id !== me?.id && !m.is_bot).map((m: any) => <option key={m.id} value={m.id}>{m.nick || m.display_name}</option>)}
              </select></label>
            <label className="block text-[12.5px] text-fg-muted">{t("teamstand.handover.channel")}
              <select className="field appearance-none pr-8 mt-1" value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="">{t("teamstand.handover.no_channel")}</option>
                {chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select></label>
          </div>
          <p className="text-[12px] text-fg-subtle flex gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{channel ? t("teamstand.handover.warn_channel") : recipient ? t("teamstand.handover.warn_person") : t("teamstand.handover.warn_team")}</p>
        </div>
      )}
    </Modal>
  );
}

export default function Review({ guild, openHandover, onHandoverOpened }: { guild: any; openHandover?: boolean; onHandoverOpened?: () => void }) {
  const gid = guild.id as string;
  const [digests, setDigests] = useState<Digest[] | null>(null);
  const [notes, setNotes] = useState<Handover[] | null>(null);
  const [err, setErr] = useState("");
  const [starting, setStarting] = useState("");
  const [hand, setHand] = useState(false);
  const load = useCallback(async () => {
    try {
      const [d, h] = await Promise.all([api<Digest[]>(`/guilds/${gid}/team/digests`), api<Handover[]>(`/guilds/${gid}/team/handovers`)]);
      setDigests(d); setNotes(h); setErr("");
    } catch (e: any) { setErr(e.message); }
  }, [gid]);
  useEffect(() => { load(); }, [load]);
  useHubUpdates(gid, ["team"], load);
  useEffect(() => { if (openHandover) { setHand(true); onHandoverOpened?.(); } }, [openHandover, onHandoverOpened]);
  // laufende Rückblicke beobachten
  const running = digests?.some((d) => d.state === "running");
  useEffect(() => { if (!running) return; const tm = setInterval(load, 1500); return () => clearInterval(tm); }, [running, load]);

  const start = async (kind: "day" | "week") => {
    setStarting(kind);
    try { await api(`/guilds/${gid}/team/digests`, { body: { kind } }); playUi("tap"); await load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    setStarting("");
  };
  const del = async (h: Handover) => { if (!(await confirmDialog({ title: t("teamstand.handover.delete_title"), text: t("teamstand.handover.delete_text"), danger: true }))) return; try { await api(`/team/handovers/${h.id}`, { method: "DELETE" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); } };

  return (
    <section className="flex flex-col gap-6" aria-label={t("teamstand.tab.review")} data-testid="team-review">
      <div>
        <h2 className="text-[15px] font-semibold text-fg-strong">{t("teamstand.review.title")}</h2>
        <p className="text-[13px] text-fg-muted mt-1 max-w-2xl">{t("teamstand.review.intro")}</p>
        <div className="mt-3 flex gap-2 flex-wrap">
          <Button kind="primary" icon={<CalendarDays size={15} />} loading={starting === "day"} onClick={() => start("day")} data-testid="digest-day">{t("teamstand.review.make_day")}</Button>
          <Button kind="secondary" icon={<CalendarRange size={15} />} loading={starting === "week"} onClick={() => start("week")} data-testid="digest-week">{t("teamstand.review.make_week")}</Button>
          <Button kind="ghost" icon={<RefreshCw size={14} />} onClick={load} aria-label={t("insights.aktualisieren")}>{t("insights.aktualisieren")}</Button>
        </div>
        <p className="text-[12px] text-fg-subtle mt-2 flex items-start gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{t("teamstand.review.safety")}</p>
      </div>
      {!digests && !err && <Skeleton className="h-28 !rounded-2xl" />}
      {err && !digests && <p className="text-[13.5px] text-fg-muted">{err}</p>}
      {digests && digests.length > 0 && <div className="space-y-3">{digests.map((d, i) => <DigestCard key={d.id} d={d} i={i} guild={guild} reload={load} />)}</div>}

      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-[15px] font-semibold text-fg-strong flex-1">{t("teamstand.handover.heading")}</h2>
          <Button kind="secondary" icon={<ClipboardList size={15} />} onClick={() => setHand(true)} data-testid="handover-new">{t("teamstand.handover.write")}</Button>
        </div>
        <p className="text-[13px] text-fg-muted mt-1 max-w-2xl">{t("teamstand.handover.intro")}</p>
        <div className="mt-3 space-y-3">
          {notes && notes.length === 0 && <div className="surface p-5 text-center text-[13px] text-fg-muted">{t("teamstand.handover.empty")}</div>}
          {notes?.map((h, i) => (
            <article key={h.id} {...rise(i)} className={`surface p-4 ${rise(i).className}`} data-handover={h.id}>
              <header className="flex items-center gap-2.5 flex-wrap">
                <Avatar user={{ display_name: h.author.name }} size={26} />
                <span className="font-semibold text-fg-strong">{h.author.name}</span>
                <span className="text-[12.5px] text-fg-muted">{new Date(h.day + "T12:00:00").toLocaleDateString(getLocale(), { weekday: "short", day: "numeric", month: "short" })}</span>
                {h.recipient ? <Badge tone="info"><Users size={11} />{t("teamstand.handover.for", { name: h.recipient.name })}</Badge> : <Badge>{t("teamstand.handover.to_team")}</Badge>}
                <span className="flex-1" />
                {h.mine && <button type="button" className="text-fg-subtle hover:text-danger min-h-8 px-1" onClick={() => del(h)} aria-label={t("teamstand.review.discard")}><Trash2 size={14} /></button>}
              </header>
              <div className="md mt-2 text-[13.5px] leading-relaxed" dangerouslySetInnerHTML={md(h.text)} />
            </article>
          ))}
        </div>
      </div>
      {hand && <HandoverDialog guild={guild} onClose={() => setHand(false)} onSaved={load} />}
    </section>
  );
}
