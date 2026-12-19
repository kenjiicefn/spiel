-- Kalender & Zeiterfassung (Modul „calendar“)
CREATE TABLE IF NOT EXISTS calendar_events (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  all_day boolean NOT NULL DEFAULT false,
  tz text NOT NULL DEFAULT 'Europe/Berlin',           -- Zeitzone für die Serien-Expansion (Wanduhrzeit bleibt über Sommerzeit gleich)
  location text NOT NULL DEFAULT '',
  video_channel_id text,                              -- Nexus-Sprachkanal für den Videocall
  video_url text,
  color text,
  attendees text[] NOT NULL DEFAULT '{}',             -- Nutzer-IDs
  external_attendees text[] NOT NULL DEFAULT '{}',    -- E-Mail-Adressen
  recurrence text NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none', 'daily', 'weekly', 'monthly')),
  recurrence_until timestamptz,
  exdates timestamptz[] NOT NULL DEFAULT '{}',        -- ausgelassene Vorkommen einer Serie
  reminder_minutes integer CHECK (reminder_minutes IS NULL OR reminder_minutes BETWEEN 0 AND 40320),
  link_type text CHECK (link_type IS NULL OR link_type IN ('deal', 'contact', 'task')),
  link_id text,
  ical_uid text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at >= start_at)
);
CREATE INDEX IF NOT EXISTS calendar_events_range_idx ON calendar_events (guild_id, start_at, end_at);
CREATE INDEX IF NOT EXISTS calendar_events_recurring_idx ON calendar_events (guild_id) WHERE recurrence <> 'none';
CREATE INDEX IF NOT EXISTS calendar_events_reminder_idx ON calendar_events (start_at) WHERE reminder_minutes IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS calendar_events_uid_idx ON calendar_events (guild_id, ical_uid) WHERE ical_uid IS NOT NULL;

-- bereits verschickte Erinnerungen (pro Vorkommen genau einmal)
CREATE TABLE IF NOT EXISTS calendar_reminders_sent (
  event_id text NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  occurrence_start timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, occurrence_start)
);

-- geheimer ICS-Abo-Link pro Nutzer + Server
CREATE TABLE IF NOT EXISTS calendar_feeds (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  token_enc text NOT NULL,
  scope text NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'mine')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  UNIQUE (guild_id, user_id)
);

-- Zeiterfassung
CREATE TABLE IF NOT EXISTS time_entries (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description text NOT NULL DEFAULT '',
  project_label text NOT NULL DEFAULT '',
  task_id text,
  start_at timestamptz NOT NULL,
  end_at timestamptz,                                 -- NULL = Timer läuft
  billable boolean NOT NULL DEFAULT true,
  rate_cents integer CHECK (rate_cents IS NULL OR rate_cents >= 0),
  currency text NOT NULL DEFAULT 'EUR',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at IS NULL OR end_at >= start_at)
);
CREATE INDEX IF NOT EXISTS time_entries_range_idx ON time_entries (guild_id, start_at);
CREATE UNIQUE INDEX IF NOT EXISTS time_entries_one_running ON time_entries (user_id) WHERE end_at IS NULL;
