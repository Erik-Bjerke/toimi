-- 002_company_tables.sql
-- App schema: companies and all company_* satellite tables.
-- Must run before 003_auth_tables.sql because auth.company_memberships
-- references app.companies(id).

CREATE TABLE app.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  postcode TEXT,
  business_type TEXT,
  about_us TEXT,
  logo TEXT,
  enabled BOOLEAN DEFAULT TRUE,
  chat_enabled BOOLEAN DEFAULT FALSE,
  recurring_bookings_enabled BOOLEAN DEFAULT FALSE,
  default_payment_method TEXT DEFAULT 'PAY_UPON_BOOKING',
  include_vat BOOLEAN DEFAULT FALSE,
  invoice_tax_rate TEXT,
  vat_id TEXT,
  days_until_invoice_due INTEGER DEFAULT 14,
  payouts_disabled BOOLEAN DEFAULT FALSE,
  allow_creating_bookings BOOLEAN DEFAULT TRUE,
  location POINT,
  gateway_customer_id TEXT,
  gateway_account_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE app.company_contacts (
  company_id UUID PRIMARY KEY REFERENCES app.companies(id),
  email TEXT,
  phone TEXT,
  website TEXT,
  facebook TEXT,
  instagram TEXT,
  twitter TEXT
);

CREATE TABLE app.company_workdays (
  company_id UUID PRIMARY KEY REFERENCES app.companies(id),
  monday BOOLEAN DEFAULT TRUE,
  tuesday BOOLEAN DEFAULT TRUE,
  wednesday BOOLEAN DEFAULT TRUE,
  thursday BOOLEAN DEFAULT TRUE,
  friday BOOLEAN DEFAULT TRUE,
  saturday BOOLEAN DEFAULT FALSE,
  sunday BOOLEAN DEFAULT FALSE
);

CREATE TABLE app.company_disabled_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  disabled_date DATE NOT NULL,
  UNIQUE(company_id, disabled_date)
);

CREATE TABLE app.company_settings (
  company_id UUID NOT NULL REFERENCES app.companies(id),
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  PRIMARY KEY (company_id, key)
);

CREATE TABLE app.company_policies (
  company_id UUID PRIMARY KEY REFERENCES app.companies(id),
  terms_and_conditions TEXT DEFAULT '',
  terms_and_conditions_staff TEXT DEFAULT '',
  privacy_policy TEXT DEFAULT '',
  social_media_policy TEXT DEFAULT ''
);

CREATE TABLE app.company_licences (
  company_id UUID PRIMARY KEY REFERENCES app.companies(id),
  authority TEXT,
  number TEXT,
  expiry_date DATE,
  file TEXT,
  capacity_boarding INTEGER,
  capacity_daycare INTEGER,
  capacity_kennels INTEGER
);

CREATE TABLE app.company_support_chat (
  company_id UUID PRIMARY KEY REFERENCES app.companies(id),
  enabled BOOLEAN DEFAULT FALSE,
  display_name TEXT DEFAULT 'Support',
  responder_identity TEXT DEFAULT 'company'
    CHECK (responder_identity IN ('name', 'company', 'both')),
  disable_dms BOOLEAN DEFAULT FALSE,
  staff_can_initiate BOOLEAN DEFAULT TRUE
);

-- NOTE: app.company_support_staff is created in 003_auth_tables.sql
-- because it references auth.users which does not exist yet.
