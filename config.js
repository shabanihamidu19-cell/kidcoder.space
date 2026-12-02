/**
 * KIDCODER SECRET VAULT — Configuration
 * 
 * IMPORTANT:
 * - Put ONLY the public anon key here.
 * - NEVER put the service_role key in any frontend file.
 * - After creating your Supabase project, replace the values below.
 */

window.KIDCODER_VAULT_CONFIG = {
  // Replace with your Supabase project URL
  SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co',

  // Replace with your Supabase anon/public key
  SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_KEY',

  // Storage bucket name (must match the one you create)
  STORAGE_BUCKET: 'kidcoder-vault',

  // Max file size in bytes (50 MB)
  MAX_FILE_SIZE: 50 * 1024 * 1024,

  // Allowed MIME types / extensions
  ALLOWED_TYPES: [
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
};
