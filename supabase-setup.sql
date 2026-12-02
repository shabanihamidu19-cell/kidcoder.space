-- ============================================================
-- KIDCODER SECRET VAULT — Supabase Setup
-- Run this entire script in the Supabase SQL Editor
-- ============================================================

-- 1. Create folders table
CREATE TABLE IF NOT EXISTS public.folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  parent_id UUID REFERENCES public.folders(id) ON DELETE CASCADE,
  path TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create files table (NO delete policy will be created)
CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  folder_id UUID REFERENCES public.folders(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL UNIQUE,
  size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT,
  category TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_files_folder_id ON public.files(folder_id);
CREATE INDEX IF NOT EXISTS idx_files_name ON public.files(name);
CREATE INDEX IF NOT EXISTS idx_files_category ON public.files(category);
CREATE INDEX IF NOT EXISTS idx_folders_parent_id ON public.folders(parent_id);
CREATE INDEX IF NOT EXISTS idx_folders_path ON public.folders(path);

-- 3. Enable Row Level Security
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies — ONLY authenticated users can access
-- (Since public signup is disabled, only the single admin can ever authenticate)

-- Folders: full access for authenticated (except we will not expose delete in UI)
CREATE POLICY "Authenticated users can select folders"
  ON public.folders FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert folders"
  ON public.folders FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update folders"
  ON public.folders FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- IMPORTANT: No DELETE policy for folders (or intentionally omit it)
-- If you ever need cleanup, do it manually from Supabase dashboard as service_role.

-- Files: select, insert, update only — NO DELETE
CREATE POLICY "Authenticated users can select files"
  ON public.files FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert files"
  ON public.files FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update files"
  ON public.files FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- NO DELETE POLICY for files. Files cannot be deleted via the API by the client.

-- 5. Storage Bucket (private)
-- Create the bucket via Dashboard or run:
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kidcoder-vault',
  'kidcoder-vault',
  false,                          -- PRIVATE
  52428800,                       -- 50 MB
  ARRAY[
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'text/html',
    'text/css',
    'text/javascript',
    'application/javascript',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800;

-- 6. Storage Policies (private, authenticated only)
-- Allow authenticated users to upload
CREATE POLICY "Authenticated can upload to kidcoder-vault"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'kidcoder-vault');

-- Allow authenticated users to read (needed for signed URLs)
CREATE POLICY "Authenticated can read from kidcoder-vault"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'kidcoder-vault');

-- Allow authenticated users to update (for rename / overwrite if needed)
CREATE POLICY "Authenticated can update kidcoder-vault objects"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'kidcoder-vault');

-- NO DELETE POLICY on storage.objects for this bucket.
-- Files remain permanently in storage.

-- 7. Seed the required folder structure
INSERT INTO public.folders (name, parent_id, path) VALUES
  ('WEB_DEVELOPMENT', NULL, 'WEB_DEVELOPMENT'),
  ('PROGRAMMING_NOTES', NULL, 'PROGRAMMING_NOTES'),
  ('LEARNING_RESOURCES', NULL, 'LEARNING_RESOURCES'),
  ('PROJECTS', NULL, 'PROJECTS'),
  ('AI_AND_PROMPTS', NULL, 'AI_AND_PROMPTS'),
  ('DOCUMENTS', NULL, 'DOCUMENTS'),
  ('ARCHIVES', NULL, 'ARCHIVES')
ON CONFLICT (path) DO NOTHING;

-- Subfolders under WEB_DEVELOPMENT
WITH parent AS (SELECT id FROM public.folders WHERE path = 'WEB_DEVELOPMENT')
INSERT INTO public.folders (name, parent_id, path)
SELECT v.name, parent.id, 'WEB_DEVELOPMENT/' || v.name
FROM parent,
     (VALUES ('HTML'), ('CSS'), ('JAVASCRIPT'), ('REACT'), ('BACKEND')) AS v(name)
ON CONFLICT (path) DO NOTHING;

-- Subfolders under PROJECTS
WITH parent AS (SELECT id FROM public.folders WHERE path = 'PROJECTS')
INSERT INTO public.folders (name, parent_id, path)
SELECT v.name, parent.id, 'PROJECTS/' || v.name
FROM parent,
     (VALUES ('SKONGA_AI'), ('SKONGA_ACADEMY'), ('OTHER_PROJECTS')) AS v(name)
ON CONFLICT (path) DO NOTHING;

-- ============================================================
-- FINAL SECURITY CHECKLIST (do these in Supabase Dashboard)
-- ============================================================
-- 1. Authentication → Providers → Email: Enable
-- 2. Authentication → Settings → Disable "Enable email confirmations" if you want instant login
-- 3. Authentication → Settings → Disable public sign-ups ("Allow new users to sign up" = OFF)
-- 4. Create ONE user manually: Authentication → Users → Add user
-- 5. Project Settings → API → Copy Project URL and anon public key into config.js
-- 6. NEVER put the service_role key in any frontend file
-- ============================================================
