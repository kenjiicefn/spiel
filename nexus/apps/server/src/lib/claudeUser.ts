import { sql } from "./db.js";

export const CLAUDE_ID = "claude";

export async function ensureClaudeUser() {
  await sql`INSERT INTO users (id, username, display_name, is_bot, accent_color, bio, avatar_url)
    VALUES (${CLAUDE_ID}, 'claude', 'Claude', true, '#d97757', 'KI-Mitarbeiter in deinem Workspace. Erwähne mich mit @Claude.', '/claude-avatar.svg')
    ON CONFLICT (id) DO NOTHING`;
}

export async function ensureClaudeMember(guildId: string) {
  await sql`INSERT INTO members (guild_id, user_id) VALUES (${guildId}, ${CLAUDE_ID}) ON CONFLICT DO NOTHING`;
}
