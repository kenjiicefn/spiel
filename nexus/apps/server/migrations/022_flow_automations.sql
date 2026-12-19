-- Automationen (Modul „automations“): visueller Baukasten Auslöser → Bedingungen → Aktionen.
-- Eigene Tabellen mit Präfix flow_ (die ältere Tabelle `automations` gehört zu den Claude-Zeitplänen und bleibt unberührt).
CREATE TABLE IF NOT EXISTS flow_automations (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,   -- Aktionen laufen mit den Rechten dieser Person
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT false,
  trigger jsonb NOT NULL,
  conditions jsonb NOT NULL DEFAULT '{"mode":"all","rules":[]}'::jsonb,
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,                       -- Header-Werte versiegelt (lib/crypto seal)
  max_per_hour integer NOT NULL DEFAULT 60 CHECK (max_per_hour BETWEEN 1 AND 1000),
  webhook_token text,                                               -- versiegelt (seal), nur bei Auslöser „webhook“
  template_id text,
  paused_reason text,                                               -- warum automatisch pausiert (Besitzer ohne Recht, …)
  armed_at timestamptz NOT NULL DEFAULT now(),                      -- zeitbasierte Auslöser betrachten nur Ereignisse ab hier
  last_scheduled_at timestamptz,
  run_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  last_run_at timestamptz,
  last_status text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS flow_automations_guild_idx ON flow_automations (guild_id, created_at);
CREATE INDEX IF NOT EXISTS flow_automations_active_idx ON flow_automations (guild_id, (trigger->>'type')) WHERE enabled;

CREATE TABLE IF NOT EXISTS flow_runs (
  id text PRIMARY KEY,
  automation_id text NOT NULL REFERENCES flow_automations(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('ok', 'error', 'skipped', 'limited', 'blocked')),
  test boolean NOT NULL DEFAULT false,
  dry boolean NOT NULL DEFAULT false,
  trigger_type text NOT NULL,
  depth integer NOT NULL DEFAULT 0,
  event jsonb NOT NULL DEFAULT '{}'::jsonb,                         -- Ereignisdaten, Geheimnisse geschwärzt, gekürzt
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,                         -- [{ i, type, status, message, ms }]
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS flow_runs_automation_idx ON flow_runs (automation_id, started_at DESC);
CREATE INDEX IF NOT EXISTS flow_runs_rate_idx ON flow_runs (automation_id, started_at) WHERE NOT test;
