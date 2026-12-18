-- Kalender plus: vollständige Serien, Zusagen, Ressourcen, Verfügbarkeit + Buchungsseiten, Stundenzettel, Kunden-Zuordnung
ALTER TABLE calendar_events DROP CONSTRAINT IF EXISTS calendar_events_recurrence_check;
ALTER TABLE calendar_events ADD CONSTRAINT calendar_events_recurrence_check CHECK (recurrence IN ('none', 'daily', 'weekly', 'monthly', 'yearly'));
ALTER TABLE calendar_events
  ADD COLUMN IF NOT EXISTS recurrence_interval integer NOT NULL DEFAULT 1 CHECK (recurrence_interval BETWEEN 1 AND 99),
  ADD COLUMN IF NOT EXISTS recurrence_byday smallint[] NOT NULL DEFAULT '{}',        -- Wochentage 0 = Sonntag … 6 = Samstag
  ADD COLUMN IF NOT EXISTS recurrence_nth smallint CHECK (recurrence_nth IS NULL OR recurrence_nth IN (-1, 1, 2, 3, 4)), -- monatlich: n-ter Wochentag
  ADD COLUMN IF NOT EXISTS recurrence_count integer CHECK (recurrence_count IS NULL OR recurrence_count BETWEEN 1 AND 1000),
  ADD COLUMN IF NOT EXISTS parent_id text REFERENCES calendar_events(id) ON DELETE CASCADE, -- Ausnahme einer Serie („nur dieser Termin“)
  ADD COLUMN IF NOT EXISTS recurrence_id timestamptz,                                -- ursprünglicher Beginn des ersetzten Vorkommens
  ADD COLUMN IF NOT EXISTS resource_ids text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS booking_id text;
CREATE INDEX IF NOT EXISTS calendar_events_parent_idx ON calendar_events (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS calendar_events_resources_idx ON calendar_events USING gin (resource_ids) WHERE resource_ids <> '{}';

-- Zu-/Absagen (pro Termin bzw. Serie)
CREATE TABLE IF NOT EXISTS calendar_rsvp (
  event_id text NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('accepted', 'declined', 'tentative')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);

-- Ressourcen (Räume, Geräte)
CREATE TABLE IF NOT EXISTS calendar_resources (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'room' CHECK (kind IN ('room', 'device')),
  capacity integer CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 10000),
  note text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS calendar_resources_name_idx ON calendar_resources (guild_id, lower(name));

-- Arbeitszeiten je Nutzer + Server: {"1":[["09:00","17:00"]], …} (Schlüssel = Wochentag 0–6)
CREATE TABLE IF NOT EXISTS calendar_availability (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tz text NOT NULL DEFAULT 'Europe/Berlin',
  hours jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, user_id)
);

-- Öffentliche Buchungsseiten (Terminarten)
CREATE TABLE IF NOT EXISTS calendar_booking_types (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_min integer NOT NULL DEFAULT 30 CHECK (duration_min BETWEEN 5 AND 480),
  buffer_before_min integer NOT NULL DEFAULT 0 CHECK (buffer_before_min BETWEEN 0 AND 240),
  buffer_after_min integer NOT NULL DEFAULT 0 CHECK (buffer_after_min BETWEEN 0 AND 240),
  min_notice_min integer NOT NULL DEFAULT 120 CHECK (min_notice_min BETWEEN 0 AND 43200),
  max_days_ahead integer NOT NULL DEFAULT 30 CHECK (max_days_ahead BETWEEN 1 AND 365),
  step_min integer NOT NULL DEFAULT 30 CHECK (step_min BETWEEN 5 AND 240),
  max_per_day integer CHECK (max_per_day IS NULL OR max_per_day BETWEEN 1 AND 50),
  location text NOT NULL DEFAULT '',
  video_channel_id text,
  color text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS calendar_booking_types_owner_idx ON calendar_booking_types (guild_id, owner_id);

CREATE TABLE IF NOT EXISTS calendar_bookings (
  id text PRIMARY KEY,
  type_id text NOT NULL REFERENCES calendar_booking_types(id) ON DELETE CASCADE,
  event_id text REFERENCES calendar_events(id) ON DELETE SET NULL,
  guest_name text NOT NULL,
  guest_email text NOT NULL,
  note text NOT NULL DEFAULT '',
  guest_tz text NOT NULL DEFAULT 'Europe/Berlin',
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  cancel_hash text NOT NULL,
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS calendar_bookings_type_idx ON calendar_bookings (type_id, start_at);
CREATE INDEX IF NOT EXISTS calendar_bookings_created_idx ON calendar_bookings (type_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS calendar_bookings_cancel_idx ON calendar_bookings (cancel_hash);

-- Stundenzettel (Woche einreichen / freigeben)
CREATE TABLE IF NOT EXISTS timesheets (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  tz text NOT NULL DEFAULT 'Europe/Berlin',
  status text NOT NULL CHECK (status IN ('submitted', 'approved', 'rejected')),
  total_minutes integer NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_by text REFERENCES users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  PRIMARY KEY (guild_id, user_id, week_start)
);

-- Zeiten je Kunde
ALTER TABLE time_entries ADD COLUMN IF NOT EXISTS company_id text REFERENCES crm_companies(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS time_entries_company_idx ON time_entries (guild_id, company_id) WHERE company_id IS NOT NULL;
