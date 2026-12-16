-- Öffentliche Formulare (Baukasten): Definition, Eingänge
CREATE TABLE IF NOT EXISTS forms (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  submit_label text NOT NULL DEFAULT '',
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,          -- [{key,label,type,required,options,placeholder,max_length,map}]
  thank_you text NOT NULL DEFAULT '',
  action text NOT NULL DEFAULT 'lead' CHECK (action IN ('lead','task','message')),
  action_config jsonb NOT NULL DEFAULT '{}'::jsonb,   -- {pipeline_id, project_id, assignee_id, channel_id}
  allow_upload boolean NOT NULL DEFAULT false,
  max_upload_mb int NOT NULL DEFAULT 5 CHECK (max_upload_mb BETWEEN 1 AND 10),
  max_files int NOT NULL DEFAULT 3 CHECK (max_files BETWEEN 0 AND 5),
  notify_user_ids text[] NOT NULL DEFAULT '{}',        -- leer = alle Mitglieder mit Datenrecht
  enabled boolean NOT NULL DEFAULT true,
  min_seconds int NOT NULL DEFAULT 3 CHECK (min_seconds BETWEEN 0 AND 120),
  daily_cap int NOT NULL DEFAULT 300 CHECK (daily_cap BETWEEN 1 AND 100000),
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS forms_slug ON forms (lower(slug));
CREATE INDEX IF NOT EXISTS forms_guild ON forms (guild_id, created_at DESC);

CREATE TABLE IF NOT EXISTS form_submissions (
  id text PRIMARY KEY,
  form_id text NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,             -- { key: Wert }
  files jsonb NOT NULL DEFAULT '[]'::jsonb,            -- [{id,name,size,mime}]
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','handled')),
  result jsonb NOT NULL DEFAULT '{}'::jsonb,           -- {contact_id, deal_id, task_id, message_id, channel_id}
  ip_hash text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS form_submissions_form ON form_submissions (form_id, created_at DESC);
CREATE INDEX IF NOT EXISTS form_submissions_guild_new ON form_submissions (guild_id) WHERE status = 'new';
CREATE INDEX IF NOT EXISTS form_submissions_ip ON form_submissions (form_id, ip_hash, created_at DESC);
