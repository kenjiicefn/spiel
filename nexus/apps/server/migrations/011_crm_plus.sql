-- CRM & Rechnungen Plus: Pipelines, Vorlagen, Katalog, wiederkehrende Rechnungen, Mahnwesen, E-Rechnung, Nummernkreise, Layout
CREATE TABLE IF NOT EXISTS crm_pipelines (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  position int NOT NULL DEFAULT 0,
  stages jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{key,label,probability,kind:'open'|'won'|'lost'}]
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_pipelines_guild ON crm_pipelines (guild_id, position);
ALTER TABLE crm_deals ADD COLUMN IF NOT EXISTS pipeline_id text REFERENCES crm_pipelines(id) ON DELETE SET NULL;
ALTER TABLE crm_deals DROP CONSTRAINT IF EXISTS crm_deals_stage_check;
CREATE INDEX IF NOT EXISTS crm_deals_pipeline ON crm_deals (guild_id, pipeline_id);

ALTER TABLE crm_activities ADD COLUMN IF NOT EXISTS due_at timestamptz;
ALTER TABLE crm_activities ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS crm_activities_open ON crm_activities (guild_id, due_at) WHERE type = 'task' AND done = false;

CREATE TABLE IF NOT EXISTS crm_templates (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'email' CHECK (kind IN ('email','text','dunning','document')),
  key text NOT NULL DEFAULT '',          -- z. B. dunning_1 (System-Vorlagen), sonst leer
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_templates_guild ON crm_templates (guild_id, kind);

CREATE TABLE IF NOT EXISTS biz_products (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  sku text NOT NULL DEFAULT '',
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT 'Stk.',
  unit_price_cents bigint NOT NULL DEFAULT 0,
  tax_rate int NOT NULL DEFAULT 19 CHECK (tax_rate IN (0,7,19)),
  category text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS biz_products_guild ON biz_products (guild_id, lower(name));

CREATE TABLE IF NOT EXISTS biz_recurring (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  name text NOT NULL,
  company_id text REFERENCES crm_companies(id) ON DELETE SET NULL,
  contact_id text REFERENCES crm_contacts(id) ON DELETE SET NULL,
  subject text NOT NULL DEFAULT '',
  intro_text text NOT NULL DEFAULT '',
  outro_text text NOT NULL DEFAULT '',
  discount_percent numeric(6,2) NOT NULL DEFAULT 0,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  interval_unit text NOT NULL DEFAULT 'month' CHECK (interval_unit IN ('week','month','quarter','year')),
  interval_count int NOT NULL DEFAULT 1 CHECK (interval_count BETWEEN 1 AND 60),
  start_date date NOT NULL,
  end_date date,
  run_count int NOT NULL DEFAULT 0,       -- bereits erzeugte Entwürfe
  next_run date,
  last_run date,
  last_document_id text,
  active boolean NOT NULL DEFAULT true,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS biz_recurring_due ON biz_recurring (next_run) WHERE active;

CREATE TABLE IF NOT EXISTS biz_dunnings (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  document_id text NOT NULL REFERENCES biz_documents(id) ON DELETE CASCADE,
  level int NOT NULL,
  level_name text NOT NULL DEFAULT '',
  sent_on date NOT NULL DEFAULT current_date,
  new_due_date date,
  open_cents bigint NOT NULL DEFAULT 0,
  fee_cents bigint NOT NULL DEFAULT 0,
  interest_cents bigint NOT NULL DEFAULT 0,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS biz_dunnings_doc ON biz_dunnings (document_id, level);

ALTER TABLE biz_documents DROP CONSTRAINT IF EXISTS biz_documents_kind_check;
ALTER TABLE biz_documents ADD CONSTRAINT biz_documents_kind_check CHECK (kind IN ('quote','order_confirmation','invoice','credit_note'));
ALTER TABLE biz_documents ADD COLUMN IF NOT EXISTS dunning_level int NOT NULL DEFAULT 0;
ALTER TABLE biz_documents ADD COLUMN IF NOT EXISTS last_dunned_on date;
ALTER TABLE biz_documents ADD COLUMN IF NOT EXISTS buyer_reference text NOT NULL DEFAULT '';   -- Leitweg-ID (XRechnung BT-10)
ALTER TABLE biz_documents ADD COLUMN IF NOT EXISTS order_reference text NOT NULL DEFAULT '';
ALTER TABLE biz_documents ADD COLUMN IF NOT EXISTS tax_mode text NOT NULL DEFAULT 'standard'
  CHECK (tax_mode IN ('standard','reverse_charge','eu_delivery','export'));
ALTER TABLE biz_documents ADD COLUMN IF NOT EXISTS recurring_id text REFERENCES biz_recurring(id) ON DELETE SET NULL;

ALTER TABLE biz_payments ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'payment';    -- payment | credit (Gutschrift verrechnet)

ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS confirmation_prefix text NOT NULL DEFAULT 'AB-';
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS customer_prefix text NOT NULL DEFAULT '';
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS number_digits int NOT NULL DEFAULT 4;
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS number_with_year boolean NOT NULL DEFAULT true;
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS interest_percent numeric(6,2) NOT NULL DEFAULT 0;
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS layout jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS dunning jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE biz_profiles ADD COLUMN IF NOT EXISTS datev jsonb NOT NULL DEFAULT '{}'::jsonb;
