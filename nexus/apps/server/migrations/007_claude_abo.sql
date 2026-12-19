-- Claude über das eigene Abo: pro Nutzer ein verschlüsselter Abo-Token (aus `claude setup-token`)
-- und pro Kanal/Thread + Nutzer die laufende Claude-Code-Sitzung (für --resume).
CREATE TABLE IF NOT EXISTS claude_abo_accounts (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_enc text NOT NULL,              -- AES-256-GCM (lib/crypto.ts), nie im Klartext
  token_hint text NOT NULL DEFAULT '',  -- letzte 4 Zeichen, nur zur Wiedererkennung
  connected_at timestamptz NOT NULL DEFAULT now(),
  last_test_at timestamptz,
  last_test_ok boolean,
  last_error text
);

CREATE TABLE IF NOT EXISTS claude_abo_sessions (
  channel_id text NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id text,                      -- Claude-Code-Sitzung; NULL = neuer Chat beginnt
  since_message_id text,                -- Verlauf ab hier (nach „Neuer Chat“)
  last_message_id text,                 -- zuletzt an Claude übergebene Nachricht
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, user_id)
);
