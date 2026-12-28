-- ============================================================================
-- Madhav Seva Trust CMS — Normalized PostgreSQL Schema + RLS
-- Migration: 001_initial_schema.sql
-- Timezone default for festival scheduling: Asia/Kolkata
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('owner', 'admin', 'editor', 'staff');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.publish_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.media_kind as enum ('image', 'video', 'document', 'audio');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.nav_location as enum ('header', 'footer', 'social');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.registration_status as enum ('new', 'contacted', 'confirmed', 'archived');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- SHARED TRIGGERS
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Linked to Supabase auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role public.user_role not null default 'staff',
  is_active boolean not null default true,
  avatar_url text,
  phone text,
  last_login_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_role on public.profiles(role);

create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles
  where id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.has_cms_role(allowed_roles public.user_role[])
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and is_active = true
      and role = any(allowed_roles)
  );
$$;

-- Auto-create profile row when a new auth user signs up (least privilege: staff)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'staff',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. MEDIA LIBRARY
-- ----------------------------------------------------------------------------
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  storage_bucket text not null default 'cms-media',
  storage_path text not null,
  public_url text not null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 52428800),
  kind public.media_kind not null default 'image',
  alt_text text not null default '',
  caption text not null default '',
  width integer,
  height integer,
  duration_seconds numeric(10,2),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_media_kind on public.media(kind);

-- ----------------------------------------------------------------------------
-- 3. PAGES & PAGE SECTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  subtitle text not null default '',
  template text not null default 'standard',
  status public.publish_status not null default 'draft',
  is_system_page boolean not null default false,
  sort_order integer not null default 0,
  published_at timestamptz,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.page_sections (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  section_key text not null check (section_key ~ '^[a-z0-9_.-]+$'),
  section_type text not null default 'content',
  title text not null default '',
  subtitle text not null default '',
  description text not null default '',
  image_media_id uuid references public.media(id) on delete set null,
  image_url text not null default '',
  video_media_id uuid references public.media(id) on delete set null,
  video_url text not null default '',
  background_style text not null default '',
  button_label text not null default '',
  button_url text not null default '',
  config jsonb not null default '{}'::jsonb,
  is_visible boolean not null default true,
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  published_at timestamptz,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (page_id, section_key)
);

create index if not exists idx_page_sections_page_order on public.page_sections(page_id, sort_order);

-- ----------------------------------------------------------------------------
-- 4. SERVICES
-- ----------------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text not null default '',
  icon text not null default '✦',
  image_url text not null default '',
  link_url text not null default '',
  link_label text not null default 'વધુ જાણો →',
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 5. EVENTS & PROGRAMS
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_year integer check (event_year between 1900 and 2200),
  event_date_label text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  location text not null default '',
  description text not null default '',
  cover_image_url text not null default '',
  video_url text not null default '',
  registration_url text not null default '',
  is_featured boolean not null default false,
  media_items jsonb not null default '[]'::jsonb,
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_events_year on public.events(event_year desc, sort_order asc);

-- ----------------------------------------------------------------------------
-- 6. TIMELINE ITEMS (Home / About / Organization)
-- ----------------------------------------------------------------------------
create table if not exists public.timeline_items (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'home' check (scope in ('home', 'about', 'organization')),
  date_label text not null,
  title text not null,
  description text not null default '',
  image_url text not null default '',
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_timeline_scope_order on public.timeline_items(scope, sort_order);

-- ----------------------------------------------------------------------------
-- 7. GALLERY ALBUMS & ITEMS
-- ----------------------------------------------------------------------------
create table if not exists public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  description text not null default '',
  cover_image_url text not null default '',
  status public.publish_status not null default 'published',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references public.gallery_albums(id) on delete set null,
  category text not null default 'community' check (category ~ '^[a-z0-9-]+$'),
  title text not null,
  caption text not null default '',
  alt_text text not null default '',
  media_kind public.media_kind not null default 'image',
  image_url text not null default '',
  video_url text not null default '',
  is_featured boolean not null default false,
  is_wide boolean not null default false,
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_gallery_items_cat_order on public.gallery_items(category, sort_order);

-- ----------------------------------------------------------------------------
-- 8. FESTIVALS & FESTIVAL THEMES (Asia/Kolkata scheduling + priority rules)
-- ----------------------------------------------------------------------------
create table if not exists public.festivals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  greeting_text text not null default '',
  description text not null default '',
  banner_image_url text not null default '',
  starts_on date not null,
  ends_on date not null,
  timezone text not null default 'Asia/Kolkata',
  priority integer not null default 10 check (priority between 1 and 1000),
  is_enabled boolean not null default false,
  status public.publish_status not null default 'draft',
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (ends_on >= starts_on)
);

create index if not exists idx_festivals_schedule on public.festivals(is_enabled, status, starts_on, ends_on, priority desc);

