-- Automationen: Claude-Schritte. Einwilligung der Besitzerin/des Besitzers (Abo-Nutzung), Mengenlimits, Verbrauchsprotokoll
-- und Formular-Auslöser (Eingänge öffentlicher Formulare als Ereignis).
ALTER TABLE flow_automations
  ADD COLUMN IF NOT EXISTS max_per_day integer NOT NULL DEFAULT 500 CHECK (max_per_day BETWEEN 1 AND 20000),
  ADD COLUMN IF NOT EXISTS claude_max_per_hour integer NOT NULL DEFAULT 20 CHECK (claude_max_per_hour BETWEEN 1 AND 200),
  ADD COLUMN IF NOT EXISTS claude_max_per_day integer NOT NULL DEFAULT 100 CHECK (claude_max_per_day BETWEEN 1 AND 2000),
  ADD COLUMN IF NOT EXISTS claude_consent_at timestamptz,     -- ausdrückliche Zustimmung der Besitzerin/des Besitzers; NULL = keine Claude-Schritte
  ADD COLUMN IF NOT EXISTS claude_consent_by text;            -- wer zugestimmt hat (immer die Besitzerin/der Besitzer zum Zeitpunkt der Zustimmung)

-- Jeder Claude-Aufruf einer Automation (Zählgrundlage für Stunden-/Tageslimit; keine Prompt- oder Antworttexte).
CREATE TABLE IF NOT EXISTS flow_claude_calls (
  id bigserial PRIMARY KEY,
  automation_id text NOT NULL REFERENCES flow_automations(id) ON DELETE CASCADE,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  step_type text NOT NULL,
  ok boolean,
  ms integer,
  error text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS flow_claude_calls_idx ON flow_claude_calls (automation_id, at DESC);

-- Eingänge öffentlicher Formulare als Ereignis „form.submitted“. Darf das Speichern der Einsendung nie scheitern lassen.
CREATE OR REPLACE FUNCTION flow_form_evt() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE fname text;
BEGIN
  SELECT name INTO fname FROM forms WHERE id = NEW.form_id;
  INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'form.submitted', jsonb_build_object('form', jsonb_build_object(
    'id', NEW.form_id, 'submission_id', NEW.id, 'name', coalesce(fname, ''), 'data', NEW.data,
    'summary', coalesce((SELECT string_agg(left(k, 60) || ': ' || left(v, 1500), E'\n') FROM jsonb_each_text(NEW.data) AS e(k, v)), ''))), 0, '');
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS flow_form_trg ON form_submissions;
CREATE TRIGGER flow_form_trg AFTER INSERT ON form_submissions FOR EACH ROW EXECUTE FUNCTION flow_form_evt();
