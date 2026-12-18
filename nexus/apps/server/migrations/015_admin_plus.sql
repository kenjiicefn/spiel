-- Admin Plus: Claude-Notizen (Gedächtnis/Anweisungen), geplante Claude-Aufgaben, Auto-Mod, 2FA-Wiederherstellungscodes,
-- API-Token mit Rechten, Einladungs-Notizen, Benutzernamen-Änderung.

-- Gedächtnis ("memory") und Anweisungen ("instruction") für Claude, pro Server (channel_id NULL) oder Kanal
CREATE TABLE IF NOT EXISTS claude_notes (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text REFERENCES channels(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('memory', 'instruction')),
  text text NOT NULL,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS claude_notes_scope ON claude_notes(guild_id, channel_id);

-- Geplante Claude-Aufgaben: laufen immer mit dem Abo der Person, die sie angelegt hat (owner_id)
CREATE TABLE IF NOT EXISTS claude_schedules (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  prompt text NOT NULL,
  days int[] NOT NULL DEFAULT '{1,2,3,4,5,6,7}',   -- ISO: 1 = Montag … 7 = Sonntag
  time text NOT NULL,                              -- HH:MM in tz
  tz text NOT NULL DEFAULT 'Europe/Berlin',
  enabled boolean NOT NULL DEFAULT true,
  last_run_at timestamptz,
  last_status text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Auto-Mod-Regeln
CREATE TABLE IF NOT EXISTS automod_rules (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('words', 'links', 'spam', 'mentions')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  action text NOT NULL DEFAULT 'block' CHECK (action IN ('block', 'timeout')),
  timeout_minutes int NOT NULL DEFAULT 10,
  enabled boolean NOT NULL DEFAULT true,
  hits int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS automod_guild ON automod_rules(guild_id);

-- 2FA-Wiederherstellungscodes (nur Hash)
CREATE TABLE IF NOT EXISTS totp_recovery_codes (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  used_at timestamptz,
  PRIMARY KEY (user_id, code_hash)
);

-- API-Token: Rechte und Ablauf
ALTER TABLE api_tokens ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'full';
ALTER TABLE api_tokens ADD COLUMN IF NOT EXISTS expires_at timestamptz;

ALTER TABLE users ADD COLUMN IF NOT EXISTS username_changed_at timestamptz;
ALTER TABLE invites ADD COLUMN IF NOT EXISTS note text;
CREATE INDEX IF NOT EXISTS audit_guild_action ON audit_log(guild_id, action, id DESC);
