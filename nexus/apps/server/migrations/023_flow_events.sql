-- Ereignis-Warteschlange der Automationen: Datenbank-Trigger (024) und Server-Code legen Ereignisse ab, ein Worker verarbeitet sie.
CREATE TABLE IF NOT EXISTS flow_events (
  id bigserial PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  type text NOT NULL,                       -- message | task.created | task.done | invoice.paid | customer.created | deal.stage | webhook | schedule | …
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  depth integer NOT NULL DEFAULT 0,         -- Schleifenschutz: Tiefe der Kette (Automation löst Ereignis aus, das Automation auslöst …)
  chain text NOT NULL DEFAULT '',           -- kommagetrennte Automations-IDs, die diese Kette schon durchlaufen hat
  target_id text,                           -- nur diese Automation (Webhook, Zeitplan, zeitbasierte Auslöser)
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX IF NOT EXISTS flow_events_pending_idx ON flow_events (id) WHERE processed_at IS NULL;

-- Verhindert doppeltes Auslösen zeitbasierter Ereignisse (Zeitplan-Minute, fällige Aufgabe, Terminbeginn …).
CREATE TABLE IF NOT EXISTS flow_fired (
  automation_id text NOT NULL REFERENCES flow_automations(id) ON DELETE CASCADE,
  key text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (automation_id, key)
);
CREATE INDEX IF NOT EXISTS flow_fired_at_idx ON flow_fired (at);
