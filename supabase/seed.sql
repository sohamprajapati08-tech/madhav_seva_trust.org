-- ============================================================================
-- Madhav Seva Trust CMS — Safe Seed Data (ONLY verified existing website data)
-- Never invent trust information or publish sample data as real information.
-- ============================================================================

-- 1. Core System Pages
insert into public.pages (slug, title, subtitle, status, is_system_page, sort_order)
values
  ('home', 'હોમ', 'માધવ સેવા ટ્રસ્ટ — સમાજ સેવા અને સમૂહલગ્ન', 'published', true, 1),
  ('about', 'અમારા વિશે', 'સેવા, સંસ્કાર અને સમાજ', 'published', true, 2),
  ('services', 'સેવાઓ', 'સેવાના ત્રણ સ્તંભ અને સમૂહલગ્ન 2027', 'published', true, 3),
  ('gallery', 'ગેલેરી', 'ફોટો અને વિડિયો ગેલેરી', 'published', true, 4),
  ('donation', 'દાન', 'સેવામાં સહયોગ', 'published', true, 5),
  ('contact', 'સંપર્ક', 'સેવા માટે સંપર્ક કરો', 'published', true, 6)
on conflict (slug) do nothing;

-- 2. Verified Gallery Albums
insert into public.gallery_albums (slug, name, description, status, sort_order)
values
  ('samuhlagna', 'સમૂહલગ્ન', 'સમૂહલગ્નોત્સવ અને પોસ્ટર્સ', 'published', 1),
  ('service', 'સેવા', 'સામાજિક અને સંગઠનાત્મક સેવા કાર્યો', 'published', 2),
  ('community', 'સમાજ', 'જ્ઞાતિ સ્નેહમિલન અને સામાજિક કાર્યક્રમો', 'published', 3)
on conflict (slug) do nothing;

-- 3. Verified Navigation Items (Header / Footer / Social)
insert into public.navigation_items (location, label, url, is_visible, sort_order)
values
  ('header', 'હોમ', 'index.html', true, 1),
  ('header', 'અમારા વિશે', 'about.html', true, 2),
  ('header', 'સેવાઓ', 'services.html', true, 3),
  ('header', 'ગેલેરી', 'gallery.html', true, 4),
  ('header', 'દાન', 'donation.html', true, 5),
  ('header', 'સંપર્ક', 'contact.html', true, 6),
  ('footer', 'પરિચય', 'about.html', true, 1),
  ('footer', 'સેવાઓ', 'services.html', true, 2),
  ('footer', 'ગેલેરી', 'gallery.html', true, 3),
  ('footer', 'સંપર્ક', 'contact.html', true, 4)
on conflict do nothing;

-- 4. Verified Contact Settings (from existing index.html & contact.html)
insert into public.contact_settings (setting_key, label, value, is_public, sort_order)
values
  ('brand_name', 'ટ્રસ્ટનું નામ', 'માધવ સેવા ટ્રસ્ટ', true, 1),
  ('phone', 'ફોન નંબર', '+91 99982 01643', true, 2),
  ('whatsapp_url', 'WhatsApp લિંક', 'https://wa.me/919998201643', true, 3),
  ('address', 'સરનામું', 'ગાંધીનગર · ધડુસિયા મઠ, બાયડ', true, 4),
  ('footer_blessing', 'ફૂટર આશીર્વાદ', '॥ જય શ્રી ગુરુ ॥', true, 5)
on conflict (setting_key) do nothing;

-- 5. Site Settings (Theme defaults + timezone)
insert into public.site_settings (setting_key, category, label, value, config, is_public)
values
  ('timezone', 'general', 'Default Timezone', 'Asia/Kolkata', '{}'::jsonb, true),
  ('brand_tagline', 'branding', 'Tagline', 'સેવા • સંસ્કાર • સમાજ', '{}'::jsonb, true),
  ('theme_primary_color', 'theme', 'Primary Gold Accent', '#b88a3b', '{}'::jsonb, true),
  ('theme_ink_color', 'theme', 'Primary Ink / Dark', '#172321', '{}'::jsonb, true),
  ('theme_accent_color', 'theme', 'Accent Orange', '#d96f32', '{}'::jsonb, true),
  ('reduce_motion_respect', 'animation', 'Respect prefers-reduced-motion', 'true', '{}'::jsonb, true)
on conflict (setting_key) do nothing;

