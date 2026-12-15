-- Team-Arbeit: Verknüpfung Aufgabe <-> Person <-> Code-Kanal/Branch. Nur Metadaten (Dateinamen, Commit-Kennung), nie Diff-Inhalte oder Tokens.
CREATE TABLE IF NOT EXISTS task_work (
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text REFERENCES channels(id) ON DELETE SET NULL,   -- Code-Kanal der Person (leer: kein eigener Kanal, Stand wird gemeldet)
  branch text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'handed_over' CHECK (state IN ('handed_over', 'working', 'finished', 'released')),
  source text NOT NULL DEFAULT 'clone' CHECK (source IN ('clone', 'report')),   -- clone: der Server liest den Klon; report: Stand wird gemeldet
  started_at timestamptz NOT NULL DEFAULT now(),
  last_commit text,
  last_commit_subject text,
  files_changed jsonb NOT NULL DEFAULT '[]',
  claude_running boolean NOT NULL DEFAULT false,                 -- nur für source = report; bei clone live aus dem Laufzeitstand
  finished_commit text,
  finished_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id)
);
CREATE INDEX IF NOT EXISTS task_work_guild_idx ON task_work (guild_id, state);
CREATE INDEX IF NOT EXISTS task_work_user_idx ON task_work (user_id, state);
