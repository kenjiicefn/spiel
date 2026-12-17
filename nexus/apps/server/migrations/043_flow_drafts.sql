-- Entwürfe, die Claude in Automationen formuliert hat. Nichts geht ohne Freigabe durch einen Menschen nach außen.
CREATE TABLE IF NOT EXISTS flow_drafts (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  automation_id text NOT NULL REFERENCES flow_automations(id) ON DELETE CASCADE,
  run_id text,
  step_id text,
  owner_id text NOT NULL,                       -- Person, deren Abo den Entwurf erzeugt hat
  title text NOT NULL DEFAULT '',
  body text NOT NULL,
  recipient text NOT NULL DEFAULT '',           -- nur zur Anzeige (z. B. Name/Adresse aus dem Auslöser)
  target jsonb NOT NULL DEFAULT '{"kind":"none"}'::jsonb,   -- { kind: "channel", channelId } | { kind: "none" }
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'failed')),
  depth integer NOT NULL DEFAULT 0,             -- Schleifenschutz: Kette der Automation, die den Entwurf erzeugt hat
  chain text NOT NULL DEFAULT '',
  edited boolean NOT NULL DEFAULT false,
  decided_by text,
  decided_at timestamptz,
  sent_message_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS flow_drafts_guild_idx ON flow_drafts (guild_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS flow_drafts_auto_idx ON flow_drafts (automation_id, created_at DESC);