create table if not exists public.festival_themes (
  id uuid primary key default gen_random_uuid(),
  festival_id uuid not null unique references public.festivals(id) on delete cascade,
  primary_color text not null default '#b88a3b',
  secondary_color text not null default '#172321',
  accent_color text not null default '#d96f32',
  background_style text not null default '',
  animation_preset text not null default 'none'
    check (animation_preset in ('none', 'diyas', 'garba-glow', 'kites', 'colors', 'snow', 'petals', 'sparkles')),
  banner_cta_label text not null default '',
  banner_cta_url text not null default '',
  audio_url text not null default '',
  audio_enabled_default boolean not null default false check (audio_enabled_default = false),
  respect_reduced_motion boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Helper: Returns the single highest-priority active festival theme for today in Asia/Kolkata
create or replace function public.get_active_festival_theme()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  with today_ist as (
    select (timezone('Asia/Kolkata', now()))::date as d
  )
  select to_jsonb(row_data) from (
    select
      f.id, f.slug, f.name, f.greeting_text, f.description,
      f.banner_image_url, f.starts_on, f.ends_on, f.timezone, f.priority,
      t.primary_color, t.secondary_color, t.accent_color,
      t.background_style, t.animation_preset,
      t.banner_cta_label, t.banner_cta_url,
      t.audio_url, false as audio_enabled_default,
      t.respect_reduced_motion, t.config
    from public.festivals f
    left join public.festival_themes t on t.festival_id = f.id
    cross join today_ist
    where f.is_enabled = true
      and f.status = 'published'
      and today_ist.d between f.starts_on and f.ends_on
    order by f.priority desc, f.starts_on desc, f.created_at desc
    limit 1
  ) row_data;
$$;

-- ----------------------------------------------------------------------------
-- 9. BANNERS (Sliders, Popups, Announcements, Campaigns)
-- ----------------------------------------------------------------------------
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  banner_type text not null default 'announcement'
    check (banner_type in ('hero_slider', 'announcement', 'campaign', 'popup')),
  badge_text text not null default '',
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  image_url text not null default '',
  cta_label text not null default '',
  cta_url text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  status public.publish_status not null default 'draft',
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 10. DONATIONS (Public config & approved links ONLY — NO card/UPI PIN/secrets)
-- ----------------------------------------------------------------------------
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  suggested_amount_inr integer check (suggested_amount_inr is null or suggested_amount_inr > 0),
  payment_provider text not null default 'razorpay_checkout'
    check (payment_provider in ('razorpay_checkout', 'approved_link', 'bank_info')),
  approved_payment_url text not null default '',
  instructions text not null default '',
  is_featured boolean not null default false,
  status public.publish_status not null default 'published',
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 11. REGISTRATIONS (Private — NEVER exposed publicly via RLS)
-- ----------------------------------------------------------------------------
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  registration_type text not null default 'samuhlagna'
    check (registration_type in ('samuhlagna', 'google_form_link', 'contact_inquiry', 'volunteer')),
  title text not null default '',
  form_url text not null default '',
  target_slots jsonb not null default '[]'::jsonb,
  applicant_name text not null default '',
  phone text not null default '',
  email text not null default '',
  city text not null default '',
  notes text not null default '',
  is_public_link boolean not null default false,
  status public.registration_status not null default 'new',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_registrations_type_status on public.registrations(registration_type, status);

-- ----------------------------------------------------------------------------
-- 12. CONTACT SETTINGS
-- ----------------------------------------------------------------------------
create table if not exists public.contact_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  label text not null,
  value text not null default '',
  is_public boolean not null default true,
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 13. NAVIGATION ITEMS (Header, Footer, Social)
-- ----------------------------------------------------------------------------
create table if not exists public.navigation_items (
  id uuid primary key default gen_random_uuid(),
  location public.nav_location not null default 'header',
  label text not null,
  url text not null,
  open_in_new_tab boolean not null default false,
  is_button boolean not null default false,
  is_visible boolean not null default true,
  sort_order integer not null default 0,
  parent_id uuid references public.navigation_items(id) on delete cascade,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_navigation_location_order on public.navigation_items(location, sort_order);

-- ----------------------------------------------------------------------------
-- 14. SITE SETTINGS (Theme, fonts, animations, branding, general config)
-- ----------------------------------------------------------------------------
create table if not exists public.site_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  category text not null default 'general'
    check (category in ('general', 'branding', 'theme', 'animation', 'features', 'marriage')),
  label text not null,
  value text not null default '',
  config jsonb not null default '{}'::jsonb,
  is_public boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 15. SEO SETTINGS (Per-page meta tags, OG image, canonical URL)
-- ----------------------------------------------------------------------------
create table if not exists public.seo_settings (
  id uuid primary key default gen_random_uuid(),
  page_slug text not null unique,
  meta_title text not null,
  meta_description text not null default '',
  canonical_url text not null default '',
  og_image_url text not null default '',
  robots text not null default 'index, follow',
  structured_data jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 16. ACTIVITY LOGS (Immutable audit trail — NO passwords/secrets stored)
-- ----------------------------------------------------------------------------
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null default '',
  actor_role text not null default '',
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  summary text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_logs_created_at on public.activity_logs(created_at desc);

-- ----------------------------------------------------------------------------
-- 17. CONTENT REVISIONS (Version history + restore support)
-- ----------------------------------------------------------------------------
create table if not exists public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id text not null,
  version_number integer not null default 1,
  snapshot jsonb not null,
  change_note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_content_revisions_entity on public.content_revisions(entity_type, entity_id, created_at desc);

-- Apply updated_at triggers
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'media', 'pages', 'page_sections', 'services', 'events',
    'timeline_items', 'gallery_albums', 'gallery_items', 'festivals',
    'festival_themes', 'banners', 'donations', 'registrations',
    'contact_settings', 'navigation_items', 'site_settings', 'seo_settings'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();', t, t);
  end loop;
end $$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — MANDATORY ON ALL TABLES
-- ============================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'media', 'pages', 'page_sections', 'services', 'events',
    'timeline_items', 'gallery_albums', 'gallery_items', 'festivals',
    'festival_themes', 'banners', 'donations', 'registrations',
    'contact_settings', 'navigation_items', 'site_settings', 'seo_settings',
    'activity_logs', 'content_revisions'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
  end loop;
end $$;

-- Profiles: users read own profile; owner/admin manage all profiles
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.has_cms_role(array['owner','admin']::public.user_role[]));
create policy "profiles_update_owner_only" on public.profiles
  for update using (public.has_cms_role(array['owner']::public.user_role[]))
  with check (public.has_cms_role(array['owner']::public.user_role[]));
create policy "profiles_update_own_safe" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- Public published-only read policies
create policy "pages_public_read" on public.pages
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "pages_admin_write" on public.pages
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "sections_public_read" on public.page_sections
  for select using ((status = 'published' and is_visible = true) or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "sections_admin_write" on public.page_sections
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "media_public_read" on public.media
  for select using (true);
create policy "media_staff_write" on public.media
  for insert with check (public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "media_admin_update_delete" on public.media
  for update using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));
create policy "media_admin_delete" on public.media
  for delete using (public.has_cms_role(array['owner','admin']::public.user_role[]));

create policy "services_public_read" on public.services
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "services_admin_write" on public.services
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "events_public_read" on public.events
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "events_admin_write" on public.events
  for all using (public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "timeline_public_read" on public.timeline_items
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "timeline_admin_write" on public.timeline_items
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "gallery_albums_public_read" on public.gallery_albums
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "gallery_albums_admin_write" on public.gallery_albums
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "gallery_items_public_read" on public.gallery_items
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "gallery_items_staff_write" on public.gallery_items
  for insert with check (public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "gallery_items_editor_update" on public.gallery_items
  for update using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));
create policy "gallery_items_admin_delete" on public.gallery_items
  for delete using (public.has_cms_role(array['owner','admin']::public.user_role[]));

create policy "festivals_public_read" on public.festivals
  for select using (
    (status = 'published' and is_enabled = true and (timezone('Asia/Kolkata', now()))::date between starts_on and ends_on)
    or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[])
  );
create policy "festivals_admin_write" on public.festivals
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "festival_themes_public_read" on public.festival_themes
  for select using (
    exists (
      select 1 from public.festivals f
      where f.id = festival_id
        and f.status = 'published'
        and f.is_enabled = true
        and (timezone('Asia/Kolkata', now()))::date between f.starts_on and f.ends_on
    )
    or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[])
  );
