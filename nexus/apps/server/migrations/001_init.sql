CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  username text UNIQUE NOT NULL,
  display_name text NOT NULL,
  password_hash text,
  avatar_url text,
  banner_url text,
  accent_color text DEFAULT '#5865f2',
  profile_theme jsonb DEFAULT '{}'::jsonb,
  avatar_decoration text,
  bio text DEFAULT '',
  status text NOT NULL DEFAULT 'online',
  custom_status text DEFAULT '',
  app_theme text DEFAULT 'dark',
  totp_secret text,
  is_bot boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS api_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_hash text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE TABLE IF NOT EXISTS guilds (
  id text PRIMARY KEY,
  name text NOT NULL,
  icon_url text,
  banner_url text,
  description text DEFAULT '',
  vanity text UNIQUE,
  owner_id text NOT NULL REFERENCES users(id),
  claude_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS members (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nick text,
  guild_avatar_url text,
  guild_bio text,
  timeout_until timestamptz,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, user_id)
);
CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text DEFAULT '#99aab5',
  permissions bigint NOT NULL DEFAULT 0,
  position int NOT NULL DEFAULT 0,
  hoist boolean NOT NULL DEFAULT false,
  is_everyone boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS member_roles (
  guild_id text NOT NULL,
  user_id text NOT NULL,
  role_id text NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (guild_id, user_id, role_id),
  FOREIGN KEY (guild_id, user_id) REFERENCES members(guild_id, user_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS channels (
  id text PRIMARY KEY,
  guild_id text REFERENCES guilds(id) ON DELETE CASCADE,
  type text NOT NULL,
  name text NOT NULL DEFAULT '',
  topic text DEFAULT '',
  parent_id text REFERENCES channels(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 0,
  owner_id text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS channels_guild ON channels(guild_id);
CREATE TABLE IF NOT EXISTS channel_overrides (
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  target_id text NOT NULL,
  allow bigint NOT NULL DEFAULT 0,
  deny bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (channel_id, target_id)
);
CREATE TABLE IF NOT EXISTS dm_participants (
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (channel_id, user_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id text PRIMARY KEY,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES users(id),
  content text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'default',
  reply_to text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  pinned boolean NOT NULL DEFAULT false,
  edited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED
);
CREATE INDEX IF NOT EXISTS messages_channel ON messages(channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_tsv ON messages USING gin(tsv);
CREATE TABLE IF NOT EXISTS reactions (
  message_id text NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  super boolean NOT NULL DEFAULT false,
  PRIMARY KEY (message_id, user_id, emoji)
);
CREATE TABLE IF NOT EXISTS poll_votes (
  message_id text NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  option int NOT NULL,
  PRIMARY KEY (message_id, user_id, option)
);
CREATE TABLE IF NOT EXISTS invites (
  code text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  creator_id text NOT NULL,
  uses int NOT NULL DEFAULT 0,
  max_uses int,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bans (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  reason text,
  PRIMARY KEY (guild_id, user_id)
);
CREATE TABLE IF NOT EXISTS relationships (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  other_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state text NOT NULL,
  PRIMARY KEY (user_id, other_id)
);
CREATE TABLE IF NOT EXISTS files (
  id text PRIMARY KEY,
  guild_id text REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text REFERENCES channels(id) ON DELETE SET NULL,
  folder text NOT NULL DEFAULT '/',
  name text NOT NULL,
  size bigint NOT NULL,
  received bigint NOT NULL DEFAULT 0,
  mime text NOT NULL DEFAULT 'application/octet-stream',
  storage_key text NOT NULL,
  uploader_id text NOT NULL REFERENCES users(id),
  version int NOT NULL DEFAULT 1,
  complete boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS files_guild ON files(guild_id, folder);
CREATE TABLE IF NOT EXISTS emojis (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  kind text NOT NULL DEFAULT 'emoji',
  animated boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS sounds (
  id text PRIMARY KEY,
  guild_id text REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  emoji text DEFAULT '🔊',
  url text NOT NULL
);
CREATE TABLE IF NOT EXISTS read_states (
  user_id text NOT NULL,
  channel_id text NOT NULL,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, channel_id)
);
CREATE TABLE IF NOT EXISTS db_tables (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text REFERENCES channels(id) ON DELETE CASCADE,
  name text NOT NULL,
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS db_rows (
  id text PRIMARY KEY,
  table_id text NOT NULL REFERENCES db_tables(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS db_rows_table ON db_rows(table_id);
CREATE TABLE IF NOT EXISTS db_history (
  id bigserial PRIMARY KEY,
  table_id text NOT NULL,
  row_id text NOT NULL,
  actor_id text,
  action text NOT NULL,
  data jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS docs (
  id text PRIMARY KEY,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL DEFAULT '',
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS connectors (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL,
  name text NOT NULL,
  config text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS webhooks (
  id text PRIMARY KEY,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  name text NOT NULL,
  token text NOT NULL,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS automations (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  name text NOT NULL,
  trigger jsonb NOT NULL,
  prompt text NOT NULL,
  token text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  last_run_at timestamptz
);
CREATE TABLE IF NOT EXISTS approvals (
  id text PRIMARY KEY,
  guild_id text NOT NULL,
  channel_id text NOT NULL,
  tool text NOT NULL,
  input jsonb NOT NULL,
  requested_by text,
  state text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  guild_id text NOT NULL,
  actor_id text,
  action text NOT NULL,
  target text,
  data jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
