-- Aufgaben & Projekte (Modul „tasks“) + Grundlage für das Dashboard „Heute“
CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#6865f5',
  icon text,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  position double precision NOT NULL DEFAULT 0,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projects_guild_idx ON projects (guild_id, status);

-- fortlaufende Aufgabennummer pro Server (für Kürzel wie „NX-12“)
CREATE TABLE IF NOT EXISTS task_counters (
  guild_id text PRIMARY KEY REFERENCES guilds(id) ON DELETE CASCADE,
  last_number integer NOT NULL DEFAULT 0,
  prefix text NOT NULL DEFAULT 'NX'
);

CREATE TABLE IF NOT EXISTS tasks (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  project_id text REFERENCES projects(id) ON DELETE SET NULL,
  number integer NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('backlog', 'todo', 'in_progress', 'review', 'done', 'canceled')),
  priority smallint NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 4),
  assignee_id text REFERENCES users(id) ON DELETE SET NULL,
  due_date date,
  start_date date,
  estimate_minutes integer,
  labels text[] NOT NULL DEFAULT '{}',
  parent_id text REFERENCES tasks(id) ON DELETE CASCADE,
  position double precision NOT NULL DEFAULT 0,
  link_type text,
  link_id text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (guild_id, number)
);
CREATE INDEX IF NOT EXISTS tasks_guild_status_idx ON tasks (guild_id, status, position);
CREATE INDEX IF NOT EXISTS tasks_assignee_idx ON tasks (assignee_id, status);
CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks (project_id);
CREATE INDEX IF NOT EXISTS tasks_parent_idx ON tasks (parent_id);
CREATE INDEX IF NOT EXISTS tasks_due_idx ON tasks (guild_id, due_date) WHERE status NOT IN ('done', 'canceled');
CREATE INDEX IF NOT EXISTS tasks_link_idx ON tasks (link_type, link_id) WHERE link_type IS NOT NULL;

CREATE TABLE IF NOT EXISTS task_comments (
  id text PRIMARY KEY,
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id text REFERENCES users(id) ON DELETE SET NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz
);
CREATE INDEX IF NOT EXISTS task_comments_task_idx ON task_comments (task_id, created_at);

CREATE TABLE IF NOT EXISTS task_activity (
  id text PRIMARY KEY,
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  actor_id text REFERENCES users(id) ON DELETE SET NULL,
  kind text NOT NULL,            -- created | changed | commented | subtask
  field text,                    -- bei „changed“: welches Feld
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS task_activity_task_idx ON task_activity (task_id, created_at);

-- Erinnerungen: höchstens eine pro Aufgabe, Nutzer und Tag
CREATE TABLE IF NOT EXISTS task_reminders (
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day date NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id, day)
);