create policy "festival_themes_admin_write" on public.festival_themes
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "banners_public_read" on public.banners
  for select using ((status = 'published' and is_active = true) or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "banners_admin_write" on public.banners
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "donations_public_read" on public.donations
  for select using (status = 'published' or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "donations_admin_write" on public.donations
  for all using (public.has_cms_role(array['owner','admin']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin']::public.user_role[]));

-- Registrations: ONLY public Google Form links are readable by anon; private applicant rows NEVER public
create policy "registrations_public_links_read" on public.registrations
  for select using (
    (registration_type = 'google_form_link' and is_public_link = true)
    or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[])
  );
create policy "registrations_admin_write" on public.registrations
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "contact_public_read" on public.contact_settings
  for select using (is_public = true or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "contact_admin_write" on public.contact_settings
  for all using (public.has_cms_role(array['owner','admin']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin']::public.user_role[]));

create policy "navigation_public_read" on public.navigation_items
  for select using (is_visible = true or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "navigation_admin_write" on public.navigation_items
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

create policy "site_settings_public_read" on public.site_settings
  for select using (is_public = true or public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));
create policy "site_settings_admin_write" on public.site_settings
  for all using (public.has_cms_role(array['owner','admin']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin']::public.user_role[]));

create policy "seo_public_read" on public.seo_settings
  for select using (true);
create policy "seo_admin_write" on public.seo_settings
  for all using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]))
  with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));

-- Activity Logs: owner/admin read only; insert by authenticated CMS roles
create policy "activity_logs_admin_read" on public.activity_logs
  for select using (public.has_cms_role(array['owner','admin']::public.user_role[]));
create policy "activity_logs_insert_auth" on public.activity_logs
  for insert with check (public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[]));

-- Content Revisions: owner/admin/editor read; owner/admin restore (via insert/update)
create policy "revisions_editor_read" on public.content_revisions
  for select using (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));
create policy "revisions_editor_insert" on public.content_revisions
  for insert with check (public.has_cms_role(array['owner','admin','editor']::public.user_role[]));
