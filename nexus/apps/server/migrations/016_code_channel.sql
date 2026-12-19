-- Code-Kanal: Ein Claude-Kanal, in dem der Server-Besitzer mit Claude Code (über das eigene Abo) an einem GitHub-Repo arbeitet.
-- Das GitHub-Token liegt verschlüsselt (AES-256-GCM, lib/crypto.ts) in token_enc und wird nie zurückgegeben.
CREATE TABLE IF NOT EXISTS code_channels (
  channel_id text PRIMARY KEY REFERENCES channels(id) ON DELETE CASCADE,
  repo text NOT NULL,                              -- owner/name
  base_branch text NOT NULL DEFAULT 'main',        -- Branch, der geklont wird (wird nie gepusht)
  work_branch text NOT NULL,                       -- Arbeits-Branch (einziges Push-Ziel)
  token_enc text,
  token_hint text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'fragen' CHECK (mode IN ('fragen', 'aenderungen', 'alles')),
  configured_by text,
  cloned_at timestamptz,
  last_sync_at timestamptz,
  last_sync_error text,
  last_push_at timestamptz,
  last_push_sha text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
