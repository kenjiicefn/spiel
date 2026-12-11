-- Nitro-Funktionen: Profil-Stile, Effekte, Namensschilder, Server-Tags, Rollen-Stile, Eintrittssounds
ALTER TABLE users ADD COLUMN IF NOT EXISTS name_style jsonb NOT NULL DEFAULT '{}'::jsonb;   -- {font, effect, colors:[a,b]}
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_effect text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS nameplate text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pronouns text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS status_emoji text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS tag_guild_id text REFERENCES guilds(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS entrance_sound_id text REFERENCES sounds(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS prefs jsonb NOT NULL DEFAULT '{}'::jsonb;        -- notifySound, appIcon, customTheme, ...

ALTER TABLE members ADD COLUMN IF NOT EXISTS guild_banner_url text;

ALTER TABLE roles ADD COLUMN IF NOT EXISTS color2 text;
ALTER TABLE roles ADD COLUMN IF NOT EXISTS style text NOT NULL DEFAULT 'solid';   -- solid | gradient | holographic
ALTER TABLE roles ADD COLUMN IF NOT EXISTS icon text;                             -- Emoji oder Bild-URL

ALTER TABLE guilds ADD COLUMN IF NOT EXISTS splash_url text;                      -- Einladungs-Hintergrund
ALTER TABLE guilds ADD COLUMN IF NOT EXISTS tag text;                             -- Server-Tag (2–4 Zeichen)
ALTER TABLE guilds ADD COLUMN IF NOT EXISTS tag_badge text;                       -- Emoji neben dem Tag
ALTER TABLE guilds ADD COLUMN IF NOT EXISTS audio_bitrate int NOT NULL DEFAULT 384000;

-- Statistiken
CREATE TABLE IF NOT EXISTS voice_sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_id text NOT NULL,
  guild_id text REFERENCES guilds(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  streamed boolean NOT NULL DEFAULT false,
  video boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS voice_sessions_guild ON voice_sessions(guild_id, started_at);
CREATE INDEX IF NOT EXISTS voice_sessions_user ON voice_sessions(user_id, started_at);
-- Nach einem Neustart offene Sitzungen schließen
UPDATE voice_sessions SET ended_at = started_at WHERE ended_at IS NULL;

CREATE TABLE IF NOT EXISTS member_events (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  kind text NOT NULL,          -- join | leave
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS member_events_guild ON member_events(guild_id, at);
INSERT INTO member_events (guild_id, user_id, kind, at)
  SELECT guild_id, user_id, 'join', joined_at FROM members
  WHERE NOT EXISTS (SELECT 1 FROM member_events e WHERE e.guild_id = members.guild_id AND e.user_id = members.user_id);

CREATE TABLE IF NOT EXISTS agent_runs (
  id text PRIMARY KEY,
  guild_id text REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text,
  user_id text,
  trigger text NOT NULL DEFAULT 'chat',     -- chat | automation
  model text,
  turns int NOT NULL DEFAULT 0,
  tool_calls int NOT NULL DEFAULT 0,
  input_tokens bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  cache_read_tokens bigint NOT NULL DEFAULT 0,
  cache_write_tokens bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'running',   -- running | ok | error | refused | unconfigured
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS agent_runs_guild ON agent_runs(guild_id, started_at);

CREATE INDEX IF NOT EXISTS messages_author ON messages(author_id, created_at);
CREATE INDEX IF NOT EXISTS db_history_row ON db_history(row_id, at);

CREATE OR REPLACE FUNCTION nexus_member_event() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO member_events (guild_id, user_id, kind) VALUES (NEW.guild_id, NEW.user_id, 'join');
    RETURN NEW;
  ELSE
    -- Beim Löschen des ganzen Servers keine Austritte protokollieren
    IF EXISTS (SELECT 1 FROM guilds WHERE id = OLD.guild_id) THEN
      INSERT INTO member_events (guild_id, user_id, kind) VALUES (OLD.guild_id, OLD.user_id, 'leave');
    END IF;
    RETURN OLD;
  END IF;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS members_events ON members;
CREATE TRIGGER members_events AFTER INSERT OR DELETE ON members FOR EACH ROW EXECUTE FUNCTION nexus_member_event();
