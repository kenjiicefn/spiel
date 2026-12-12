-- CRM (Firmen, Kontakte, Deals, Aktivitäten) + Angebote & Rechnungen
CREATE TABLE IF NOT EXISTS biz_counters (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL,           -- quote | invoice | credit_note | customer
  year int NOT NULL DEFAULT 0,  -- 0 = jahresunabhängig (Kundennummern)
  value int NOT NULL DEFAULT 0,
  PRIMARY KEY (guild_id, kind, year)
);

CREATE TABLE IF NOT EXISTS crm_companies (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  customer_no int,
  name text NOT NULL,
  website text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  street text NOT NULL DEFAULT '',
  zip text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT 'Deutschland',
  vat_id text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  owner_id text REFERENCES users(id) ON DELETE SET NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_companies_guild ON crm_companies (guild_id, lower(name));

CREATE TABLE IF NOT EXISTS crm_contacts (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  customer_no int,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  company_id text REFERENCES crm_companies(id) ON DELETE SET NULL,
  street text NOT NULL DEFAULT '',
  zip text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT 'Deutschland',
  tags text[] NOT NULL DEFAULT '{}',
  source text NOT NULL DEFAULT '',
  birthday date,
  notes text NOT NULL DEFAULT '',
  owner_id text REFERENCES users(id) ON DELETE SET NULL,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_contacts_guild ON crm_contacts (guild_id, lower(last_name));
CREATE INDEX IF NOT EXISTS crm_contacts_company ON crm_contacts (company_id);
CREATE INDEX IF NOT EXISTS crm_contacts_email ON crm_contacts (guild_id, lower(email));

CREATE TABLE IF NOT EXISTS crm_deals (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  title text NOT NULL,
  company_id text REFERENCES crm_companies(id) ON DELETE SET NULL,
  contact_id text REFERENCES crm_contacts(id) ON DELETE SET NULL,
  value_cents bigint NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'EUR',
  stage text NOT NULL DEFAULT 'lead' CHECK (stage IN ('lead','qualifiziert','angebot','verhandlung','gewonnen','verloren')),
  probability int NOT NULL DEFAULT 10 CHECK (probability BETWEEN 0 AND 100),
  expected_close date,
  owner_id text REFERENCES users(id) ON DELETE SET NULL,
  lost_reason text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  won_at timestamptz,
  lost_at timestamptz,
  position double precision NOT NULL DEFAULT 0,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_deals_guild ON crm_deals (guild_id, stage, position);

CREATE TABLE IF NOT EXISTS crm_activities (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'note' CHECK (type IN ('note','call','email','meeting','task','system')),
  body text NOT NULL DEFAULT '',
  contact_id text REFERENCES crm_contacts(id) ON DELETE CASCADE,
  company_id text REFERENCES crm_companies(id) ON DELETE CASCADE,
  deal_id text REFERENCES crm_deals(id) ON DELETE CASCADE,
  author_id text REFERENCES users(id) ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now(),
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_activities_contact ON crm_activities (contact_id, at DESC);
CREATE INDEX IF NOT EXISTS crm_activities_company ON crm_activities (company_id, at DESC);
CREATE INDEX IF NOT EXISTS crm_activities_deal ON crm_activities (deal_id, at DESC);

CREATE TABLE IF NOT EXISTS biz_profiles (
  guild_id text PRIMARY KEY REFERENCES guilds(id) ON DELETE CASCADE,
  company_name text NOT NULL DEFAULT '',
  owner_name text NOT NULL DEFAULT '',
  street text NOT NULL DEFAULT '',
  zip text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT 'Deutschland',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  tax_number text NOT NULL DEFAULT '',
  vat_id text NOT NULL DEFAULT '',
  bank_name text NOT NULL DEFAULT '',
  iban text NOT NULL DEFAULT '',
  bic text NOT NULL DEFAULT '',
  small_business boolean NOT NULL DEFAULT false,
  payment_days int NOT NULL DEFAULT 14,
  quote_valid_days int NOT NULL DEFAULT 30,
  quote_prefix text NOT NULL DEFAULT 'AN-',
  invoice_prefix text NOT NULL DEFAULT 'RE-',
  credit_prefix text NOT NULL DEFAULT 'GS-',
  footer text NOT NULL DEFAULT '',
  quote_intro text NOT NULL DEFAULT '',
  quote_outro text NOT NULL DEFAULT '',
  invoice_intro text NOT NULL DEFAULT '',
  invoice_outro text NOT NULL DEFAULT '',
  logo_file_id text,
  accent_color text NOT NULL DEFAULT '#0a84ff',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS biz_documents (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('quote','invoice','credit_note')),
  number text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','accepted','declined','paid','overdue','canceled')),
  company_id text REFERENCES crm_companies(id) ON DELETE SET NULL,
  contact_id text REFERENCES crm_contacts(id) ON DELETE SET NULL,
  deal_id text REFERENCES crm_deals(id) ON DELETE SET NULL,
  recipient jsonb NOT NULL DEFAULT '{}'::jsonb,
  customer_no text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT '',
  issue_date date,
  due_date date,
  service_date date,
  service_end date,
  intro_text text NOT NULL DEFAULT '',
  outro_text text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'EUR',
  discount_percent numeric(6,2) NOT NULL DEFAULT 0,
  small_business boolean NOT NULL DEFAULT false,
  net_cents bigint NOT NULL DEFAULT 0,
  tax_cents bigint NOT NULL DEFAULT 0,
  gross_cents bigint NOT NULL DEFAULT 0,
  tax_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  paid_at timestamptz,
  paid_cents bigint NOT NULL DEFAULT 0,
  from_document_id text REFERENCES biz_documents(id) ON DELETE SET NULL,
  profile_snapshot jsonb,
  finalized_at timestamptz,
  sent_at timestamptz,
  canceled_at timestamptz,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS biz_documents_number ON biz_documents (guild_id, number) WHERE number IS NOT NULL;
CREATE INDEX IF NOT EXISTS biz_documents_guild ON biz_documents (guild_id, kind, status);

CREATE TABLE IF NOT EXISTS biz_document_items (
  id text PRIMARY KEY,
  document_id text NOT NULL REFERENCES biz_documents(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 0,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  quantity numeric(14,3) NOT NULL DEFAULT 1,
  unit text NOT NULL DEFAULT 'Stk.',
  unit_price_cents bigint NOT NULL DEFAULT 0,
  tax_rate int NOT NULL DEFAULT 19 CHECK (tax_rate IN (0,7,19)),
  discount_percent numeric(6,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS biz_document_items_doc ON biz_document_items (document_id, position);

CREATE TABLE IF NOT EXISTS biz_payments (
  id text PRIMARY KEY,
  document_id text NOT NULL REFERENCES biz_documents(id) ON DELETE CASCADE,
  amount_cents bigint NOT NULL,
  paid_on date NOT NULL DEFAULT current_date,
  note text NOT NULL DEFAULT '',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
