/**
 * Madhav Seva Trust CMS — Frontend Public Config
 *
 * SECURITY RULE:
 * - Only put your PUBLIC Supabase URL and ANON KEY here (RLS enforces security).
 * - NEVER put SUPABASE_SERVICE_ROLE_KEY, ADMIN_PIN, or RAZORPAY_KEY_SECRET here.
 *
 * When SUPABASE_URL and SUPABASE_ANON_KEY are blank, the Admin Panel safely
 * connects to the existing Netlify Blobs backend (`/api/site-cms`).
 */
window.MST_CMS_CONFIG = {
  supabaseUrl: "https://vmpahxnzobtkuiarklwg.supabase.co",
  supabaseAnonKey: "sb_publishable_LJ68LcCSJ80eniH2DZZwww_Ngz-sz0W",
  supabaseStorageBucket: "cms-media",
  netlifyCmsApi: "/api/site-cms",
  siteUrl: "https://madhavsevatrustgandhinagar.netlify.app",
  timezone: "Asia/Kolkata",
  maxUploadBytes: 100 * 1024 * 1024, // 100 MB limit for Supabase Storage uploads (4 MB for legacy Netlify Function)
  allowedMimeTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm"
  ]
};
