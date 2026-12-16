-- Kundenportal: freigegebene Dateien, Nachrichten, Entscheidungen zu Angeboten
CREATE TABLE IF NOT EXISTS portal_files (
  access_id text NOT NULL REFERENCES portal_access(id) ON DELETE CASCADE,
  file_id text NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  shared_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (access_id, file_id)
);

CREATE TABLE IF NOT EXISTS portal_messages (
  id text PRIMARY KEY,
  access_id text NOT NULL REFERENCES portal_access(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('in','out')),   -- in = vom Kunden, out = vom Team
  body text NOT NULL,
  author_id text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS portal_messages_access ON portal_messages (access_id, created_at);
CREATE INDEX IF NOT EXISTS portal_messages_unread ON portal_messages (guild_id) WHERE direction = 'in' AND read_at IS NULL;

CREATE TABLE IF NOT EXISTS portal_decisions (
  id text PRIMARY KEY,
  access_id text NOT NULL REFERENCES portal_access(id) ON DELETE CASCADE,
  document_id text NOT NULL REFERENCES biz_documents(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('accepted','declined')),
  signer_name text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  ip_hash text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS portal_decisions_doc ON portal_decisions (document_id);
