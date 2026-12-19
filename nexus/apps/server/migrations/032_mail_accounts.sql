-- Posteingang (E-Mail): IMAP/SMTP-Konten pro Nutzer (Passwort verschlüsselt), optional mit dem Team geteilt
CREATE TABLE IF NOT EXISTS mail_accounts (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  email text NOT NULL,
  from_name text NOT NULL DEFAULT '',
  imap_host text NOT NULL,
  imap_port int NOT NULL DEFAULT 993,
  imap_security text NOT NULL DEFAULT 'tls' CHECK (imap_security IN ('tls','starttls','none')),
  smtp_host text NOT NULL,
  smtp_port int NOT NULL DEFAULT 587,
  smtp_security text NOT NULL DEFAULT 'starttls' CHECK (smtp_security IN ('tls','starttls','none')),
  username text NOT NULL,
  password_sealed text NOT NULL,                -- lib/crypto seal(); wird nie ausgeliefert oder geloggt
  enabled boolean NOT NULL DEFAULT true,
  crm_link boolean NOT NULL DEFAULT true,       -- Mails mit Kunden im Kundenverlauf (Aktivität) zeigen
  share_mode text NOT NULL DEFAULT 'none' CHECK (share_mode IN ('none','all','role')),
  share_role_id text REFERENCES roles(id) ON DELETE SET NULL,
  share_send boolean NOT NULL DEFAULT false,    -- Teammitglieder dürfen über dieses Konto senden
  uid_validity bigint,
  last_uid bigint NOT NULL DEFAULT 0,
  last_sync_at timestamptz,
  last_status text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mail_accounts_user ON mail_accounts (user_id, guild_id);
CREATE INDEX IF NOT EXISTS mail_accounts_guild ON mail_accounts (guild_id);
