-- Posteingang: abgerufene und gesendete E-Mails, Anhänge
CREATE TABLE IF NOT EXISTS mail_messages (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'in' CHECK (direction IN ('in','out')),
  uid bigint,
  message_id text,
  in_reply_to text,
  refs text[] NOT NULL DEFAULT '{}',
  thread_id text NOT NULL,
  subject text NOT NULL DEFAULT '',
  from_addr text NOT NULL DEFAULT '',
  from_name text NOT NULL DEFAULT '',
  to_addrs jsonb NOT NULL DEFAULT '[]',
  cc_addrs jsonb NOT NULL DEFAULT '[]',
  sent_at timestamptz NOT NULL DEFAULT now(),
  snippet text NOT NULL DEFAULT '',
  body_text text NOT NULL DEFAULT '',
  body_html text,                               -- bereits serverseitig bereinigt
  remote_images int NOT NULL DEFAULT 0,
  size_bytes int NOT NULL DEFAULT 0,
  truncated boolean NOT NULL DEFAULT false,
  is_read boolean NOT NULL DEFAULT false,
  attachment_count int NOT NULL DEFAULT 0,
  contact_id text REFERENCES crm_contacts(id) ON DELETE SET NULL,
  company_id text REFERENCES crm_companies(id) ON DELETE SET NULL,
  activity_id text REFERENCES crm_activities(id) ON DELETE SET NULL,
  task_id text REFERENCES tasks(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS mail_messages_uid ON mail_messages (account_id, uid) WHERE uid IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mail_messages_msgid ON mail_messages (account_id, message_id, direction) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS mail_messages_list ON mail_messages (account_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS mail_messages_thread ON mail_messages (account_id, thread_id, sent_at);
CREATE INDEX IF NOT EXISTS mail_messages_contact ON mail_messages (contact_id) WHERE contact_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS mail_messages_from ON mail_messages (guild_id, lower(from_addr));

CREATE TABLE IF NOT EXISTS mail_attachments (
  id text PRIMARY KEY,
  message_id text NOT NULL REFERENCES mail_messages(id) ON DELETE CASCADE,
  filename text NOT NULL DEFAULT '',
  mime text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes int NOT NULL DEFAULT 0,
  content_id text,
  inline boolean NOT NULL DEFAULT false,
  data bytea,                                   -- null, wenn über dem Größenlimit (nur Metadaten)
  skipped boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS mail_attachments_msg ON mail_attachments (message_id);
