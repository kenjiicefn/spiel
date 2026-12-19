-- Social-Planer plus: Veröffentlichen über Konnektoren, Planer-Worker, Protokoll, Hashtag-Sets, Kampagnen; Konnektor-Gesundheit

-- Automatisches Veröffentlichen zum Planzeitpunkt nur mit ausdrücklicher Freigabe einer berechtigten Person
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS auto_publish boolean NOT NULL DEFAULT false;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS auto_publish_by text REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS auto_publish_at timestamptz;

-- Lieferung je Beitrag und Plattform (genau eine → keine Doppelveröffentlichung)
CREATE TABLE IF NOT EXISTS social_deliveries (
  id text PRIMARY KEY,
  post_id text NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  platform text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'canceled')),
  trigger text NOT NULL DEFAULT 'manual' CHECK (trigger IN ('manual', 'schedule', 'tool')),
  attempts int NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  remote_id text,
  remote_url text,
  requested_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  UNIQUE (post_id, platform)
);
CREATE INDEX IF NOT EXISTS social_deliveries_due ON social_deliveries (next_attempt_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS social_deliveries_guild ON social_deliveries (guild_id, updated_at DESC);

-- Fehler-/Verlaufsprotokoll des Veröffentlichens
CREATE TABLE IF NOT EXISTS social_publish_log (
  id bigserial PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  post_id text REFERENCES social_posts(id) ON DELETE CASCADE,
  delivery_id text,
  platform text,
  level text NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'warn', 'error')),
  message text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_publish_log_guild ON social_publish_log (guild_id, id DESC);
CREATE INDEX IF NOT EXISTS social_publish_log_post ON social_publish_log (post_id, id DESC);

CREATE TABLE IF NOT EXISTS social_hashtag_sets (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, name)
);

CREATE TABLE IF NOT EXISTS social_campaigns (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#bf5af2',
  starts_on date,
  ends_on date,
  goal text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, name)
);

-- Konnektor-Gesundheit und Verlauf
ALTER TABLE integration_connections ADD COLUMN IF NOT EXISTS last_checked_at timestamptz;
ALTER TABLE integration_connections ADD COLUMN IF NOT EXISTS last_ok_at timestamptz;
ALTER TABLE integration_connections ADD COLUMN IF NOT EXISTS last_check_ms int;

CREATE TABLE IF NOT EXISTS integration_log (
  id bigserial PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  provider text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('health', 'refresh', 'publish', 'error', 'connect')),
  ok boolean NOT NULL,
  message text NOT NULL DEFAULT '',
  ms int,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS integration_log_guild ON integration_log (guild_id, id DESC);
