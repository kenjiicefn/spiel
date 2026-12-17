-- Claude-Agenten pro Abteilung: benannte Agenten mit Rolle, Werkzeugrechten, Kanalzuordnung und Freigabepflicht.
-- Jeder Agent hat einen Bot-Nutzer (users.is_bot), damit er im Chat wie ein Mitglied mit Name und Avatar auftritt.
CREATE TABLE IF NOT EXISTS agents (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',            -- kurze Beschreibung, für alle Mitglieder sichtbar
  role_prompt text NOT NULL DEFAULT '',            -- System-Anweisungen (Rolle), nur für Admins sichtbar
  color text NOT NULL DEFAULT '#d97757',
  emoji text NOT NULL DEFAULT '',
  access jsonb NOT NULL DEFAULT '{}'::jsonb,       -- { "<bereich>": "read" | "write" }
  denied_tools text[] NOT NULL DEFAULT '{}',       -- einzeln abgewählte Werkzeuge
  require_approval boolean NOT NULL DEFAULT true,  -- Außenwirkung (Mails, Posts, Nachrichten in andere Kanäle …) nur nach Freigabe
  memory_enabled boolean NOT NULL DEFAULT true,
  memory_limit integer NOT NULL DEFAULT 6000 CHECK (memory_limit BETWEEN 500 AND 20000),
  enabled boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS agents_guild_name ON agents (guild_id, lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS agents_user ON agents (user_id);

CREATE TABLE IF NOT EXISTS agent_channels (
  agent_id text NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'mention' CHECK (mode IN ('mention','auto')),
  PRIMARY KEY (agent_id, channel_id)
);
CREATE INDEX IF NOT EXISTS agent_channels_channel ON agent_channels (channel_id);
