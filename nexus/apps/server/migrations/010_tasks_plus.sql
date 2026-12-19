-- Aufgaben+: Wiederholungen, Abhängigkeiten, Label-Farben, Zeiterfassung, Vorlagen, gespeicherte Ansichten, Regeln
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS recurrence jsonb;

-- „blockiert von“: task_id kann erst sinnvoll starten, wenn blocked_by erledigt ist
CREATE TABLE IF NOT EXISTS task_deps (
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  blocked_by text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, blocked_by),
  CHECK (task_id <> blocked_by)
);
CREATE INDEX IF NOT EXISTS task_deps_blocker_idx ON task_deps (blocked_by);

-- Farben für Labels (die Namen selbst stehen weiter in tasks.labels)
CREATE TABLE IF NOT EXISTS task_labels (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#6865f5',
  PRIMARY KEY (guild_id, name)
);

-- gebuchte Zeit
CREATE TABLE IF NOT EXISTS task_time (
  id text PRIMARY KEY,
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  minutes integer NOT NULL CHECK (minutes > 0 AND minutes <= 100000),
  day date NOT NULL DEFAULT CURRENT_DATE,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_time_task_idx ON task_time (task_id, day);

-- Vorlagen für Aufgaben und Projekte (data = JSON)
CREATE TABLE IF NOT EXISTS task_templates (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('task', 'project')),
  name text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_templates_guild_idx ON task_templates (guild_id, kind);

-- gespeicherte Ansichten pro Person
CREATE TABLE IF NOT EXISTS task_views (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  filter jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_views_user_idx ON task_views (guild_id, user_id);

-- Regeln: „wenn Status X, dann …“
CREATE TABLE IF NOT EXISTS task_rules (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  project_id text REFERENCES projects(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  trigger_status text NOT NULL CHECK (trigger_status IN ('backlog', 'todo', 'in_progress', 'review', 'done', 'canceled')),
  action jsonb NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_rules_guild_idx ON task_rules (guild_id, trigger_status);
