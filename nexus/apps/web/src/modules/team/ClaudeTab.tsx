// Team-Stand → Claude: was haben die Claude-Läufe der Person (und ihrer Agenten) zuletzt getan? Nur Art, Anzahl und Ergebnis – nie Prompts.
import { t } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { Sparkles, Lock, Bot, CheckCircle2, XCircle, ShieldAlert, GitBranch, AlertTriangle } from "lucide-react";
import { api } from "../../api";
import { Avatar, Badge, Button, Skeleton } from "../../components/ui";
import { rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { type ClaudeItem, type ClaudePerson, fmtClock, dayLabel } from "./standApi";

export function itemText(i: ClaudeItem): string {
  switch (i.kind) {
    case "run": return `${t(i.label === "automation" ? "teamstand.claude.run_automation" : "teamstand.claude.run_chat")} · ${t("teamstand.claude.actions", { count: i.count ?? 0 })}${i.detail ? ` · #${i.detail}` : ""}`;
    case "agent_run": return t("teamstand.claude.agent_run", { agent: i.agent ?? "?" });
    case "agent_tool": return `${i.agent ?? "?"}: ${i.label}${(i.count ?? 1) > 1 ? ` ×${i.count}` : ""}`;
    case "approval": return t("teamstand.claude.approval", { agent: i.agent ?? "?", what: i.label });
    case "blocked": return t("teamstand.claude.blocked", { agent: i.agent ?? "?" });
    default: return `${t(`teamstand.claude.work_${i.label}`)} · ${i.detail ?? ""}`;
  }
}
const ICON = { run: Sparkles, agent_run: Bot, agent_tool: Bot, approval: ShieldAlert, blocked: XCircle, handover: GitBranch } as const;

function Card({ p, i, onPrivacy }: { p: ClaudePerson; i: number; onPrivacy: () => void }) {
  const s = p.summary;
  return (
    <article {...rise(i)} className={`surface p-4 min-w-0 ${rise(i).className}`} data-person={p.name} aria-label={t("teamstand.claude.of", { name: p.name })}>
      <header className="flex items-center gap-3">
        <Avatar user={p} size={34} />
        <div className="min-w-0 flex-1"><div className="font-semibold text-fg-strong truncate">{p.name}{p.isMe && <span className="ml-2 align-middle"><Badge>{t("teamTaskWork.du")}</Badge></span>}</div>
          <div className="text-[12.5px] text-fg-muted">{p.shared ? (s?.runs || s?.agentActions ? t("teamstand.claude.summary", { runs: s?.runs ?? 0, actions: (s?.toolCalls ?? 0) + (s?.agentActions ?? 0) }) : t("teamstand.claude.nothing")) : t("teamstand.claude.not_shared")}</div></div>
        {!p.shared && <Lock size={15} className="text-fg-subtle" aria-label={t("teamstand.claude.not_shared")} />}
        {p.shared && (s?.failed ?? 0) > 0 && <Badge tone="warn"><AlertTriangle size={11} />{t("teamstand.claude.failed", { count: s!.failed })}</Badge>}
      </header>
      {p.isMe && !p.sharedByPerson && p.items.length > 0 && (
        <p className="mt-2 text-[12px] text-fg-subtle flex items-center gap-1.5"><Lock size={11} />{t("teamstand.claude.only_you")}<button type="button" className="text-brand underline" onClick={onPrivacy}>{t("teamstand.privacy.open")}</button></p>
      )}
      {p.shared && p.items.length > 0 && (
        <ul className="mt-3 space-y-1">
          {p.items.slice(0, 8).map((it) => {
            const Ic = ICON[it.kind] ?? Sparkles;
            return (
              <li key={it.id} className="flex items-center gap-2.5 text-[13px] min-h-7">
                <Ic size={14} className={it.ok ? "text-fg-muted shrink-0" : "text-danger shrink-0"} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-fg" title={itemText(it)}>{itemText(it)}</span>
                {it.ok ? <CheckCircle2 size={12} className="text-ok shrink-0" aria-label={t("teamstand.claude.ok")} /> : <XCircle size={12} className="text-danger shrink-0" aria-label={t("teamstand.claude.failed_short")} />}
                <time className="text-[11.5px] text-fg-subtle tabular-nums shrink-0" dateTime={it.at} title={dayLabel(it.at)}>{fmtClock(it.at)}</time>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

export default function ClaudeTab({ guild, onPrivacy }: { guild: any; onPrivacy: () => void }) {
  const gid = guild.id as string;
  const [range, setRange] = useState("today");
  const [data, setData] = useState<{ people: ClaudePerson[] } | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setData(await api(`/guilds/${gid}/team/claude?range=${range}`)); setErr(""); } catch (e: any) { setErr(e.message); }
  }, [gid, range]);
  useEffect(() => { setData(null); load(); }, [load]);
  useHubUpdates(gid, ["team", "agents", "tasks"], load);
  return (
    <section className="flex flex-col gap-4" aria-label={t("teamstand.tab.claude")} data-testid="team-claude">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <p className="text-[13px] text-fg-muted max-w-xl">{t("teamstand.claude.intro")}</p>
        <label className="block text-[12px] text-fg-muted"><span className="block mb-1">{t("teamstand.filter.range")}</span>
          <select className="field appearance-none pr-8 h-9" value={range} onChange={(e) => setRange(e.target.value)} aria-label={t("teamstand.filter.range")}>
            {["today", "yesterday", "week", "7d", "30d"].map((r) => <option key={r} value={r}>{t(`teamstand.range.${r}`)}</option>)}
          </select></label>
      </div>
      {!data && !err && <div className="grid gap-3 md:grid-cols-2" aria-busy="true">{[0, 1].map((i) => <Skeleton key={i} className="h-[150px] !rounded-2xl" />)}</div>}
      {err && !data && <div className="py-8 text-center text-[13.5px] text-fg-muted">{err}<div><Button kind="secondary" className="mt-3" onClick={load}>{t("chatCodePanel.nochmal_versuchen")}</Button></div></div>}
      {data && <div className="grid gap-3 md:grid-cols-2">{data.people.map((p, i) => <Card key={p.id} p={p} i={i} onPrivacy={onPrivacy} />)}</div>}
      <p className="text-[12px] text-fg-subtle flex items-start gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{t("teamstand.claude.never")}</p>
    </section>
  );
}
