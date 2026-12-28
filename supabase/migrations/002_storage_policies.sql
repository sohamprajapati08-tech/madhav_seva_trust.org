-- ============================================================================
-- Madhav Seva Trust CMS — Supabase Storage Buckets & RLS Policies
-- Migration: 002_storage_policies.sql
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'cms-media',
    'cms-media',
    true,
    104857600, -- 100 MB max
    array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav'
    ]
  ),
  (
    'cms-documents',
    'cms-documents',
    false,
    10485760, -- 10 MB max
    array['application/pdf']
  )
on conflict (id) do nothing;

-- Public read access for published website media bucket only
create policy "cms_media_public_read"
on storage.objects for select
using (bucket_id = 'cms-media');

-- Authenticated CMS roles can upload to cms-media
create policy "cms_media_auth_upload"
on storage.objects for insert
with check (
  bucket_id = 'cms-media'
  and public.has_cms_role(array['owner','admin','editor','staff']::public.user_role[])
);

-- Editors/Admins/Owners can update media metadata/replace
create policy "cms_media_editor_update"
on storage.objects for update
using (
  bucket_id = 'cms-media'
  and public.has_cms_role(array['owner','admin','editor']::public.user_role[])
);

-- Only Owner/Admin can delete files from storage
create policy "cms_media_admin_delete"
on storage.objects for delete
using (
  bucket_id = 'cms-media'
  and public.has_cms_role(array['owner','admin']::public.user_role[])
);

-- Private documents bucket: only owner/admin/editor can read or upload
create policy "cms_docs_admin_read"
on storage.objects for select
using (
  bucket_id = 'cms-documents'
  and public.has_cms_role(array['owner','admin','editor']::public.user_role[])
);

create policy "cms_docs_admin_upload"
on storage.objects for insert
with check (
  bucket_id = 'cms-documents'
  and public.has_cms_role(array['owner','admin','editor']::public.user_role[])
);

create policy "cms_docs_admin_delete"
on storage.objects for delete
using (
  bucket_id = 'cms-documents'
  and public.has_cms_role(array['owner','admin']::public.user_role[])
);
