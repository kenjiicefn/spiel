-- Umsatz-Tracker (Monats-/Quartalsziele) und Wochen-Check-ins.
CREATE TABLE IF NOT EXISTS goal_revenue_targets (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('month','quarter')),
  period_start date NOT NULL,                       -- 1. des Monats bzw. des Quartals
  target_cents bigint NOT NULL CHECK (target_cents >= 0),
  updated_by text REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, kind, period_start)
);

-- Ein Check-in je Person und Woche (week_start = Montag, Europe/Berlin)
CREATE TABLE IF NOT EXISTS goal_checkins (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  went_well text NOT NULL DEFAULT '',
  stuck text NOT NULL DEFAULT '',
  focus text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, user_id, week_start)
);
CREATE INDEX IF NOT EXISTS goal_checkins_week ON goal_checkins (guild_id, week_start DESC);

-- Von Claude vorgeschlagene und von einer Person freigegebene Wochen-Zusammenfassung
CREATE TABLE IF NOT EXISTS goal_checkin_summaries (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  text text NOT NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, week_start)
);
