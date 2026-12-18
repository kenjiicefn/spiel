-- Berichte: frei zusammenstellbare Dashboards (Kacheln als JSON), Sichtbarkeit je Nutzer/Rolle, geplanter Versand
CREATE TABLE IF NOT EXISTS report_dashboards (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  owner_id text REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  tiles jsonb NOT NULL DEFAULT '[]'::jsonb,
  range_preset text NOT NULL DEFAULT '30d',
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'shared')),
  shared_role_ids text[] NOT NULL DEFAULT '{}',   -- leer + shared = alle Mitglieder des Servers
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS report_dashboards_guild_idx ON report_dashboards (guild_id, visibility, updated_at DESC);
CREATE INDEX IF NOT EXISTS report_dashboards_owner_idx ON report_dashboards (guild_id, owner_id);

CREATE TABLE IF NOT EXISTS report_schedules (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  dashboard_id text NOT NULL REFERENCES report_dashboards(id) ON DELETE CASCADE,
  created_by text NOT NULL REFERENCES users(id) ON DELETE CASCADE,   -- mit seinen Rechten wird gerechnet
  frequency text NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
  weekday smallint NOT NULL DEFAULT 1 CHECK (weekday BETWEEN 0 AND 6),        -- 0 = Sonntag
  day_of_month smallint NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 28),
  hour smallint NOT NULL DEFAULT 8 CHECK (hour BETWEEN 0 AND 23),
  tz text NOT NULL DEFAULT 'Europe/Berlin',
  range_preset text NOT NULL DEFAULT 'last_week',
  target text NOT NULL DEFAULT 'notification' CHECK (target IN ('notification', 'channel')),
  channel_id text REFERENCES channels(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true,
  next_run_at timestamptz NOT NULL,
  last_run_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (target <> 'channel' OR channel_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS report_schedules_due_idx ON report_schedules (next_run_at) WHERE active;
CREATE INDEX IF NOT EXISTS report_schedules_dash_idx ON report_schedules (dashboard_id);
