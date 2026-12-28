# Madhav Seva Trust CMS — Deployment, Security & Recovery Guide

## 1. Architecture Overview
- **Public Website:** Existing HTML/CSS/JS pages preserved (`index.html`, `about.html`, `services.html`, `gallery.html`, `donation.html`, `contact.html`).
- **New Admin Panel:** Served at `/admin` (`admin/index.html`, `css/admin-pro.css`, `js/admin-pro.js`, `js/admin-config.js`) with all 20 requested modules.
- **Legacy Admin Fallback:** `/admin.html` remains intact.
- **Database & Auth (Target Production Stack):** Supabase PostgreSQL + Auth + Storage + Edge Functions (`supabase/`).
- **Existing Live Backend Fallback:** Netlify Functions + Netlify Blobs (`/api/site-cms`) + Razorpay Donations (`netlify/functions/razorpay-payments.mjs`).

## 2. Supabase Setup Steps
1. Create a new Supabase project (recommended region: **Mumbai / ap-south-1**).
2. Run SQL migrations in **Supabase SQL Editor** in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_storage_policies.sql`
   - `supabase/seed.sql` (verified existing Madhav Seva Trust data only)
3. Create the Owner account in **Authentication → Users**, then promote that user in SQL Editor:
   ```sql
   update public.profiles
   set role = 'owner', is_active = true
   where email = 'YOUR_OWNER_EMAIL';
   ```
4. Deploy Edge Functions using Supabase CLI:
   ```bash
   supabase functions deploy public-cms
   supabase functions deploy admin-api
   ```
5. Set Edge Function secrets (NEVER put `service_role` in frontend code):
   ```bash
   supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
   ```
6. Update public-only values in `js/admin-config.js`:
   - `supabaseUrl`: `https://YOUR_PROJECT_REF.supabase.co`
   - `supabaseAnonKey`: your public `anon` key

## 3. Netlify Deployment Steps
1. Push repository to GitHub connected to Netlify.
2. Confirm `netlify.toml` is present (routes `/admin` → `/admin/index.html`, enforces HSTS, CSP, `X-Frame-Options: DENY`, `X-Robots-Tag: noindex, nofollow` on `/admin*`).
3. Keep existing Netlify environment variables:
   - `ADMIN_PIN` (12+ chars, for Netlify Blobs CMS fallback)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
4. Trigger deploy. Open `https://madhavsevatrustgandhinagar.netlify.app/admin`.

## 4. Security Checklist
- [x] Row Level Security (RLS) enabled on all 20 Supabase tables.
- [x] Public (`anon`) access restricted to published content only; private registrations NEVER public.
- [x] No `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN`, or `RAZORPAY_KEY_SECRET` stored in HTML, JS, or GitHub.
- [x] All admin inputs rendered with HTML escaping (`esc()`) to prevent XSS.
- [x] Upload validation checks MIME type and file size (and server-side magic byte signature in Netlify Functions).
- [x] Security headers configured in `netlify.toml` (HSTS, CSP, nosniff, DENY framing, Referrer-Policy).
- [x] Festival theme sound is strictly **OFF by default** and respects `prefers-reduced-motion`.
- [x] Timezone locked to `Asia/Kolkata` for festival scheduling.
- [x] Admin routes send `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow`.

## 5. Backup & Recovery Process
1. **In-App CMS Backup:** Open `/admin` → **Backup & Restore** → **Download Full JSON Backup**. Store securely offline or in encrypted cloud storage.
2. **PostgreSQL Scheduled Backup (Supabase):** Enable automated daily backups in Supabase Project Settings → Database → Backups (or run `pg_dump` in a secured server/CI workflow with `SUPABASE_DB_URL`).
3. **Media Backup:** Periodically sync the `cms-media` Supabase Storage bucket (or Netlify Blobs `madhav-seva-trust-media`).
4. **Restore:** Upload the JSON backup in `/admin` → **Backup & Restore** → **Restore Backup**, verify all pages and gallery items, then check Activity Logs.

## 6. Testing Checklist
- Desktop, Android mobile, and tablet responsive layout for `/admin` and all 6 public pages.
- Auth: Supabase login/reset + Netlify PIN login + logout + unauthorized access rejection.
- RBAC: Owner vs Admin vs Editor vs Staff permissions enforced via RLS.
- Festival Scheduler: Active window in `Asia/Kolkata`, priority conflict resolution, expired theme auto-clears, audio off by default, reduced motion respected.
- Media Uploads: Valid JPEG/PNG/WebP/MP4 accepted; spoofed/oversized files rejected.
- Donations: Razorpay test payment completes without exposing secret keys.
- Automated checks: Run `node --test` (all tests must pass).
