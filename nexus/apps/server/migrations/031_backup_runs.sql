-- Verlauf der Exporte/Sicherungen/Importe (nur Metadaten, keine Inhalte)
CREATE TABLE IF NOT EXISTS backup_runs (
  id text PRIMARY KEY,
  guild_id text REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL,            -- export | manual | auto | import
  status text NOT NULL,          -- running | ok | failed
  actor_id text,
  file text,
  bytes bigint,
  sha256 text,
  rows bigint,
  files int,
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS backup_runs_guild ON backup_runs (guild_id, started_at DESC);
