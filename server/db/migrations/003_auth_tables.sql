-- 003_auth_tables.sql
-- Auth schema: users, sessions, OTPs, company memberships.
-- Also creates app.company_support_staff (deferred from 002 because it
-- references auth.users).

-- auth.users: one record per person, independent of companies
CREATE TABLE auth.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  password_hash TEXT,
  photo TEXT,
  pending_email TEXT,
  pending_email_token TEXT,
  pending_email_expiry TIMESTAMPTZ,
  delete_request_date TIMESTAMPTZ,
  fcm_token TEXT,
  is_super_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- auth.sessions (auth sessions, not service sessions)
CREATE TABLE auth.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  token TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_agent TEXT,
  is_shadow BOOLEAN DEFAULT FALSE,
  shadow_admin_id UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- auth.otps
CREATE TABLE auth.otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- auth.company_memberships: links users to companies with roles
CREATE TABLE auth.company_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  role TEXT NOT NULL CHECK (role IN ('admin', 'staff', 'client', 'guest')),
  permissions TEXT[] DEFAULT '{}',
  -- Client-specific fields
  address TEXT,
  city TEXT,
  postcode TEXT,
  emergency_name TEXT,
  emergency_number TEXT,
  emergency_email TEXT,
  emergency_address TEXT,
  house_access TEXT,
  house_access_note TEXT,
  notes_searchable TEXT[] DEFAULT '{}',
  notes_non_searchable TEXT[] DEFAULT '{}',
  can_book BOOLEAN DEFAULT TRUE,
  default_staff_id UUID REFERENCES auth.users(id),
  color TEXT,
  group_id UUID,
  custom_payment_method TEXT,
  custom_recurring_payment_method TEXT,
  -- Card info
  card_id TEXT,
  card_brand TEXT,
  card_last4 TEXT,
  card_exp_month INTEGER,
  card_exp_year INTEGER,
  gateway_customer_id TEXT,
  -- Guest-specific fields
  granted_by_user_id UUID REFERENCES auth.users(id),
  guest_permission_level TEXT CHECK (guest_permission_level IN ('read_only', 'full')),
  -- Consent tracking
  consents JSONB DEFAULT '{}',
  -- Notification preferences
  notifications TEXT[] DEFAULT '{}',
  -- Status
  enabled BOOLEAN DEFAULT TRUE,
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, company_id)
);

-- app.company_support_staff (deferred from 002 — references auth.users)
CREATE TABLE app.company_support_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  UNIQUE(company_id, user_id)
);

-- Indexes
CREATE INDEX idx_memberships_user ON auth.company_memberships(user_id);
CREATE INDEX idx_memberships_company ON auth.company_memberships(company_id);
CREATE INDEX idx_memberships_role ON auth.company_memberships(company_id, role);
CREATE INDEX idx_auth_sessions_token ON auth.sessions(token);
CREATE INDEX idx_otps_phone ON auth.otps(phone, expires_at);
