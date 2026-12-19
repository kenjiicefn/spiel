-- Gedächtnis (Notizen), Aktionslog und Auswahl des Agenten im Claude-Kanal.
CREATE TABLE IF NOT EXISTS agent_memory (
  id text PRIMARY KEY,
  agent_id text NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  text text NOT NULL,
  source_channel_id text REFERENCES channels(id) ON DELETE SET NULL,  -- woher die Notiz stammt (Sichtbarkeit für Nicht-Admins)
  created_by text REFERENCES users(id) ON DELETE SET NULL,            -- Person, in deren Auftrag/Abo die Notiz entstand
  by_agent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_memory_agent ON agent_memory (agent_id, created_at);

CREATE TABLE IF NOT EXISTS agent_log (
  id text PRIMARY KEY,
  agent_id text NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  run_id text,
  user_id text,                       -- Auslöser
  channel_id text,
  kind text NOT NULL CHECK (kind IN ('run','tool','memory','approval','blocked')),
  tool text,
  ok boolean NOT NULL DEFAULT true,
  summary text NOT NULL DEFAULT '',
  approval_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_log_agent ON agent_log (agent_id, created_at DESC);

CREATE TABLE IF NOT EXISTS agent_picks (
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  agent_id text NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  PRIMARY KEY (channel_id, user_id)
);
