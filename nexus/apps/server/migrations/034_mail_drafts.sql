-- Posteingang: Entwürfe (auch von Claude vorbereitet; Senden nur nach Freigabe durch einen Menschen)
CREATE TABLE IF NOT EXISTS mail_drafts (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reply_to_id text REFERENCES mail_messages(id) ON DELETE SET NULL,
  to_addrs jsonb NOT NULL DEFAULT '[]',
  cc_addrs jsonb NOT NULL DEFAULT '[]',
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  by_claude boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mail_drafts_user ON mail_drafts (user_id, guild_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS mail_drafts_reply ON mail_drafts (reply_to_id);
