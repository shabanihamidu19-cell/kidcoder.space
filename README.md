# kidcoder.space

Digital home of **Shabani Hamidu** (KidCoder Tz)

Developer • Creator • Explorer from **Spencon, Kibiti — Pwani**, Tanzania.

## Live site

https://shabanihamidu19-cell.github.io/kidcoder.space/

## Features

- Animated hero photo series (professional crossfade)
- About + location
- Gallery with filters + lightbox
- Projects: SKONGA AI, SKONGA ACADEMY, Experiments
- Journey timeline
- Honest skill stack
- Connect section
- **KIDCODER SECRET VAULT** (private file CMS)

Built with pure HTML + CSS + Vanilla JS + Supabase.

---

## KIDCODER SECRET VAULT

Private cloud file-management system hidden inside the portfolio.

### How to enter

1. **Secret gesture**: Click the first personal profile photo (hero) **7 times** in a row.
2. **Alternative URL**: `/vault.html` (still requires authentication).

### Setup (required once)

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** → New query → paste the entire contents of `supabase-setup.sql` → Run.
3. In **Authentication → Settings**:
   - Disable “Allow new users to sign up”.
   - (Optional) Disable email confirmations for faster login.
4. **Authentication → Users → Add user** → create your single admin account.
5. **Project Settings → API** → copy:
   - Project URL
   - `anon` `public` key
6. Open `config.js` in this repository and replace the two placeholders:
   ```js
   SUPABASE_URL: 'https://xxxx.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOi...'
   ```
7. Commit & push. GitHub Pages will update automatically.

### Security notes

- Only the **anon** key is used in the frontend.
- **Never** put the `service_role` key in any file in this repo.
- Storage bucket is **private**. Files are served only via short-lived signed URLs.
- Row Level Security is enabled. Only authenticated users can read/write.
- **No delete functionality** exists in the UI or in the RLS policies. Files stay forever.

### Supported file types

PDF, ZIP, HTML, CSS, JavaScript, TXT, DOC/DOCX, Images (jpg/png/gif/webp/svg), Videos (mp4/webm).

### Folder structure (pre-seeded)

```
KIDCODER_VAULT/
├── WEB_DEVELOPMENT/
│   ├── HTML/
│   ├── CSS/
│   ├── JAVASCRIPT/
│   ├── REACT/
│   └── BACKEND/
├── PROGRAMMING_NOTES/
├── LEARNING_RESOURCES/
├── PROJECTS/
│   ├── SKONGA_AI/
│   ├── SKONGA_ACADEMY/
│   └── OTHER_PROJECTS/
├── AI_AND_PROMPTS/
├── DOCUMENTS/
└── ARCHIVES/
```

You can create additional folders anytime from the dashboard.
