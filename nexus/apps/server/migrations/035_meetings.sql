-- Besprechungen mit Claude: Besprechung (Protokoll-Notiz zu einem Call), Teilnehmer mit Einwilligung.
-- Es wird nie Audio gespeichert – nur Text (Spracherkennung läuft lokal im Browser der sprechenden Person).
CREATE TABLE IF NOT EXISTS meetings (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  channel_id text REFERENCES channels(id) ON DELETE SET NULL,   -- Voice-Kanal des Calls (bei manuellen Besprechungen optional)
  title text NOT NULL,
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live','ended')),
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  event_id text REFERENCES calendar_events(id) ON DELETE SET NULL,  -- verknüpfter Kalendertermin
  summary jsonb,                                                  -- {summary, decisions[], open_questions[], tasks[{title, assignee_id, assignee_name, due_date, priority, notes, task_id}]}
  summary_status text NOT NULL DEFAULT 'none' CHECK (summary_status IN ('none','pending','done','error')),
  summary_error text,
  summary_by text REFERENCES users(id) ON DELETE SET NULL,
  summary_at timestamptz,
  summary_run text,
  wiki_doc_id text REFERENCES docs(id) ON DELETE SET NULL,
  message_id text REFERENCES messages(id) ON DELETE SET NULL,
  published_at timestamptz,
  search_text text NOT NULL DEFAULT '',                           -- Titel + Zusammenfassung für die Suche (ohne Transkript)
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meetings_guild ON meetings (guild_id, started_at DESC);
CREATE INDEX IF NOT EXISTS meetings_channel_live ON meetings (channel_id) WHERE status = 'live';
CREATE INDEX IF NOT EXISTS meetings_event ON meetings (event_id) WHERE event_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS meeting_participants (
  meeting_id text NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent text NOT NULL CHECK (consent IN ('granted','declined','withdrawn')),
  consent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (meeting_id, user_id)
);
CREATE INDEX IF NOT EXISTS meeting_participants_user ON meeting_participants (user_id);
