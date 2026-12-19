-- Automatische Sicherung pro Server (Gilde): Zeitplan, Aufbewahrung, Ziel, letzter Lauf
CREATE TABLE IF NOT EXISTS backup_settings (
  guild_id text PRIMARY KEY REFERENCES guilds(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  frequency text NOT NULL DEFAULT 'daily',
  hour int NOT NULL DEFAULT 3,
  weekday int NOT NULL DEFAULT 1,
  keep int NOT NULL DEFAULT 7,
  dir text,
  next_run_at timestamptz,
  last_run_at timestamptz,
  last_status text,
  last_error text,
  last_file text,
  last_bytes bigint,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS backup_settings_due ON backup_settings (next_run_at) WHERE enabled;
