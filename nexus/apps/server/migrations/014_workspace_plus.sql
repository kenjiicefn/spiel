-- Workspace Plus: Datenbank (Ansichten, Formulare, Webhooks, API-Schlüssel), Wiki (Versionen, Kommentare, Vorlagen), Dateien (Freigaben, Papierkorb, Ordner, Volltext)

-- ---------- Datenbank
CREATE TABLE IF NOT EXISTS db_views (
  id text PRIMARY KEY,
  table_id text NOT NULL REFERENCES db_tables(id) ON DELETE CASCADE,
  name text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,     -- {view, filters, sort, groupBy, hidden, aggs, kanbanField}
  position int NOT NULL DEFAULT 0,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS db_views_table ON db_views (table_id, position);

CREATE TABLE IF NOT EXISTS db_forms (
  table_id text PRIMARY KEY REFERENCES db_tables(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,         -- öffentlicher Link aktiv
  token text UNIQUE,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  field_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  required_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  submit_label text NOT NULL DEFAULT 'Absenden',
  success_text text NOT NULL DEFAULT 'Danke, wir haben deine Antwort erhalten.',
  submissions int NOT NULL DEFAULT 0,
  day date,
  day_count int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS db_hooks (
  id text PRIMARY KEY,
  table_id text NOT NULL REFERENCES db_tables(id) ON DELETE CASCADE,
  url text NOT NULL,
  secret text NOT NULL,                           -- verschlüsselt (lib/crypto)
  events jsonb NOT NULL DEFAULT '["create","update","delete"]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  last_status int,
  last_at timestamptz,
  fail_count int NOT NULL DEFAULT 0,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS db_hooks_table ON db_hooks (table_id);

CREATE TABLE IF NOT EXISTS db_api_keys (
  id text PRIMARY KEY,
  table_id text NOT NULL REFERENCES db_tables(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  can_write boolean NOT NULL DEFAULT false,
  last_used_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS db_api_keys_table ON db_api_keys (table_id);

-- ---------- Wiki
CREATE TABLE IF NOT EXISTS doc_versions (
  id bigserial PRIMARY KEY,
  doc_id text NOT NULL REFERENCES docs(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  label text NOT NULL DEFAULT '',
  by_user text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doc_versions_doc ON doc_versions (doc_id, id DESC);

CREATE TABLE IF NOT EXISTS doc_comments (
  id text PRIMARY KEY,
  doc_id text NOT NULL REFERENCES docs(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  body text NOT NULL,
  quote text NOT NULL DEFAULT '',
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doc_comments_doc ON doc_comments (doc_id, created_at);

CREATE TABLE IF NOT EXISTS doc_templates (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doc_templates_guild ON doc_templates (guild_id);

-- ---------- Dateien
ALTER TABLE files ADD COLUMN IF NOT EXISTS search_text text;
ALTER TABLE files ADD COLUMN IF NOT EXISTS indexed boolean NOT NULL DEFAULT false;
ALTER TABLE files ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE files ADD COLUMN IF NOT EXISTS deleted_by text;
ALTER TABLE files ADD COLUMN IF NOT EXISTS trashed_from text;
CREATE INDEX IF NOT EXISTS files_trash ON files (guild_id, deleted_at) WHERE deleted_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS file_folders (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  path text NOT NULL,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, path)
);

CREATE TABLE IF NOT EXISTS file_shares (
  id text PRIMARY KEY,
  file_id text NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  guild_id text,
  token text NOT NULL UNIQUE,
  password_hash text,
  expires_at timestamptz,
  max_downloads int,
  downloads int NOT NULL DEFAULT 0,
  fails int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  note text NOT NULL DEFAULT '',
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS file_shares_file ON file_shares (file_id);