-- 6. SEO Settings (matching existing HTML meta tags)
insert into public.seo_settings (page_slug, meta_title, meta_description, canonical_url)
values
  ('home', 'માધવ સેવા ટ્રસ્ટ | સમાજ સેવા અને સમૂહલગ્ન', 'માધવ સેવા ટ્રસ્ટ — સમાજ સેવા, સંસ્કૃતિ અને સમૂહલગ્ન ૨૦૨૭.', 'https://madhavsevatrustgandhinagar.netlify.app/'),
  ('about', 'પરિચય | માધવ સેવા ટ્રસ્ટ', 'ભરતગિરી બાબુગિરી ગોસ્વામી — સમાજ સેવા, સંસ્કાર અને સમાજ માટેનો પરિચય.', 'https://madhavsevatrustgandhinagar.netlify.app/about.html'),
  ('services', 'સેવાઓ | માધવ સેવા ટ્રસ્ટ', 'ભરતગિરી ગોસ્વામી — સમાજ સેવા, સેવાના ત્રણ સ્તંભ અને સમૂહલગ્ન 2027.', 'https://madhavsevatrustgandhinagar.netlify.app/services.html'),
  ('gallery', 'ગેલેરી | માધવ સેવા ટ્રસ્ટ', 'ભરતગિરી ગોસ્વામીના સમૂહલગ્ન moments અને memories.', 'https://madhavsevatrustgandhinagar.netlify.app/gallery.html'),
  ('donation', 'દાન | માધવ સેવા ટ્રસ્ટ', 'ભરતગિરી ગોસ્વામી માટે દાન — સમૂહલગ્ન અને સમાજ સેવા માટે સહયોગ.', 'https://madhavsevatrustgandhinagar.netlify.app/donation.html'),
  ('contact', 'સંપર્ક | માધવ સેવા ટ્રસ્ટ', 'ભરતગિરી ગોસ્વામી સાથે સંપર્ક કરો અને સમૂહલગ્ન માટે નોંધણી કરો.', 'https://madhavsevatrustgandhinagar.netlify.app/contact.html')
on conflict (page_slug) do nothing;

-- 7. Festival Templates (DISABLED by default — owner configures dates & enables)
insert into public.festivals (slug, name, greeting_text, starts_on, ends_on, priority, is_enabled, status)
values
  ('diwali', 'દિવાળી (Diwali)', 'દિવાળીની હાર્દિક શુભેચ્છાઓ', '2027-10-28', '2027-11-02', 50, false, 'draft'),
  ('navratri', 'નવરાત્રિ (Navratri)', 'નવરાત્રિની હાર્દિક શુભેચ્છાઓ', '2027-09-30', '2027-10-09', 45, false, 'draft'),
  ('uttarayan', 'ઉત્તરાયણ (Uttarayan)', 'ઉત્તરાયણ / મકરસંક્રાંતિની શુભેચ્છાઓ', '2027-01-13', '2027-01-15', 40, false, 'draft'),
  ('holi', 'હોળી - ધુળેટી (Holi)', 'હોળી અને ધુળેટીની શુભેચ્છાઓ', '2027-03-21', '2027-03-23', 40, false, 'draft'),
  ('christmas', 'નાતાલ (Christmas)', 'Merry Christmas', '2026-12-24', '2026-12-26', 35, false, 'draft')
on conflict (slug) do nothing;

insert into public.festival_themes (festival_id, primary_color, secondary_color, accent_color, animation_preset)
select id, '#d4af37', '#2b1810', '#ff8c00', 'diyas' from public.festivals where slug = 'diwali'
on conflict (festival_id) do nothing;
insert into public.festival_themes (festival_id, primary_color, secondary_color, accent_color, animation_preset)
select id, '#e63946', '#2a0845', '#f4a261', 'garba-glow' from public.festivals where slug = 'navratri'
on conflict (festival_id) do nothing;
insert into public.festival_themes (festival_id, primary_color, secondary_color, accent_color, animation_preset)
select id, '#f77f00', '#003049', '#fcbf49', 'kites' from public.festivals where slug = 'uttarayan'
on conflict (festival_id) do nothing;
insert into public.festival_themes (festival_id, primary_color, secondary_color, accent_color, animation_preset)
select id, '#d81b60', '#1e293b', '#00acc1', 'colors' from public.festivals where slug = 'holi'
on conflict (festival_id) do nothing;
insert into public.festival_themes (festival_id, primary_color, secondary_color, accent_color, animation_preset)
select id, '#1b4332', '#7f1d1d', '#d4af37', 'snow' from public.festivals where slug = 'christmas'
on conflict (festival_id) do nothing;
