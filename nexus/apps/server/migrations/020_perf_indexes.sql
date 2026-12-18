-- Leistungs-Indizes (Review W3E). Alle idempotent.
CREATE INDEX IF NOT EXISTS files_folder_list ON files (guild_id, folder, name, version DESC) WHERE complete AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS db_history_table ON db_history (table_id, id DESC);
CREATE INDEX IF NOT EXISTS audit_guild_id ON audit_log (guild_id, id DESC);
CREATE INDEX IF NOT EXISTS tasks_guild_pos ON tasks (guild_id, position, number DESC) WHERE parent_id IS NULL;
CREATE INDEX IF NOT EXISTS crm_deals_contact ON crm_deals (contact_id);
CREATE INDEX IF NOT EXISTS crm_deals_company ON crm_deals (company_id);
CREATE INDEX IF NOT EXISTS db_rows_table_created ON db_rows (table_id, created_at, id);
