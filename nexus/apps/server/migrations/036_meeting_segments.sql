-- Transkript-Segmente einer Besprechung: Spracherkennung (speech), eingefügtes/hochgeladenes Transkript (upload), manuelle Notiz (note).
CREATE TABLE IF NOT EXISTS meeting_segments (
  id text PRIMARY KEY,
  meeting_id text NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id text REFERENCES users(id) ON DELETE SET NULL,           -- Sprecher/Autor, falls ein Nexus-Mitglied
  speaker_name text NOT NULL,
  source text NOT NULL CHECK (source IN ('speech','upload','note')),
  text text NOT NULL,
  spoken_at timestamptz NOT NULL DEFAULT now(),
  offset_ms integer,                                              -- Position seit Besprechungsbeginn (falls bekannt)
  created_by text REFERENCES users(id) ON DELETE SET NULL,        -- wer das Segment geschickt hat (bei upload evtl. ≠ Sprecher)
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meeting_segments_meeting ON meeting_segments (meeting_id, spoken_at, id);
CREATE INDEX IF NOT EXISTS meeting_segments_user ON meeting_segments (meeting_id, user_id);
