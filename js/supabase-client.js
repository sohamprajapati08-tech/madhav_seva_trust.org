/**
 * Madhav Seva Trust — Zero-Dependency Supabase REST / Auth / Storage Adapter
 *
 * Uses Supabase REST API (PostgREST), GoTrue Auth API, and Storage API directly
 * via fetch — no external CDN script required (CSP-safe!).
 *
 * Security:
 * - Uses ONLY public SUPABASE_URL + SUPABASE_ANON_KEY.
 * - Never exposes SUPABASE_SERVICE_ROLE_KEY in frontend code.
 * - All table permissions are strictly enforced by PostgreSQL RLS.
 */
(() => {
  "use strict";

  const SESSION_KEY = "mst_supabase_session_v1";

  function cfg() {
    const c = window.MST_CMS_CONFIG || {};
    return {
      url: String(c.supabaseUrl || "").replace(/\/+$/, ""),
      anonKey: String(c.supabaseAnonKey || "").trim(),
      bucket: String(c.supabaseStorageBucket || "cms-media"),
    };
  }

  function isConfigured() {
    const { url, anonKey } = cfg();
    return Boolean(url && anonKey && /^https:\/\//i.test(url));
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed?.access_token) return null;
      if (parsed.expires_at && Date.now() > parsed.expires_at * 1000) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function setSession(data) {
    if (!data?.access_token) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    const expiresAt = data.expires_at || Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      access_token: data.access_token,
      refresh_token: data.refresh_token || "",
      expires_at: expiresAt,
      user: data.user || null,
    }));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function headers(extra = {}, useAuth = true) {
    const { anonKey } = cfg();
    const h = new Headers({
      apikey: anonKey,
      "Content-Type": "application/json",
      ...extra,
    });
    const session = useAuth ? getSession() : null;
    if (session?.access_token) {
      h.set("Authorization", `Bearer ${session.access_token}`);
    } else if (anonKey) {
      h.set("Authorization", `Bearer ${anonKey}`);
    }
    return h;
  }

  async function request(path, options = {}, useAuth = true) {
    const { url } = cfg();
    if (!url) throw new Error("Supabase URL is not configured.");
    const res = await fetch(`${url}${path}`, {
      ...options,
      headers: headers(options.headers || {}, useAuth),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const msg = (data && (data.msg || data.message || data.error_description || data.error)) || `Supabase HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data;
  }

  // ---- AUTH ----
  async function signIn(email, password) {
    const data = await request("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }, false);
    setSession(data);
    const profile = await fetchMyProfile(data.user?.id).catch(() => null);
    return { user: data.user, profile };
  }

  async function sendPasswordReset(email) {
    return request("/auth/v1/recover", {
      method: "POST",
      body: JSON.stringify({ email }),
    }, false);
  }

  async function signOut() {
    try {
      await request("/auth/v1/logout", { method: "POST" }, true);
    } catch {
      /* ignore network errors on logout */
    }
    clearSession();
  }

  async function fetchMyProfile(userId) {
    if (!userId) return null;
    const rows = await request(`/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,role,is_active&limit=1`);
    return Array.isArray(rows) ? rows[0] || null : null;
  }

  // ---- STUDIO META (Replaces localStorage completely when Supabase is active) ----
  async function loadStudioMeta() {
    const rows = await request("/rest/v1/site_settings?setting_key=eq.cms_studio_meta&select=config&limit=1");
    if (Array.isArray(rows) && rows[0]?.config && typeof rows[0].config === "object") {
      return rows[0].config;
    }
    return null;
  }

  async function saveStudioMeta(meta) {
    return request("/rest/v1/site_settings?on_conflict=setting_key", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        setting_key: "cms_studio_meta",
        category: "general",
        label: "CMS Studio Meta State",
        value: "supabase-synced",
        config: meta,
        is_public: false,
      }),
    });
  }

  // ---- ACTIVITY LOGS ----
  async function insertActivityLog(entry) {
    return request("/rest/v1/activity_logs", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        actor_email: entry.actor_email || "",
        actor_role: entry.actor_role || "",
        action: entry.action || "cms.action",
        entity_type: entry.entity_type || "cms",
        entity_id: String(entry.entity_id || ""),
        summary: String(entry.summary || ""),
      }),
    });
  }

  // ---- STORAGE UPLOAD ----
  async function uploadMedia(file) {
    const { url, bucket } = cfg();
    const session = getSession();
    const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    const objectPath = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const res = await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`, {
      method: "POST",
      headers: {
        apikey: cfg().anonKey,
        Authorization: `Bearer ${session?.access_token || cfg().anonKey}`,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "false",
      },
      body: file,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(errText || `Storage upload failed (HTTP ${res.status})`);
    }
    return `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;
  }

  // ---- PUBLIC READ (used by site-theme-engine.js if Supabase is configured) ----
  async function loadPublishedUiTheme() {
    const rows = await request("/rest/v1/site_settings?setting_key=eq.ui_theme_json&is_public=eq.true&select=config&limit=1", {}, false);
    return Array.isArray(rows) && rows[0]?.config ? rows[0].config : null;
  }

  window.MadhavSupabase = {
    isConfigured,
    getSession,
    clearSession,
    signIn,
    sendPasswordReset,
    signOut,
    fetchMyProfile,
    loadStudioMeta,
    saveStudioMeta,
    insertActivityLog,
    uploadMedia,
    loadPublishedUiTheme,
  };
})();
