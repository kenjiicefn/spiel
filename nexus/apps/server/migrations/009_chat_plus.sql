-- Chat: Lesezeichen, Bearbeitungsverlauf, geplantes Senden/Erinnerungen, Benachrichtigungs-Einstellungen, Link-Vorschau
CREATE TABLE IF NOT EXISTS message_bookmarks (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id text NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, message_id)
);
CREATE INDEX IF NOT EXISTS message_bookmarks_user ON message_bookmarks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS message_edits (
  id text PRIMARY KEY,
  message_id text NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  content text NOT NULL,
  edited_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS message_edits_msg ON message_edits(message_id, edited_at);

-- kind 'message' = später senden, 'reminder' = private Erinnerung an den Nutzer
CREATE TABLE IF NOT EXISTS scheduled_messages (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'message',
  content text NOT NULL DEFAULT '',
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  reply_to text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  send_at timestamptz NOT NULL,
  fired_at timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scheduled_due ON scheduled_messages(send_at) WHERE fired_at IS NULL;

-- target_id = Server-ID oder Kanal-ID; level: all | mentions | none; until: Stummschaltung bis (NULL = unbegrenzt)
CREATE TABLE IF NOT EXISTS notify_prefs (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id text NOT NULL,
  scope text NOT NULL,
  level text NOT NULL DEFAULT 'all',
  until timestamptz,
  PRIMARY KEY (user_id, target_id)
);

CREATE TABLE IF NOT EXISTS link_previews (
  url text PRIMARY KEY,
  data jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- Suche nach Datei/Link schneller
CREATE INDEX IF NOT EXISTS messages_author ON messages(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_poll_open ON messages ((data->'poll'->>'endsAt'))
  WHERE data->'poll'->>'endsAt' IS NOT NULL AND data->'poll'->>'closedAt' IS NULL;
