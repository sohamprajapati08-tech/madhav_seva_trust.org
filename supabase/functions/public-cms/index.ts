// Supabase Edge Function: public-cms
// Returns ONLY published CMS content and the active festival theme (Asia/Kolkata).
// Never exposes private registrations, activity logs, drafts, or secrets.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabase = createClient(supabaseUrl, anonKey);

    const [
      pages,
      services,
      events,
      timeline,
      gallery,
      banners,
      donations,
      contact,
      navigation,
      siteSettings,
      seo,
      activeFestival,
    ] = await Promise.all([
      supabase.from("pages").select("id,slug,title,subtitle,sort_order").eq("status", "published").order("sort_order"),
      supabase.from("services").select("id,title,slug,description,icon,image_url,link_url,link_label,sort_order").eq("status", "published").order("sort_order"),
      supabase.from("events").select("id,title,event_year,event_date_label,location,description,cover_image_url,video_url,registration_url,media_items,sort_order").eq("status", "published").order("event_year", { ascending: false }).order("sort_order"),
      supabase.from("timeline_items").select("id,scope,date_label,title,description,image_url,sort_order").eq("status", "published").order("sort_order"),
      supabase.from("gallery_items").select("id,category,title,caption,alt_text,media_kind,image_url,video_url,is_featured,is_wide,sort_order").eq("status", "published").order("sort_order"),
      supabase.from("banners").select("id,banner_type,badge_text,title,subtitle,description,image_url,cta_label,cta_url,config,sort_order").eq("status", "published").eq("is_active", true).order("sort_order"),
      supabase.from("donations").select("id,title,description,suggested_amount_inr,payment_provider,approved_payment_url,instructions,is_featured,sort_order").eq("status", "published").order("sort_order"),
      supabase.from("contact_settings").select("setting_key,label,value").eq("is_public", true).order("sort_order"),
      supabase.from("navigation_items").select("id,location,label,url,open_in_new_tab,is_button,sort_order").eq("is_visible", true).order("sort_order"),
      supabase.from("site_settings").select("setting_key,category,label,value,config").eq("is_public", true),
      supabase.from("seo_settings").select("page_slug,meta_title,meta_description,canonical_url,og_image_url,robots"),
      supabase.rpc("get_active_festival_theme"),
    ]);

    return new Response(
      JSON.stringify({
        timezone: "Asia/Kolkata",
        pages: pages.data ?? [],
        services: services.data ?? [],
        events: events.data ?? [],
        timeline: timeline.data ?? [],
        gallery: gallery.data ?? [],
        banners: banners.data ?? [],
        donations: donations.data ?? [],
        contact: contact.data ?? [],
        navigation: navigation.data ?? [],
        site_settings: siteSettings.data ?? [],
        seo: seo.data ?? [],
        active_festival: activeFestival.data ?? null,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch (err) {
    console.error("public-cms error:", err);
    return new Response(JSON.stringify({ error: "Failed to load public CMS data." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
