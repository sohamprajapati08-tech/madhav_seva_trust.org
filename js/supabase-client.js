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

  // ---- FULL CMS TABLE CRUD (Services, Gallery, Events, Timeline, Banners, Donations) ----
  const slugify = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `item-${Date.now()}`;

  async function loadAllEntries() {
    const [svc, gal, ev, tl, ban, don] = await Promise.all([
      request("/rest/v1/services?select=*&order=sort_order.asc").catch(() => []),
      request("/rest/v1/gallery_items?select=*&order=sort_order.asc").catch(() => []),
      request("/rest/v1/events?select=*&order=event_year.desc,sort_order.asc").catch(() => []),
      request("/rest/v1/timeline_items?select=*&order=sort_order.asc").catch(() => []),
      request("/rest/v1/banners?select=*&order=sort_order.asc").catch(() => []),
      request("/rest/v1/donations?select=*&order=sort_order.asc").catch(() => []),
    ]);

    const entries = [];
    (svc || []).forEach((r) => entries.push({ id: r.id, collection: "services", title: r.title, description: r.description || "", image_url: r.image_url || "", video_url: "", link_url: r.link_url || "", sort_order: r.sort_order || 0, published: r.status === "published", data: { icon: r.icon || "✦", slug: r.slug, link_label: r.link_label || "વધુ જાણો →" } }));
    (gal || []).forEach((r) => entries.push({ id: r.id, collection: "gallery", title: r.title, description: r.caption || "", image_url: r.image_url || "", video_url: r.video_url || "", link_url: "", sort_order: r.sort_order || 0, published: r.status === "published", data: { category: r.category || "community", alt: r.alt_text || r.title } }));
    (ev || []).forEach((r) => entries.push({ id: r.id, collection: "programs", title: r.title, description: r.description || "", image_url: r.cover_image_url || "", video_url: r.video_url || "", link_url: r.registration_url || "", sort_order: r.sort_order || 0, published: r.status === "published", data: { year: r.event_year ? String(r.event_year) : "", date: r.event_date_label || "", location: r.location || "" } }));
    (tl || []).forEach((r) => entries.push({ id: r.id, collection: r.scope === "about" ? "about-timeline" : "home-timeline", title: r.title, description: r.description || "", image_url: r.image_url || "", video_url: "", link_url: "", sort_order: r.sort_order || 0, published: r.status === "published", data: { date: r.date_label || "", scope: r.scope } }));
    (ban || []).forEach((r) => entries.push({ id: r.id, collection: r.banner_type === "popup" ? "event-popups" : "announcements", title: r.title, description: r.description || "", image_url: r.image_url || "", video_url: "", link_url: r.cta_url || "", sort_order: r.sort_order || 0, published: r.status === "published" && r.is_active !== false, data: { badge: r.badge_text || "", banner_type: r.banner_type } }));
    (don || []).forEach((r) => entries.push({ id: r.id, collection: "donation-amounts", title: r.title, description: r.description || "", image_url: "", video_url: "", link_url: r.approved_payment_url || "", sort_order: r.sort_order || 0, published: r.status === "published", data: { amount: r.suggested_amount_inr || 0 } }));
    return entries;
  }

  function mapEntryToTable(rec) {
    const status = rec.published !== false ? "published" : "draft";
    const d = rec.data || {};
    if (rec.collection === "services") {
      return { table: "services", row: { title: rec.title, slug: d.slug || slugify(rec.title), description: rec.description || "", icon: d.icon || "✦", image_url: rec.image_url || "", link_url: rec.link_url || "", link_label: d.link_label || "વધુ જાણો →", status, sort_order: Number(rec.sort_order || 0) } };
    }
    if (rec.collection === "gallery") {
      return { table: "gallery_items", row: { title: rec.title, caption: rec.description || "", alt_text: d.alt || rec.title, category: d.category || "community", media_kind: rec.video_url ? "video" : "image", image_url: rec.image_url || "", video_url: rec.video_url || "", status, sort_order: Number(rec.sort_order || 0) } };
    }
    if (rec.collection === "programs") {
      return { table: "events", row: { title: rec.title, description: rec.description || "", event_year: d.year ? Number(d.year) : null, event_date_label: d.date || "", location: d.location || "", cover_image_url: rec.image_url || "", video_url: rec.video_url || "", registration_url: rec.link_url || "", status, sort_order: Number(rec.sort_order || 0) } };
    }
    if (rec.collection === "home-timeline" || rec.collection === "about-timeline") {
      return { table: "timeline_items", row: { scope: rec.collection === "about-timeline" ? "about" : "home", date_label: d.date || "", title: rec.title, description: rec.description || "", image_url: rec.image_url || "", status, sort_order: Number(rec.sort_order || 0) } };
    }
    if (rec.collection === "announcements" || rec.collection === "event-popups") {
      return { table: "banners", row: { banner_type: rec.collection === "event-popups" ? "popup" : "announcement", badge_text: d.badge || "", title: rec.title, description: rec.description || "", image_url: rec.image_url || "", cta_url: rec.link_url || "", is_active: rec.published !== false, status, sort_order: Number(rec.sort_order || 0) } };
    }
    if (rec.collection === "donation-amounts") {
      const amt = Number(d.amount || String(rec.title).replace(/[^0-9]/g, "")) || null;
      return { table: "donations", row: { title: rec.title, description: rec.description || "", suggested_amount_inr: amt, approved_payment_url: rec.link_url || "", status, sort_order: Number(rec.sort_order || 0) } };
    }
    return null;
  }

  async function saveEntry(rec) {
    const mapped = mapEntryToTable(rec);
    if (!mapped) throw new Error(`Collection "${rec.collection}" is not mapped to a Supabase table.`);
    const isUuid = typeof rec.id === "string" && /^[0-9a-f-]{36}$/i.test(rec.id);
    const path = isUuid
      ? `/rest/v1/${mapped.table}?id=eq.${encodeURIComponent(rec.id)}`
      : `/rest/v1/${mapped.table}`;
    const rows = await request(path, {
      method: isUuid ? "PATCH" : "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(mapped.row),
    });
    const saved = Array.isArray(rows) ? rows[0] : rows;
    return { ...rec, id: saved?.id || rec.id };
  }

  async function deleteEntry(id, collection) {
    const mapped = mapEntryToTable({ id, collection, title: "tmp", data: {} });
    if (!mapped) throw new Error(`Collection "${collection}" is not mapped.`);
    return request(`/rest/v1/${mapped.table}?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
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
    loadAllEntries,
    saveEntry,
    deleteEntry,
  };
})();
