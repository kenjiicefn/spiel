import { t } from "../i18n";
import { Crown, Sparkles, Bot } from "lucide-react";
import { useStore, type Guild } from "../store";
import { Avatar } from "./ui";
import { DisplayName, GuildTag, RoleIcon, nameplateBg } from "../premium";
import { Collapse } from "../design/motion";
import { useState } from "react";

export default function MemberList({ guild }: { guild: Guild }) {
  const { members, presence, openModal } = useStore();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const ms = members[guild.id] ?? [];
  const status = (m: any) => (m.is_bot ? "online" : presence[m.id] ?? m.status ?? "offline");
  const hoisted = guild.roles.filter((r) => r.hoist && !r.is_everyone).sort((a, b) => b.position - a.position);
  const groups: { name: string; color?: string; list: any[] }[] = [];
  const used = new Set<string>();
  const byName = (a: any, b: any) => (a.nick ?? a.display_name ?? "").localeCompare(b.nick ?? b.display_name ?? "", "de");
  for (const r of hoisted) {
    const list = ms.filter((m) => !used.has(m.id) && status(m) !== "offline" && m.role_ids?.includes(r.id)).sort(byName);
    list.forEach((m) => used.add(m.id));
    if (list.length) groups.push({ name: r.name, color: r.color, list });
  }
  const online = ms.filter((m) => !used.has(m.id) && status(m) !== "offline").sort(byName);
  if (online.length) groups.push({ name: "Online", list: online });
  const off = ms.filter((m) => status(m) === "offline").sort(byName);
  if (off.length) groups.push({ name: "Offline", list: off });
  const sorted = (m: any) => guild.roles.filter((r) => m.role_ids?.includes(r.id)).sort((a, b) => b.position - a.position);
  const topRole = (m: any) => sorted(m).find((r) => r.color !== "#99aab5");
  const iconRole = (m: any) => sorted(m).find((r: any) => r.icon) as any;

  return (
    <aside className="w-[244px] max-md:w-full max-md:h-full overflow-y-auto shrink-0 px-2 pb-4 pt-2" aria-label={t("guildSettings.mitglieder")}>
      <div className="md:hidden flex items-center gap-2 px-2 h-12 mb-1 text-[16px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)", borderBottom: "1px solid var(--separator)" }}>{t("guildSettings.mitglieder")} <span className="text-[12.5px] text-fg-subtle font-medium tabular-nums">{ms.length}</span></div>
      {!ms.length && (
        <div className="px-2 pt-4 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2.5"><div className="skeleton w-8 h-8 !rounded-full" /><div className="skeleton h-3 flex-1" style={{ maxWidth: 80 + ((i * 37) % 60) }} /></div>
          ))}
        </div>
      )}
      {groups.map((g) => (
        <section key={g.name} className="mt-2">
          <button onClick={() => setClosed({ ...closed, [g.name]: !closed[g.name] })}
            className="w-full flex items-center gap-1.5 px-2 h-8 section-label hover:text-fg transition-colors">
            {g.color && g.color !== "#99aab5" && <span className="w-2 h-2 rounded-full" style={{ background: g.color }} />}
            <span className="truncate">{g.name}</span>
            <span className="text-fg-subtle font-medium tabular-nums">{g.list.length}</span>
          </button>
          <Collapse open={!closed[g.name]}>
            <div className="stagger">
              {g.list.map((m, i) => {
                const st = status(m);
                const isClaude = m.id === "claude";
                return (
                  <div key={m.id} style={{ "--i": Math.min(i, 14), ...(m.nameplate ? { background: nameplateBg(m.nameplate) } : {}) } as any}
                    onClick={() => openModal("profile", { userId: m.id, guildId: guild.id })}
                    className="row-interactive group flex items-center px-2 h-11 max-md:h-[52px] cursor-pointer">
                    <div className={`flex items-center gap-2.5 flex-1 min-w-0 transition-opacity ${st === "offline" ? "opacity-80 group-hover:opacity-100" : ""}`}>
                    <Avatar user={{ ...m, avatar_url: m.guild_avatar_url ?? m.avatar_url }} size={32} status={st} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-medium flex items-center gap-1 text-fg">
                        <DisplayName user={m} role={topRole(m)} nick={m.nick} className="truncate" />
                        {iconRole(m) && <RoleIcon icon={iconRole(m).icon} size={14} />}
                        <GuildTag tag={m.guild_tag} />
                        {m.id === guild.owner_id && <span title={t("memberList.server_besitzer")} className="flex text-warn shrink-0"><Crown size={12} /></span>}
                      </div>
                      {isClaude ? <div className="text-[11.5px] text-fg-subtle truncate">{t("chatComposer.ki_teammitglied")}</div>
                        : (m.custom_status || m.status_emoji) && <div className="text-[11.5px] text-fg-subtle truncate">{m.status_emoji && <span className="mr-1">{m.status_emoji}</span>}{m.custom_status}</div>}
                    </div>
                    </div>
                    {m.is_bot && (
                      <span className={`shrink-0 inline-flex items-center gap-0.5 h-[18px] px-1.5 rounded-md text-[10.5px] font-semibold ${isClaude ? "text-claude" : "text-brand"}`}
                        style={{ background: isClaude ? "color-mix(in oklab, #d97757 16%, transparent)" : "color-mix(in oklab, var(--brand) 16%, transparent)" }}>
                        {isClaude ? <><Sparkles size={10} />{t("chatMessageItem.ki")}</> : <><Bot size={10} />Bot</>}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </Collapse>
        </section>
      ))}
    </aside>
  );
}
