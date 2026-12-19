-- Rollen-Editor: „erwähnbar“-Schalter. Reihenfolge/Hierarchie nutzt die bestehende Spalte position.
ALTER TABLE roles ADD COLUMN IF NOT EXISTS mentionable boolean NOT NULL DEFAULT false;
