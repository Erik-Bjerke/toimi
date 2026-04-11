-- 007_infrastructure.sql
-- RLS policies, cache, queue, rate limit, search, and events infrastructure.

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- Enable RLS on key tables
ALTER TABLE app.service_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.service_sessions FORCE ROW LEVEL SECURITY;

ALTER TABLE app.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.resources FORCE ROW LEVEL SECURITY;

ALTER TABLE auth.company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth.company_memberships FORCE ROW LEVEL SECURITY;

ALTER TABLE app.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.invoices FORCE ROW LEVEL SECURITY;

ALTER TABLE app.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.chat_messages FORCE ROW LEVEL SECURITY;

-- Company isolation policies
CREATE POLICY company_isolation ON app.service_sessions
  USING (company_id = current_setting('app.tenant_id')::uuid);

CREATE POLICY company_isolation ON app.resources
  USING (company_id = current_setting('app.tenant_id')::uuid);

CREATE POLICY company_isolation ON auth.company_memberships
  USING (company_id = current_setting('app.tenant_id')::uuid);

CREATE POLICY company_isolation ON app.invoices
  USING (company_id = current_setting('app.tenant_id')::uuid);

CREATE POLICY company_isolation ON app.chat_messages
  USING (company_id = current_setting('app.tenant_id')::uuid);

-- Index columns used in RLS policies
CREATE INDEX idx_sessions_company_id ON app.service_sessions(company_id);
CREATE INDEX idx_resources_company_id ON app.resources(company_id);
CREATE INDEX idx_memberships_company_id ON auth.company_memberships(company_id);
CREATE INDEX idx_invoices_company_id ON app.invoices(company_id);
CREATE INDEX idx_chat_messages_company_id ON app.chat_messages(company_id);


-- ============================================================
-- CACHE INFRASTRUCTURE
-- ============================================================

-- UNLOGGED table for zero WAL overhead
CREATE UNLOGGED TABLE cache.cache_entries (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cache_expires ON cache.cache_entries(expires_at);

-- pg_cron sweep job (every minute)
SELECT cron.schedule('cache-sweep', '* * * * *',
  $$DELETE FROM cache.cache_entries WHERE expires_at < NOW()$$
);

-- ============================================================
-- QUEUE INFRASTRUCTURE (pgmq)
-- ============================================================

SELECT pgmq.create('email_notifications');
SELECT pgmq.create('file_replication');
SELECT pgmq.create('push_notifications');
SELECT pgmq.create('recurring_booking_generation');

-- ============================================================
-- RATE LIMIT INFRASTRUCTURE
-- ============================================================

CREATE TABLE app.rate_limits (
  key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);

CREATE INDEX idx_rate_limits_expiry ON app.rate_limits(window_start);

-- pg_cron cleanup (every 5 min)
SELECT cron.schedule('rate-limit-cleanup', '*/5 * * * *',
  $$DELETE FROM app.rate_limits WHERE window_start < NOW() - INTERVAL '1 hour'$$
);

-- ============================================================
-- SEARCH INFRASTRUCTURE
-- ============================================================

-- pg_trgm GIN indexes for fuzzy search
CREATE INDEX idx_users_name_trgm ON auth.users USING GIN (name gin_trgm_ops);
CREATE INDEX idx_memberships_address_trgm ON auth.company_memberships USING GIN (address gin_trgm_ops);
CREATE INDEX idx_resources_name_trgm ON app.resources USING GIN (name gin_trgm_ops);

-- tsvector + GIN for full-text search on client data
ALTER TABLE auth.company_memberships ADD COLUMN search_vector tsvector;
CREATE INDEX idx_memberships_search ON auth.company_memberships USING GIN (search_vector);

-- Trigger to keep search_vector updated
CREATE OR REPLACE FUNCTION update_membership_search_vector() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english',
    coalesce(NEW.address, '') || ' ' ||
    coalesce(NEW.city, '') || ' ' ||
    coalesce(NEW.postcode, '') || ' ' ||
    coalesce(array_to_string(NEW.notes_searchable, ' '), '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_membership_search_vector
  BEFORE INSERT OR UPDATE ON auth.company_memberships
  FOR EACH ROW EXECUTE FUNCTION update_membership_search_vector();

-- ============================================================
-- EVENTS INFRASTRUCTURE
-- ============================================================

CREATE TABLE events.chat_events (
  id BIGSERIAL PRIMARY KEY,
  company_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chat_events_company ON events.chat_events(company_id, created_at);
