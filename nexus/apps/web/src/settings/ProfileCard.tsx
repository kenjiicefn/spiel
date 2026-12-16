// Profilkarte: Banner, großer Avatar, Badges, Name, Status, Über mich. Genutzt im Profil-Dialog und als Vorschau in den Einstellungen.
import { t as tr } from "../i18n";
import type { ReactNode } from "react";
import { Avatar, Tooltip } from "../components/ui";
import { DisplayName, GuildTag, ProfileEffect } from "../premium";

export function ProfileCard({ user, banner, accent, theme, effect, status, badges = [], nick, role, pronouns, children, footer, compact }: {
  user: any; banner?: string | null; accent?: string | null; theme?: { primary?: string; secondary?: string } | null; effect?: string | null; status?: string;
  badges?: [string, string][]; nick?: string | null; role?: any; pronouns?: string | null; children?: ReactNode; footer?: ReactNode; compact?: boolean;
}) {
  const ring = theme?.primary ? `linear-gradient(160deg, ${theme.primary}, ${theme.secondary || theme.primary})` : null;
  const bannerBg = banner ? `url(${banner}) center/cover` : `linear-gradient(135deg, ${accent || "var(--brand)"}, color-mix(in oklab, ${accent || "var(--brand)"} 55%, #000))`;
  const av = compact ? 76 : 88;
  return (
    <div className="relative rounded-[20px] overflow-hidden" style={{ background: ring ?? "transparent", padding: ring ? 3 : 0, boxShadow: "var(--shadow-3)" }}>
      <div className="relative rounded-[18px] overflow-hidden glass-strong" style={{ boxShadow: "none", border: ring ? "0" : undefined }}>
        <ProfileEffect effect={effect} />
        <div className={compact ? "h-[88px]" : "h-[112px]"} style={{ background: bannerBg }} />
        <div className="px-4 flex items-end justify-between" style={{ marginTop: -av / 2 - 6 }}>
          <div className="rounded-full p-[5px]" style={{ background: "var(--glass-strong)" }}>
            <Avatar user={user} size={av} status={status} />
          </div>
          {badges.length > 0 && (
            <div className="flex gap-0.5 glass-subtle rounded-xl px-1.5 py-1 mb-1">
              {badges.map(([i, t]) => <Tooltip key={t} label={t}><span className="w-6 h-6 flex items-center justify-center text-[15px] cursor-default">{i}</span></Tooltip>)}
            </div>
          )}
        </div>
        <div className="px-4 pt-2 pb-4">
          <div className="text-[19px] font-semibold text-fg-strong tracking-tight flex items-center gap-1.5 flex-wrap" style={{ fontFamily: "var(--font-display)" }}>
            <DisplayName user={user} role={role} nick={nick} />
            <GuildTag tag={user?.guild_tag} />
            {user?.is_bot && <span className="text-[10.5px] font-semibold bg-claude text-white rounded-md px-1.5 py-0.5">{tr("chatMessageItem.ki")}</span>}
          </div>
          <div className="text-[12.5px] text-fg-muted">{user?.username}{pronouns && <> · {pronouns}</>}</div>
          {(user?.custom_status || user?.status_emoji) && <div className="text-[13px] text-fg mt-2">{user.status_emoji && <span className="mr-1">{user.status_emoji}</span>}{user.custom_status}</div>}
          {children}
          {footer && <div className="mt-4">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

/** Abschnitt innerhalb der Profilkarte. */
export function ProfileSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="section-label text-[11.5px] mb-1">{title}</div>
      <div className="text-[13px] text-fg">{children}</div>
    </div>
  );
}
