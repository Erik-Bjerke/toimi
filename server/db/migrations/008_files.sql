-- 008_files.sql
-- File metadata table for Storage_Registry presigned-URL-only file management.

CREATE TABLE app.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key TEXT NOT NULL,
  bucket TEXT NOT NULL,
  provider TEXT NOT NULL,
  size INTEGER,
  content_type TEXT,
  upload_status TEXT NOT NULL DEFAULT 'pending' CHECK (upload_status IN ('pending', 'confirmed', 'failed')),
  entity_type TEXT,          -- e.g. 'user_photo', 'resource_photo', 'company_logo', 'document'
  entity_id UUID,            -- ID of the owning entity
  company_id UUID REFERENCES app.companies(id),
  uploaded_by UUID REFERENCES auth.users(id),
  replicated_to TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_files_entity ON app.files(entity_type, entity_id);
CREATE INDEX idx_files_company ON app.files(company_id);
CREATE INDEX idx_files_object_key ON app.files(object_key);
