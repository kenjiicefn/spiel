-- Suche in Besprechungen: Trigram-Indizes (nur mit pg_trgm; sonst läuft ILIKE per Sequenzscan, begrenzt auf den Server).
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_trgm nicht verfügbar – Suche nutzt ILIKE ohne Trigram-Index';
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS meetings_search_trgm ON meetings USING gin (search_text gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS meetings_title_trgm ON meetings USING gin (title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS meeting_segments_text_trgm ON meeting_segments USING gin (text gin_trgm_ops);
  END IF;
END $$;
