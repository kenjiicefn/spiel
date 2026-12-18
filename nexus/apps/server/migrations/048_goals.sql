-- Ziele & Meilensteine: OKR-artige Ziele mit Key Results (manuell oder aus Kennzahlen anderer Module), Meilensteine mit Aufgaben-Verknüpfung.
CREATE TABLE IF NOT EXISTS goals (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  period_start date NOT NULL,
  period_end date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','achieved','dropped')),
  position integer NOT NULL DEFAULT 0,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);
CREATE INDEX IF NOT EXISTS goals_guild ON goals (guild_id, status, period_end);

CREATE TABLE IF NOT EXISTS goal_owners (
  goal_id text NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (goal_id, user_id)
);
CREATE INDEX IF NOT EXISTS goal_owners_user ON goal_owners (user_id);

-- Key Results. source = NULL: Wert wird von Hand gepflegt (current_value); sonst Kennzahl-ID aus dem Katalog (goals/metrics.ts).
CREATE TABLE IF NOT EXISTS goal_key_results (
  id text PRIMARY KEY,
  goal_id text NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  title text NOT NULL,
  unit text NOT NULL DEFAULT 'count' CHECK (unit IN ('count','cents','percent','custom')),
  unit_label text NOT NULL DEFAULT '',
  start_value double precision NOT NULL DEFAULT 0,
  target_value double precision NOT NULL,
  current_value double precision NOT NULL DEFAULT 0,
  source text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS goal_kr_goal ON goal_key_results (goal_id, position);
CREATE INDEX IF NOT EXISTS goal_kr_guild ON goal_key_results (guild_id);

-- Verlauf manueller Werte
CREATE TABLE IF NOT EXISTS goal_kr_updates (
  id text PRIMARY KEY,
  kr_id text NOT NULL REFERENCES goal_key_results(id) ON DELETE CASCADE,
  value double precision NOT NULL,
  note text NOT NULL DEFAULT '',
  by_user text REFERENCES users(id) ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS goal_kr_updates_kr ON goal_kr_updates (kr_id, at DESC);

CREATE TABLE IF NOT EXISTS goal_milestones (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  goal_id text REFERENCES goals(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','done')),
  completed_at timestamptz,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS goal_milestones_guild ON goal_milestones (guild_id, due_date);
CREATE INDEX IF NOT EXISTS goal_milestones_goal ON goal_milestones (goal_id);

CREATE TABLE IF NOT EXISTS goal_milestone_tasks (
  milestone_id text NOT NULL REFERENCES goal_milestones(id) ON DELETE CASCADE,
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  PRIMARY KEY (milestone_id, task_id)
);
CREATE INDEX IF NOT EXISTS goal_milestone_tasks_task ON goal_milestone_tasks (task_id);
