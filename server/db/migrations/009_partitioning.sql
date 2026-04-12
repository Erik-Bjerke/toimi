-- 009_partitioning.sql
-- Set up pg_partman-based monthly partitioning for high-growth tables.
-- Requires: pg_partman and pg_cron extensions (installed in 000_extensions.sql).
--
-- IMPORTANT: pg_partman's create_parent() converts an existing table into a
-- partitioned parent. The table must already exist (created in earlier migrations).
-- Existing data is migrated into the appropriate child partitions automatically
-- when partition_data_proc() is called.
--
-- Strategy:
--   - service_sessions: monthly by created_at, retain 24 months
--   - chat_messages:    monthly by created_at, retain 12 months
--   - audit_log:        monthly by created_at, retain 36 months

-- ============================================================
-- 1. PARTITION app.service_sessions (monthly by created_at)
-- ============================================================

-- Create the partman parent configuration.
-- p_parent_table:  schema-qualified table name
-- p_control:       the column to partition on
-- p_interval:      partition interval (1 month)
-- p_premake:       number of future partitions to pre-create
SELECT partman.create_parent(
  p_parent_table := 'app.service_sessions',
  p_control      := 'created_at',
  p_interval     := '1 month',
  p_premake      := 3
);

-- Set retention: drop partitions older than 24 months
UPDATE partman.part_config
SET retention         = '24 months',
    retention_keep_table = false
WHERE parent_table = 'app.service_sessions';

-- ============================================================
-- 2. PARTITION app.chat_messages (monthly by created_at)
-- ============================================================

SELECT partman.create_parent(
  p_parent_table := 'app.chat_messages',
  p_control      := 'created_at',
  p_interval     := '1 month',
  p_premake      := 3
);

-- Set retention: drop partitions older than 12 months
UPDATE partman.part_config
SET retention         = '12 months',
    retention_keep_table = false
WHERE parent_table = 'app.chat_messages';

-- ============================================================
-- 3. PARTITION events.audit_log (monthly by created_at)
-- ============================================================

SELECT partman.create_parent(
  p_parent_table := 'events.audit_log',
  p_control      := 'created_at',
  p_interval     := '1 month',
  p_premake      := 3
);

-- Set retention: drop partitions older than 36 months (compliance)
UPDATE partman.part_config
SET retention         = '36 months',
    retention_keep_table = false
WHERE parent_table = 'events.audit_log';

-- ============================================================
-- 4. MIGRATE EXISTING DATA INTO PARTITIONS
-- ============================================================

-- Move any pre-existing rows from the default partition into the correct
-- child partitions. This is safe to run on empty tables (no-op).
CALL partman.partition_data_proc('app.service_sessions');
CALL partman.partition_data_proc('app.chat_messages');
CALL partman.partition_data_proc('events.audit_log');

-- ============================================================
-- 5. SCHEDULE pg_partman MAINTENANCE VIA pg_cron
-- ============================================================

-- Run maintenance every hour: creates new partitions, drops expired ones.
SELECT cron.schedule(
  'partman-maintenance',
  '0 * * * *',
  $$CALL partman.run_maintenance_proc()$$
);
