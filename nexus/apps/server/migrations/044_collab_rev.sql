-- Live-Zusammenarbeit: Revisionszähler für Wiki-Seiten und Tabellenzeilen (Konflikterkennung ohne stilles Überschreiben)
ALTER TABLE docs ADD COLUMN IF NOT EXISTS rev integer NOT NULL DEFAULT 0;
ALTER TABLE db_rows ADD COLUMN IF NOT EXISTS rev integer NOT NULL DEFAULT 0;
