-- app.resources (generic — replaces Dog model)
CREATE TABLE app.resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  name TEXT NOT NULL,
  photo TEXT,
  data JSONB NOT NULL DEFAULT '{}',
  owner_signature TEXT,
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE app.resource_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES app.resources(id),
  record_type TEXT NOT NULL,
  status TEXT,
  certificate TEXT,
  next_due_date DATE,
  next_titre_date DATE,
  name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.bookings (parent entity)
CREATE TABLE app.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  service_id UUID NOT NULL REFERENCES app.services(id),
  service_name TEXT NOT NULL,
  service_pricing INTEGER NOT NULL,
  total_price INTEGER NOT NULL,
  discounts TEXT[],
  comment TEXT,
  status TEXT,
  payment_method TEXT DEFAULT 'PAY_UPON_BOOKING',
  payment_id TEXT,
  payment_info JSONB,
  added_manually BOOLEAN DEFAULT FALSE,
  booked_by UUID REFERENCES auth.users(id),
  start_time TEXT,
  end_time TEXT,
  booking_mandate_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.service_sessions (formerly "walks")
-- Partitioned by created_at (monthly) — see 009_partitioning.sql for pg_partman config.
-- PK includes created_at because partitioned tables require the partition key in the PK.
CREATE TABLE app.service_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES app.bookings(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  service_id UUID NOT NULL REFERENCES app.services(id),
  service_name TEXT NOT NULL,
  service_pricing INTEGER NOT NULL,
  service_color TEXT DEFAULT '#DDD',
  booking_flow_type TEXT NOT NULL,
  timestamp BIGINT NOT NULL,
  price INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  start_time TEXT,
  end_time TEXT,
  payment_method TEXT DEFAULT 'PAY_UPON_BOOKING',
  payment_date TIMESTAMPTZ,
  used_payment_method TEXT,
  payment_intent TEXT,
  fee_transfer_id TEXT,
  paid_out_of_band BOOLEAN DEFAULT FALSE,
  invoice_id UUID,
  invoice_item_id UUID,
  payout_id UUID,
  payout_timestamp TIMESTAMPTZ,
  fee INTEGER,
  app_fee INTEGER,
  gateway_fee INTEGER,
  do_not_invoice BOOLEAN DEFAULT FALSE,
  refund_cost INTEGER,
  refund_cost_collection_date TIMESTAMPTZ,
  payout_note TEXT,
  refund_id TEXT,
  cancelled_by UUID REFERENCES auth.users(id),
  cancelled_by_admin BOOLEAN DEFAULT FALSE,
  cancelled_at TIMESTAMPTZ,
  rescheduled_by UUID REFERENCES auth.users(id),
  rescheduled_at TIMESTAMPTZ,
  rescheduled_from_ts BIGINT,
  assigned_staff UUID REFERENCES auth.users(id),
  comment TEXT,
  display_order BIGINT,
  check_in_time BIGINT,
  checked_in_by UUID REFERENCES auth.users(id),
  check_out_time BIGINT,
  checked_out_by UUID REFERENCES auth.users(id),
  pickup_address JSONB,
  dropoff_address JSONB,
  group_id UUID,
  booking_mandate_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- app.session_resources (many-to-many)
-- No FK to service_sessions: PostgreSQL does not support FK references to partitioned tables.
-- Referential integrity is enforced at the application layer.
CREATE TABLE app.session_resources (
  session_id UUID NOT NULL,
  resource_id UUID NOT NULL REFERENCES app.resources(id),
  PRIMARY KEY (session_id, resource_id)
);

-- app.session_tags
CREATE TABLE app.session_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  resource_id UUID NOT NULL REFERENCES app.resources(id),
  value TEXT NOT NULL
);

-- app.session_notes
CREATE TABLE app.session_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  resource_id UUID REFERENCES app.resources(id),
  timestamp BIGINT NOT NULL,
  note TEXT
);

-- app.status_transitions
CREATE TABLE app.status_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  triggered_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.booking_mandates (recurring bookings)
CREATE TABLE app.booking_mandates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  service_id UUID NOT NULL REFERENCES app.services(id),
  resource_ids UUID[] NOT NULL,
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('weekly', 'monthly_by_day', 'monthly_by_weekday', 'end_of_month')),
  schedule_config JSONB NOT NULL,
  skip_dates DATE[],
  start_date DATE NOT NULL,
  end_date DATE,
  payment_method TEXT,
  payment_timing TEXT DEFAULT 'advance',
  payment_interval TEXT DEFAULT 'monthly',
  lead_time_months INTEGER DEFAULT 3,
  enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.routes (pickup_first multi-stop grouping)
CREATE TABLE app.routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  name TEXT,
  date DATE NOT NULL,
  assigned_staff UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- app.route_stops (ordered sequence)
CREATE TABLE app.route_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES app.routes(id),
  session_id UUID NOT NULL,
  stop_order INTEGER NOT NULL,
  location JSONB,
  estimated_arrival TIMESTAMPTZ,
  stop_type TEXT DEFAULT 'pickup' CHECK (stop_type IN ('pickup', 'dropoff')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_sessions_user ON app.service_sessions(company_id, timestamp);
CREATE INDEX idx_sessions_booking ON app.service_sessions(booking_id);
CREATE INDEX idx_sessions_status ON app.service_sessions(company_id, status);
CREATE INDEX idx_resources_owner ON app.resources(owner_id, company_id);
CREATE INDEX idx_bookings_user ON app.bookings(user_id, company_id);
