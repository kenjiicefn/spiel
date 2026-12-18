-- Konnektoren-Hub (Modul „connectors“) + Social-Media-Planer (Modul „social“)

-- OAuth-App-Zugangsdaten pro Server und Anbieter (client_id/secret, verschlüsselt in config)
CREATE TABLE IF NOT EXISTS integration_apps (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  provider text NOT NULL,
  config text NOT NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, provider)
);

-- Verbindungen (OAuth-Token oder API-Schlüssel). user_id gesetzt = persönliche Verbindung (z. B. Spotify)
CREATE TABLE IF NOT EXISTS integration_connections (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  provider text NOT NULL,
  user_id text REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('oauth2', 'apikey')),
  secrets text NOT NULL,
  scope text,
  expires_at timestamptz,
  account jsonb NOT NULL DEFAULT '{}'::jsonb,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'error')),
  last_error text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS integration_connections_uniq ON integration_connections (guild_id, provider, (coalesce(user_id, '')));
CREATE INDEX IF NOT EXISTS integration_connections_user ON integration_connections (user_id, provider);

-- Laufende OAuth-Anmeldungen (state + PKCE-Verifier), kurzlebig
CREATE TABLE IF NOT EXISTS integration_oauth_states (
  state text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  provider text NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  personal boolean NOT NULL DEFAULT false,
  code_verifier text,
  redirect_uri text NOT NULL,
  expires_at timestamptz NOT NULL
);

-- Eingehende Webhooks: eigene URL /api/hooks/:id, Secret verschlüsselt
CREATE TABLE IF NOT EXISTS integration_hooks (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  provider text NOT NULL,
  name text NOT NULL,
  secret text NOT NULL,
  channel_id text REFERENCES channels(id) ON DELETE SET NULL,
  actions jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_event_at timestamptz
);
CREATE INDEX IF NOT EXISTS integration_hooks_guild ON integration_hooks (guild_id);

CREATE TABLE IF NOT EXISTS integration_hook_events (
  id bigserial PRIMARY KEY,
  hook_id text NOT NULL REFERENCES integration_hooks(id) ON DELETE CASCADE,
  event_type text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('ok', 'ignored', 'rejected', 'error')),
  summary text NOT NULL DEFAULT '',
  detail text,
  payload jsonb,
  test boolean NOT NULL DEFAULT false,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS integration_hook_events_hook ON integration_hook_events (hook_id, id DESC);

-- Social-Media-Planer
CREATE TABLE IF NOT EXISTS social_posts (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  variants jsonb NOT NULL DEFAULT '{}'::jsonb,
  platforms text[] NOT NULL DEFAULT '{}',
  media jsonb NOT NULL DEFAULT '[]'::jsonb,
  scheduled_at timestamptz,
  status text NOT NULL DEFAULT 'idee' CHECK (status IN ('idee', 'entwurf', 'in_pruefung', 'freigegeben', 'geplant', 'veroeffentlicht')),
  position double precision NOT NULL DEFAULT 0,
  assignee_id text REFERENCES users(id) ON DELETE SET NULL,
  approval_requested_by text REFERENCES users(id) ON DELETE SET NULL,
  approval_requested_at timestamptz,
  approved_by text REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  campaign text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  notes text NOT NULL DEFAULT '',
  published_urls jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_at timestamptz,
  reminded_at timestamptz,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_posts_guild ON social_posts (guild_id, scheduled_at);
CREATE INDEX IF NOT EXISTS social_posts_due ON social_posts (scheduled_at) WHERE reminded_at IS NULL AND status <> 'veroeffentlicht';

CREATE TABLE IF NOT EXISTS social_comments (
  id text PRIMARY KEY,
  post_id text NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  author_id text REFERENCES users(id) ON DELETE SET NULL,
  body text NOT NULL,
  kind text NOT NULL DEFAULT 'comment' CHECK (kind IN ('comment', 'approval_request', 'approved', 'changes_requested', 'published')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_comments_post ON social_comments (post_id, created_at);
