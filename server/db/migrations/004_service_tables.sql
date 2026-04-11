-- app.services
CREATE TABLE app.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES app.companies(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  enabled BOOLEAN DEFAULT FALSE,
  pricing INTEGER NOT NULL DEFAULT 1000,
  color TEXT DEFAULT '#8bc34a',
  booking_flow_type TEXT NOT NULL DEFAULT 'pickup_first'
    CHECK (booking_flow_type IN ('drop_off_first', 'pickup_first', 'check_in_out', 'bidirectional')),
  hour TEXT DEFAULT '08:00',
  end_hour TEXT DEFAULT '16:00',
  cut_off_time INTEGER DEFAULT 12,
  fetch_times_enabled BOOLEAN DEFAULT FALSE,
  fetch_times_duration INTEGER DEFAULT 60 CHECK (fetch_times_duration IN (15, 30, 60, 120, 180)),
  fetch_times_mandatory BOOLEAN DEFAULT FALSE,
  fetch_times_format_24h BOOLEAN DEFAULT FALSE,
  fetch_times_prevent_overrun BOOLEAN DEFAULT FALSE,
  resources_limit INTEGER DEFAULT 10,
  large_resources_limit INTEGER DEFAULT 0,
  do_large_resources_limit BOOLEAN DEFAULT FALSE,
  daily_resources_limit_enabled BOOLEAN DEFAULT FALSE,
  minimum_bookings_at_once INTEGER DEFAULT 1,
  workdays INTEGER[] DEFAULT '{1,2,3,4,5}',
  display_order BIGINT,
  late_return_grace_hours INTEGER DEFAULT 0,
  late_return_fee_type TEXT CHECK (late_return_fee_type IN ('flat', 'per_hour', 'per_day')),
  late_return_fee_amount INTEGER DEFAULT 0,
  deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE app.service_daily_limits (
  service_id UUID NOT NULL REFERENCES app.services(id),
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  max_resources INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (service_id, weekday)
);

CREATE TABLE app.service_disabled_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES app.services(id),
  disabled_date DATE NOT NULL,
  UNIQUE(service_id, disabled_date)
);

CREATE TABLE app.service_discounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES app.services(id),
  discount_type TEXT NOT NULL CHECK (discount_type IN (
    'early_booking', 'late_booking', 'multiple_resources',
    'multiple_bookings', 'weekday'
  )),
  enabled BOOLEAN DEFAULT FALSE,
  config JSONB NOT NULL DEFAULT '{}',
  UNIQUE(service_id, discount_type)
);

CREATE TABLE app.service_cancellations (
  service_id UUID PRIMARY KEY REFERENCES app.services(id),
  cancellation_enabled BOOLEAN DEFAULT TRUE,
  cancellation_hours_before INTEGER DEFAULT 24,
  auto_refund BOOLEAN DEFAULT TRUE,
  auto_refund_hours INTEGER DEFAULT 24,
  rescheduling_enabled BOOLEAN DEFAULT TRUE,
  rescheduling_hours_before INTEGER DEFAULT 24
);

CREATE TABLE app.service_recurring_settings (
  service_id UUID PRIMARY KEY REFERENCES app.services(id),
  enabled BOOLEAN DEFAULT FALSE,
  override_price BOOLEAN DEFAULT FALSE,
  pricing INTEGER DEFAULT 1000,
  weekly_enabled BOOLEAN DEFAULT TRUE,
  end_of_month_enabled BOOLEAN DEFAULT FALSE,
  monthly_by_day_enabled BOOLEAN DEFAULT TRUE,
  monthly_by_weekday_enabled BOOLEAN DEFAULT TRUE,
  allow_client_reschedule BOOLEAN DEFAULT FALSE,
  allow_payment_timing_choice BOOLEAN DEFAULT FALSE,
  default_payment_timing TEXT DEFAULT 'advance',
  allow_payment_interval_choice BOOLEAN DEFAULT FALSE,
  default_payment_interval TEXT DEFAULT 'monthly',
  allow_payment_date_choice BOOLEAN DEFAULT FALSE,
  default_payment_day_of_week INTEGER DEFAULT 5,
  default_payment_day_of_month INTEGER DEFAULT 1,
  discounts JSONB DEFAULT '{}'
);

CREATE TABLE app.service_exclusions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES app.services(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('client', 'resource')),
  target_ids UUID[] NOT NULL,
  exclude_from TEXT DEFAULT 'booking',
  time_type TEXT DEFAULT 'wholeDay' CHECK (time_type IN ('wholeDay', 'timeRange')),
  date_type TEXT DEFAULT 'allDays' CHECK (date_type IN ('allDays', 'specificDates', 'daysOfWeek')),
  specific_dates DATE[],
  days_of_week INTEGER[],
  start_time TEXT,
  end_time TEXT,
  enabled BOOLEAN DEFAULT TRUE
);

CREATE TABLE app.custom_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES app.services(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('client', 'resource')),
  target_id UUID NOT NULL,
  price INTEGER NOT NULL,
  override_discounts BOOLEAN DEFAULT FALSE
);
