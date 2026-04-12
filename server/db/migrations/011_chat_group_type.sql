-- Add type column to chat_groups for broadcast channel support
ALTER TABLE app.chat_groups
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'group'
  CHECK (type IN ('group', 'broadcast'));

-- Add description column
ALTER TABLE app.chat_groups
  ADD COLUMN IF NOT EXISTS description TEXT;
