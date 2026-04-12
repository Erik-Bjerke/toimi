-- 006_financial_chat_supporting_tables.sql
-- Financial tables, chat tables, and supporting tables.

-- ============================================================
-- FINANCIAL TABLES
-- ============================================================

-- app.invoices
CREATE TABLE app.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  invoice_number TEXT,
  total INTEGER NOT NULL DEFAULT 0,
  status TEXT DEFAULT 'draft',
  due_date DATE,
  notes TEXT,
  include_vat BOOLEAN DEFAULT FALSE,
  tax_rate TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.invoice_items
CREATE TABLE app.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES app.invoices(id) ON DELETE CASCADE,
  session_id UUID,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.payouts
CREATE TABLE app.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  total INTEGER NOT NULL DEFAULT 0,
  status TEXT DEFAULT 'pending',
  gateway_payout_id TEXT,
  arrival_date TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.payout_items
CREATE TABLE app.payout_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id UUID NOT NULL REFERENCES app.payouts(id) ON DELETE CASCADE,
  session_id UUID,
  amount INTEGER NOT NULL,
  fee INTEGER DEFAULT 0,
  net_amount INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CHAT TABLES
-- ============================================================

-- app.chat_messages (direct messages)
-- Partitioned by created_at (monthly) — see 009_partitioning.sql for pg_partman config.
CREATE TABLE app.chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  from_user_id UUID NOT NULL REFERENCES auth.users(id),
  to_user_id UUID NOT NULL REFERENCES auth.users(id),
  message TEXT,
  file_key TEXT,
  file_name TEXT,
  file_type TEXT,
  forwarded_from UUID,
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- app.chat_unread
CREATE TABLE app.chat_unread (
  user_id UUID NOT NULL REFERENCES auth.users(id),
  other_user_id UUID NOT NULL REFERENCES auth.users(id),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, other_user_id, company_id)
);

-- app.chat_groups
CREATE TABLE app.chat_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  name TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.chat_group_members
CREATE TABLE app.chat_group_members (
  group_id UUID NOT NULL REFERENCES app.chat_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);

-- app.chat_group_messages
CREATE TABLE app.chat_group_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES app.chat_groups(id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES auth.users(id),
  message TEXT,
  file_key TEXT,
  file_name TEXT,
  file_type TEXT,
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.chat_group_unread
CREATE TABLE app.chat_group_unread (
  user_id UUID NOT NULL REFERENCES auth.users(id),
  group_id UUID NOT NULL REFERENCES app.chat_groups(id) ON DELETE CASCADE,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, group_id)
);

-- app.chat_support_messages
CREATE TABLE app.chat_support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  from_user_id UUID NOT NULL REFERENCES auth.users(id),
  message TEXT,
  file_key TEXT,
  file_name TEXT,
  file_type TEXT,
  is_from_support BOOLEAN DEFAULT FALSE,
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.chat_support_unread
CREATE TABLE app.chat_support_unread (
  user_id UUID NOT NULL REFERENCES auth.users(id),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, company_id)
);

-- ============================================================
-- SUPPORTING TABLES
-- ============================================================

-- app.clients_groups
CREATE TABLE app.clients_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  name TEXT NOT NULL,
  color TEXT DEFAULT '#8bc34a',
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.bookings_groups
CREATE TABLE app.bookings_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  name TEXT NOT NULL,
  assigned_staff UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.subscriptions
CREATE TABLE app.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  gateway_subscription_id TEXT,
  plan_name TEXT,
  plan_id TEXT,
  plan_amount INTEGER,
  plan_currency TEXT,
  plan_interval TEXT,
  status TEXT,
  trial_start TIMESTAMPTZ,
  trial_end TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  max_staff INTEGER DEFAULT 5,
  default_payment_method JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.leads
CREATE TABLE app.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  phone TEXT,
  email TEXT,
  company_name TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.blocked_numbers
CREATE TABLE app.blocked_numbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.instance_config (singleton — one row)
CREATE TABLE app.instance_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  industry TEXT DEFAULT 'general_booking',
  terminology JSONB DEFAULT '{}',
  resource_schema JSONB DEFAULT '{}',
  feature_toggles JSONB DEFAULT '{}',
  theme_config JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- events.audit_log
-- Partitioned by created_at (monthly) — see 009_partitioning.sql for pg_partman config.
CREATE TABLE events.audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_chat_messages_conversation ON app.chat_messages(company_id, from_user_id, to_user_id, created_at);
CREATE INDEX idx_chat_group_messages ON app.chat_group_messages(group_id, created_at);
CREATE INDEX idx_invoices_company ON app.invoices(company_id, user_id);
CREATE INDEX idx_audit_log_actor ON events.audit_log(actor_id, created_at);
