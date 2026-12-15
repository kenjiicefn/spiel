-- Globale Suche: Trigram-Indizes für ILIKE-Suche (pg_trgm), falls die Erweiterung verfügbar ist.
-- Ohne pg_trgm (z. B. fehlende Rechte) läuft die Suche trotzdem – dann per Sequenzscan, begrenzt durch den Server-Filter.
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_trgm nicht verfügbar – Suche nutzt ILIKE ohne Trigram-Index';
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS search_messages_content_trgm ON messages USING gin (content gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_tasks_desc_trgm ON tasks USING gin (description gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_companies_name_trgm ON crm_companies USING gin (name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_deals_title_trgm ON crm_deals USING gin (title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_documents_subject_trgm ON biz_documents USING gin (subject gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_events_title_trgm ON calendar_events USING gin (title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_docs_title_trgm ON docs USING gin (title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_docs_content_trgm ON docs USING gin (content gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_files_name_trgm ON files USING gin (name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_files_text_trgm ON files USING gin (search_text gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS search_rows_text_trgm ON db_rows USING gin ((data::text) gin_trgm_ops);
  END IF;
END $$;

-- unabhängig von pg_trgm: schnelle Filter nach Server/Kanal
CREATE INDEX IF NOT EXISTS search_docs_channel ON docs (channel_id);
CREATE INDEX IF NOT EXISTS search_files_live ON files (guild_id) WHERE deleted_at IS NULL AND complete;
