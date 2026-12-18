-- Team-Rückblicke (Tag/Woche) als Claude-Zusammenfassung mit Vorschau, und Übergabe-Notizen.
-- Ein Rückblick gehört der Person, die ihn auslöst (läuft nur über deren Claude-Abo) und ist bis zur Freigabe nur für sie sichtbar.
CREATE TABLE IF NOT EXISTS team_digests (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  created_by text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('day', 'week', 'handover')),
  period_from timestamptz NOT NULL,
  period_to timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'running' CHECK (state IN ('running', 'ready', 'error', 'posted', 'discarded')),
  text text NOT NULL DEFAULT '',
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,       -- welche Bereiche eingeflossen sind (nur Namen/Zahlen)
  error text,
  run_id text,
  channel_id text,
  posted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS team_digests_user ON team_digests (guild_id, created_by, created_at DESC);

CREATE TABLE IF NOT EXISTS team_handovers (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id text REFERENCES users(id) ON DELETE CASCADE,   -- leer = für das ganze Team sichtbar
  day date NOT NULL,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS team_handovers_guild ON team_handovers (guild_id, created_at DESC);
