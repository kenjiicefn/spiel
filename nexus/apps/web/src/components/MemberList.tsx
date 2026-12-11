import { useStore, type Guild } from "../store";
import { Avatar } from "./ui";

export default function MemberList({ guild }: { guild: Guild }) {
  const { members, presence, openModal } = useStore();
  const ms = members[guild.id] ?? [];
  const status = (m: any) => (m.is_bot ? "online" : presence[m.id] ?? m.status ?? "offline");
  const hoisted = guild.roles.filter((r) => r.hoist && !r.is_everyone).sort((a, b) => b.position - a.position);
  const groups: { name: string; color?: string; list: any[] }[] = [];
  const used = new Set<string>();
  for (const r of hoisted) {
    const list = ms.filter((m) => !used.has(m.id) && status(m) !== "offline" && m.role_ids?.includes(r.id));
    list.forEach((m) => used.add(m.id));
    if (list.length) groups.push({ name: r.name, color: r.color, list });
  }
  const online = ms.filter((m) => !used.has(m.id) && status(m) !== "offline");
  if (online.length) groups.push({ name: "Online", list: online });
  const off = ms.filter((m) => status(m) === "offline");
  if (off.length) groups.push({ name: "Offline", list: off });
  const color = (m: any) => guild.roles.filter((r) => m.role_ids?.includes(r.id) && r.color !== "#99aab5").sort((a, b) => b.position - a.position)[0]?.color;
  return (
    <aside className="w-60 bg-bg-1 overflow-y-auto shrink-0 px-2 pb-4">
      {groups.map((g) => (
        <div key={g.name}>
          <div className="text-xs font-semibold uppercase text-fg-muted px-2 pt-6 pb-1">{g.name} — {g.list.length}</div>
          {g.list.map((m) => (
            <div key={m.id} onClick={() => openModal("profile", { userId: m.id, guildId: guild.id })}
              className={`flex items-center gap-3 px-2 py-1.5 rounded hover:bg-bg-hover cursor-pointer ${status(m) === "offline" ? "opacity-40" : ""}`}>
              <Avatar user={{ ...m, avatar_url: m.guild_avatar_url ?? m.avatar_url }} size={32} status={status(m)} />
              <div className="min-w-0">
                <div className="truncate font-medium flex items-center gap-1" style={{ color: color(m) }}>
                  {m.nick ?? m.display_name}
                  {m.is_bot && <span className={`text-[10px] px-1 rounded text-white ${m.id === "claude" ? "bg-claude" : "bg-brand"}`}>{m.id === "claude" ? "KI" : "BOT"}</span>}
                  {m.id === guild.owner_id && <span title="Server-Besitzer">👑</span>}
                </div>
                {m.custom_status && <div className="text-xs text-fg-muted truncate">{m.custom_status}</div>}
              </div>
            </div>
          ))}
        </div>
      ))}
    </aside>
  );
}
