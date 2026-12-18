-- Team-Stand: Freigaben je Person (was darf das Team von mir sehen?), zuletzt geöffnete Objekte (nur mit Freigabe) und Indizes für den Aktivitäts-Feed.
-- Standard: nur der Aufgabenstatus ist geteilt. Alles andere ist ausdrücklich zuzustimmen (Opt-in).
CREATE TABLE IF NOT EXISTS team_prefs (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  share_tasks boolean NOT NULL DEFAULT true,        -- aktuelle Aufgabe(n) und deren Status im Team-Stand
  share_presence boolean NOT NULL DEFAULT false,    -- online, im Call, im Fokus-Modus, zuletzt aktiv
  share_recent boolean NOT NULL DEFAULT false,      -- zuletzt geöffnete Objekte (nur Art + ID, Titel werden beim Lesen mit den Rechten des Betrachters aufgelöst)
  share_claude boolean NOT NULL DEFAULT false,      -- was Claude für mich (und meine Agenten) zuletzt getan hat – nur Titel/Art, nie Prompts
  share_activity boolean NOT NULL DEFAULT false,    -- Rechnungen, Kunden, Mails (Metadaten), Wiki, Automationen, Agenten im Feed meinem Namen zuordnen
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS team_recent (
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('task', 'company', 'contact', 'deal', 'document', 'wiki', 'meeting')),
  ref_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, user_id, kind, ref_id)
);
CREATE INDEX IF NOT EXISTS team_recent_user ON team_recent (guild_id, user_id, at DESC);

-- Indizes für den Feed (Zeitraum-Abfragen quer über den Server)
CREATE INDEX IF NOT EXISTS team_task_activity_at ON task_activity (created_at DESC);
CREATE INDEX IF NOT EXISTS team_doc_versions_at ON doc_versions (at DESC);
CREATE INDEX IF NOT EXISTS team_flow_runs_guild ON flow_runs (guild_id, started_at DESC);
CREATE INDEX IF NOT EXISTS team_agent_runs_user ON agent_runs (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS team_biz_documents_created ON biz_documents (guild_id, created_at DESC);
CREATE INDEX IF NOT EXISTS team_crm_activities_at ON crm_activities (guild_id, created_at DESC);
CREATE INDEX IF NOT EXISTS team_mail_out ON mail_messages (guild_id, sent_at DESC) WHERE direction = 'out';
