-- 010_super_admin_root.sql
-- Create the single "root" super admin user with default password ChangeMe100%.
-- Uses pgcrypto crypt + gen_salt for bcrypt hashing.
-- Enforces uniqueness: only one super admin can exist.

-- Insert root super admin (skip if already exists)
INSERT INTO auth.users (name, phone, email, password_hash, is_super_admin)
VALUES (
  'root',
  '+0000000000',
  'root@localhost',
  crypt('ChangeMe100%', gen_salt('bf')),
  TRUE
)
ON CONFLICT (phone) DO NOTHING;

-- Create a unique partial index to enforce only one super admin
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_super_admin
  ON auth.users (is_super_admin)
  WHERE is_super_admin = TRUE;
