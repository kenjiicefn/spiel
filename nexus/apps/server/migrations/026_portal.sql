-- Kundenportal: Zugänge (je Kunde), Magic-Links (einmalig, ablaufend, nur als Hash gespeichert), Sitzungen
CREATE TABLE IF NOT EXISTS portal_access (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  scope text NOT NULL DEFAULT 'contact' CHECK (scope IN ('contact','company')),
  contact_id text REFERENCES crm_contacts(id) ON DELETE CASCADE,
  company_id text REFERENCES crm_companies(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  CHECK ((scope = 'contact' AND contact_id IS NOT NULL) OR (scope = 'company' AND company_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS portal_access_guild ON portal_access (guild_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS portal_access_contact ON portal_access (guild_id, contact_id) WHERE scope = 'contact';
CREATE UNIQUE INDEX IF NOT EXISTS portal_access_company ON portal_access (guild_id, company_id) WHERE scope = 'company';

CREATE TABLE IF NOT EXISTS portal_links (
  id text PRIMARY KEY,
  access_id text NOT NULL REFERENCES portal_access(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,                     -- sha256 des Tokens; der Klartext wird nie gespeichert
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS portal_links_access ON portal_links (access_id, created_at DESC);

CREATE TABLE IF NOT EXISTS portal_sessions (
  id text PRIMARY KEY,
  access_id text NOT NULL REFERENCES portal_access(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip_hash text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS portal_sessions_access ON portal_sessions (access_id);
