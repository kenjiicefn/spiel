-- Berichte: Indizes für die aggregierenden Abfragen (Zeiträume je Server, nur relevante Zeilen)
CREATE INDEX IF NOT EXISTS biz_documents_paid_idx ON biz_documents (guild_id, paid_at) WHERE kind = 'invoice' AND status = 'paid';
CREATE INDEX IF NOT EXISTS biz_documents_open_idx ON biz_documents (guild_id, due_date) WHERE kind = 'invoice' AND status IN ('sent', 'overdue');
CREATE INDEX IF NOT EXISTS crm_deals_won_idx ON crm_deals (guild_id, won_at) WHERE won_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS crm_deals_open_idx ON crm_deals (guild_id, stage) WHERE stage NOT IN ('gewonnen', 'verloren');
CREATE INDEX IF NOT EXISTS tasks_completed_idx ON tasks (guild_id, completed_at) WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS tasks_created_idx ON tasks (guild_id, created_at);
CREATE INDEX IF NOT EXISTS time_entries_user_idx ON time_entries (guild_id, user_id, start_at);
CREATE INDEX IF NOT EXISTS social_posts_published_idx ON social_posts (guild_id, published_at) WHERE published_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS social_deliveries_sent_idx ON social_deliveries (guild_id, sent_at) WHERE status = 'sent';
CREATE INDEX IF NOT EXISTS messages_created_idx ON messages (created_at, channel_id);
