-- Datenbank-Trigger, die Ereignisse für Automationen in flow_events ablegen. Sie dürfen das auslösende Schreiben NIE scheitern lassen
-- (Ausnahmen werden verschluckt). Tiefe und Kette kommen aus den Sitzungsvariablen nexus.flow_depth / nexus.flow_chain
-- (nur innerhalb einer Transaktion der Automations-Aktionen gesetzt).
CREATE OR REPLACE FUNCTION flow_depth() RETURNS integer LANGUAGE sql STABLE AS
$$ SELECT coalesce(nullif(current_setting('nexus.flow_depth', true), ''), '0')::int $$;
CREATE OR REPLACE FUNCTION flow_chain() RETURNS text LANGUAGE sql STABLE AS
$$ SELECT coalesce(current_setting('nexus.flow_chain', true), '') $$;

CREATE OR REPLACE FUNCTION flow_task_evt() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p jsonb;
BEGIN
  p := jsonb_build_object('id', NEW.id, 'number', NEW.number, 'title', NEW.title, 'description', left(NEW.description, 500), 'status', NEW.status,
    'priority', NEW.priority, 'assignee_id', NEW.assignee_id, 'project_id', NEW.project_id, 'created_by', NEW.created_by,
    'due_date', to_char(NEW.due_date, 'YYYY-MM-DD'), 'labels', to_jsonb(NEW.labels));
  IF TG_OP = 'INSERT' THEN
    INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'task.created', jsonb_build_object('task', p), flow_depth(), flow_chain());
    IF NEW.status = 'done' THEN
      INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'task.done', jsonb_build_object('task', p), flow_depth(), flow_chain());
    END IF;
  ELSIF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done' THEN
    INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'task.done', jsonb_build_object('task', p), flow_depth(), flow_chain());
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS flow_task_trg ON tasks;
CREATE TRIGGER flow_task_trg AFTER INSERT OR UPDATE OF status ON tasks FOR EACH ROW EXECUTE FUNCTION flow_task_evt();

CREATE OR REPLACE FUNCTION flow_invoice_evt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind = 'invoice' AND NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
    INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'invoice.paid', jsonb_build_object('invoice', jsonb_build_object(
      'id', NEW.id, 'number', NEW.number, 'subject', NEW.subject, 'gross_cents', NEW.gross_cents, 'paid_cents', NEW.paid_cents, 'currency', NEW.currency,
      'due_date', to_char(NEW.due_date, 'YYYY-MM-DD'), 'contact_id', NEW.contact_id, 'company_id', NEW.company_id, 'deal_id', NEW.deal_id,
      'recipient_name', NEW.recipient->>'name', 'recipient_email', NEW.recipient->>'email')), flow_depth(), flow_chain());
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS flow_invoice_trg ON biz_documents;
CREATE TRIGGER flow_invoice_trg AFTER UPDATE OF status ON biz_documents FOR EACH ROW EXECUTE FUNCTION flow_invoice_evt();

CREATE OR REPLACE FUNCTION flow_contact_evt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'customer.created', jsonb_build_object('customer', jsonb_build_object(
    'id', NEW.id, 'kind', 'contact', 'name', btrim(NEW.first_name || ' ' || NEW.last_name), 'email', NEW.email, 'phone', NEW.phone, 'company_id', NEW.company_id,
    'source', NEW.source, 'city', NEW.city, 'owner_id', NEW.owner_id, 'created_by', NEW.created_by)), flow_depth(), flow_chain());
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS flow_contact_trg ON crm_contacts;
CREATE TRIGGER flow_contact_trg AFTER INSERT ON crm_contacts FOR EACH ROW EXECUTE FUNCTION flow_contact_evt();

CREATE OR REPLACE FUNCTION flow_company_evt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'customer.created', jsonb_build_object('customer', jsonb_build_object(
    'id', NEW.id, 'kind', 'company', 'name', NEW.name, 'email', NEW.email, 'phone', NEW.phone, 'source', '', 'city', NEW.city,
    'owner_id', NEW.owner_id, 'created_by', NEW.created_by)), flow_depth(), flow_chain());
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS flow_company_trg ON crm_companies;
CREATE TRIGGER flow_company_trg AFTER INSERT ON crm_companies FOR EACH ROW EXECUTE FUNCTION flow_company_evt();

CREATE OR REPLACE FUNCTION flow_deal_evt() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE old_stage text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.stage IS NOT DISTINCT FROM OLD.stage THEN RETURN NULL; END IF;
    old_stage := OLD.stage;
  END IF;
  INSERT INTO flow_events (guild_id, type, payload, depth, chain) VALUES (NEW.guild_id, 'deal.stage', jsonb_build_object('deal', jsonb_build_object(
    'id', NEW.id, 'title', NEW.title, 'stage', NEW.stage, 'from_stage', old_stage, 'value_cents', NEW.value_cents, 'currency', NEW.currency,
    'probability', NEW.probability, 'owner_id', NEW.owner_id, 'contact_id', NEW.contact_id, 'company_id', NEW.company_id)), flow_depth(), flow_chain());
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS flow_deal_trg ON crm_deals;
CREATE TRIGGER flow_deal_trg AFTER INSERT OR UPDATE OF stage ON crm_deals FOR EACH ROW EXECUTE FUNCTION flow_deal_evt();
