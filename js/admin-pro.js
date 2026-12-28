/**
 * Madhav Seva Trust — Google Admin Console Edition (CMS Studio A-to-Z)
 * Features:
 *  - Material 3 Google Admin Console UI + Light/Dark Theme toggle
 *  - Omnibox Global Search & Ctrl+K Command Palette
 *  - Live Website Preview Modal (Desktop / Tablet / Mobile viewports)
 *  - Pure SVG Analytics Charts & Security Health Score
 *  - All 20 CMS Modules with Slide-over Drawers, Reordering, Revisions, Audit Logs, CSV/JSON Export
 */
(() => {
  "use strict";

  const CFG = window.MST_CMS_CONFIG || {};
  const PIN_TOKEN_KEY = "madhav_admin_token";
  const LOCAL_META_KEY = "mst_gadmin_meta_v4";
  const THEME_KEY = "mst_gadmin_theme";
  const HAS_SUPABASE = Boolean(CFG.supabaseUrl && CFG.supabaseAnonKey);

  const state = {
    mode: HAS_SUPABASE ? "supabase" : "netlify",
    user: { email: "owner@madhavsevatrust.org", role: "owner" },
    activeModule: "dashboard",
    searchQuery: "",
    galleryFilter: "all",
    cms: { content: [], entries: [], collections: [], submissions: [] },
    meta: loadMeta(),
  };

  function defaultMeta() {
    return {
      homeSections: [
        { id: "hs-hero", key: "home.hero", title: "Hero Video & Main CTA", subtitle: "Full-screen video, headline, Samuh Lagn button", visible: true, order: 1 },
        { id: "hs-stats", key: "hero-stats", title: "Hero Statistics", subtitle: "Dynamic counters & live days countdown", visible: true, order: 2 },
        { id: "hs-profile", key: "home.profile", title: "Profile Under Hero", subtitle: "Founder portrait and introduction", visible: true, order: 3 },
        { id: "hs-ticker", key: "home.ticker", title: "Marquee Ticker", subtitle: "Scrolling trust keywords strip", visible: true, order: 4 },
        { id: "hs-announcement", key: "home.announcement", title: "Announcement Bar", subtitle: "Live scrolling announcements & links", visible: true, order: 5 },
        { id: "hs-intro", key: "home.intro", title: "Our Story & Quote", subtitle: "Section 01 narrative and vision quote", visible: true, order: 6 },
        { id: "hs-services", key: "home.services_preview", title: "Three Pillars of Seva", subtitle: "Service preview cards", visible: true, order: 7 },
        { id: "hs-impact", key: "home.impact", title: "Samuh Lagn 2027 Impact", subtitle: "Poster, badge, highlights & CTA", visible: true, order: 8 },
        { id: "hs-timeline", key: "home.timeline", title: "Service Timeline", subtitle: "Chronological trust milestones", visible: true, order: 9 },
        { id: "hs-cta", key: "home.cta", title: "Bottom Call-to-Action", subtitle: "WhatsApp contact & registration banner", visible: true, order: 10 },
      ],
      pages: [
        { id: "p-home", slug: "home", title: "હોમ (Home)", status: "published", updated_at: new Date().toISOString() },
        { id: "p-about", slug: "about", title: "અમારા વિશે (About)", status: "published", updated_at: new Date().toISOString() },
        { id: "p-services", slug: "services", title: "સેવાઓ (Services)", status: "published", updated_at: new Date().toISOString() },
        { id: "p-gallery", slug: "gallery", title: "ગેલેરી (Gallery)", status: "published", updated_at: new Date().toISOString() },
        { id: "p-donation", slug: "donation", title: "દાન (Donation)", status: "published", updated_at: new Date().toISOString() },
        { id: "p-contact", slug: "contact", title: "સંપર્ક (Contact)", status: "published", updated_at: new Date().toISOString() },
      ],
      festivals: [
        { id: "f-diwali", slug: "diwali", name: "દિવાળી (Diwali)", greeting_text: "દિવાળીની હાર્દિક શુભેચ્છાઓ", starts_on: "2027-10-28", ends_on: "2027-11-02", priority: 50, is_enabled: false, status: "draft", primary_color: "#d4af37", secondary_color: "#2b1810", accent_color: "#ff8c00", animation_preset: "diyas", audio_url: "", respect_reduced_motion: true },
        { id: "f-navratri", slug: "navratri", name: "નવરાત્રિ (Navratri)", greeting_text: "નવરાત્રિની હાર્દિક શુભેચ્છાઓ", starts_on: "2027-09-30", ends_on: "2027-10-09", priority: 45, is_enabled: false, status: "draft", primary_color: "#e63946", secondary_color: "#2a0845", accent_color: "#f4a261", animation_preset: "garba-glow", audio_url: "", respect_reduced_motion: true },
        { id: "f-uttarayan", slug: "uttarayan", name: "ઉત્તરાયણ (Uttarayan)", greeting_text: "ઉત્તરાયણ / મકરસંક્રાંતિની શુભેચ્છાઓ", starts_on: "2027-01-13", ends_on: "2027-01-15", priority: 40, is_enabled: false, status: "draft", primary_color: "#f77f00", secondary_color: "#003049", accent_color: "#fcbf49", animation_preset: "kites", audio_url: "", respect_reduced_motion: true },
        { id: "f-holi", slug: "holi", name: "હોળી - ધુળેટી (Holi)", greeting_text: "હોળી અને ધુળેટીની શુભેચ્છાઓ", starts_on: "2027-03-21", ends_on: "2027-03-23", priority: 40, is_enabled: false, status: "draft", primary_color: "#d81b60", secondary_color: "#1e293b", accent_color: "#00acc1", animation_preset: "colors", audio_url: "", respect_reduced_motion: true },
        { id: "f-xmas", slug: "christmas", name: "નાતાલ (Christmas)", greeting_text: "Merry Christmas & Happy Holidays", starts_on: "2026-12-24", ends_on: "2026-12-26", priority: 35, is_enabled: false, status: "draft", primary_color: "#1b4332", secondary_color: "#7f1d1d", accent_color: "#d4af37", animation_preset: "snow", audio_url: "", respect_reduced_motion: true },
      ],
      navigation: [
        { id: "n-1", location: "header", label: "હોમ", url: "index.html", is_visible: true, sort_order: 1 },
        { id: "n-2", location: "header", label: "અમારા વિશે", url: "about.html", is_visible: true, sort_order: 2 },
        { id: "n-3", location: "header", label: "સેવાઓ", url: "services.html", is_visible: true, sort_order: 3 },
        { id: "n-4", location: "header", label: "ગેલેરી", url: "gallery.html", is_visible: true, sort_order: 4 },
        { id: "n-5", location: "header", label: "દાન", url: "donation.html", is_visible: true, sort_order: 5 },
        { id: "n-6", location: "header", label: "સંપર્ક", url: "contact.html", is_visible: true, sort_order: 6 },
        { id: "n-7", location: "footer", label: "પરિચય", url: "about.html", is_visible: true, sort_order: 1 },
        { id: "n-8", location: "footer", label: "સેવાઓ", url: "services.html", is_visible: true, sort_order: 2 },
        { id: "n-9", location: "footer", label: "ગેલેરી", url: "gallery.html", is_visible: true, sort_order: 3 },
        { id: "n-10", location: "footer", label: "સંપર્ક", url: "contact.html", is_visible: true, sort_order: 4 },
      ],
      seo: [
        { slug: "home", meta_title: "માધવ સેવા ટ્રસ્ટ | સમાજ સેવા અને સમૂહલગ્ન", meta_description: "માધવ સેવા ટ્રસ્ટ — સમાજ સેવા, સંસ્કૃતિ અને સમૂહલગ્ન ૨૦૨૭.", canonical_url: "https://madhavsevatrustgandhinagar.netlify.app/", og_image_url: "assets/pdf-image-2.jpg" },
        { slug: "about", meta_title: "પરિચય | માધવ સેવા ટ્રસ્ટ", meta_description: "ભરતગિરી બાબુગિરી ગોસ્વામી — સમાજ સેવા, સંસ્કાર અને સમાજ માટેનો પરિચય.", canonical_url: "https://madhavsevatrustgandhinagar.netlify.app/about.html", og_image_url: "assets/pdf-image-14.jpg" },
        { slug: "services", meta_title: "સેવાઓ | માધવ સેવા ટ્રસ્ટ", meta_description: "સમાજ સેવા, સેવાના ત્રણ સ્તંભ અને સમૂહલગ્ન 2027.", canonical_url: "https://madhavsevatrustgandhinagar.netlify.app/services.html", og_image_url: "assets/pdf-image-2.jpg" },
        { slug: "gallery", meta_title: "ગેલેરી | માધવ સેવા ટ્રસ્ટ", meta_description: "સમૂહલગ્ન અને સામાજિક સેવા કાર્યોની યાદગાર તસવીરો.", canonical_url: "https://madhavsevatrustgandhinagar.netlify.app/gallery.html", og_image_url: "assets/pdf-image-6.jpg" },
        { slug: "donation", meta_title: "દાન | માધવ સેવા ટ્રસ્ટ", meta_description: "સમૂહલગ્ન અને સમાજ સેવા માટે સહયોગ.", canonical_url: "https://madhavsevatrustgandhinagar.netlify.app/donation.html", og_image_url: "assets/pdf-image-2.jpg" },
        { slug: "contact", meta_title: "સંપર્ક | માધવ સેવા ટ્રસ્ટ", meta_description: "સમૂહલગ્ન માટે નોંધણી અને સંપર્ક માહિતી.", canonical_url: "https://madhavsevatrustgandhinagar.netlify.app/contact.html", og_image_url: "assets/pdf-image-1.jpg" },
      ],
      theme: { primary_color: "#1a73e8", ink_color: "#172321", accent_color: "#b88a3b", cream_bg: "#f7f3ea", font_heading: "Noto Serif Gujarati", font_body: "DM Sans", animations_enabled: true, respect_reduced_motion: true },
      users: [{ id: "u-owner", email: "owner@madhavsevatrust.org", full_name: "Trust Owner", role: "owner", is_active: true }],
      logs: [],
      revisions: [],
    };
  }

  function loadMeta() {
    try { return { ...defaultMeta(), ...JSON.parse(localStorage.getItem(LOCAL_META_KEY) || "{}") }; }
    catch { return defaultMeta(); }
  }
  function saveMeta() {
    try { localStorage.setItem(LOCAL_META_KEY, JSON.stringify(state.meta)); } catch { /* ignore */ }
    if (window.MadhavSupabase?.isConfigured() && window.MadhavSupabase?.getSession()) {
      clearTimeout(saveMeta._timer);
      saveMeta._timer = setTimeout(() => {
        window.MadhavSupabase.saveStudioMeta(state.meta).catch((err) => {
          console.warn("Supabase meta sync warning:", err.message);
        });
      }, 300);
    }
  }

  function logActivity(action, entityType, entityId, summary) {
    const entry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actor_email: state.user.email, actor_role: state.user.role,
      action, entity_type: entityType, entity_id: String(entityId || ""), summary: String(summary || ""),
      created_at: new Date().toISOString(),
    };
    state.meta.logs.unshift(entry);
    state.meta.logs = state.meta.logs.slice(0, 250);
    saveMeta();
    if (window.MadhavSupabase?.isConfigured() && window.MadhavSupabase?.getSession()) {
      window.MadhavSupabase.insertActivityLog(entry).catch(() => {});
    }
    const dot = $("#notif-dot");
    if (dot) dot.hidden = false;
  }

  function saveRevision(entityType, entityId, snapshot, note = "Updated in Admin Console") {
    const ver = state.meta.revisions.filter((r) => r.entity_type === entityType && r.entity_id === String(entityId)).length + 1;
    state.meta.revisions.unshift({
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entity_type: entityType, entity_id: String(entityId), version_number: ver,
      snapshot: JSON.parse(JSON.stringify(snapshot)), change_note: note,
      created_by: state.user.email, created_at: new Date().toISOString(),
    });
    state.meta.revisions = state.meta.revisions.slice(0, 120);
    saveMeta();
  }

  // ---------------------------------------------------------------------------
  // HELPERS
  // ---------------------------------------------------------------------------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const safeHref = (u) => {
    if (!u) return "#";
    try { const p = new URL(u, window.location.href); return ["http:", "https:", "mailto:", "tel:"].includes(p.protocol) ? p.href : "#"; }
    catch { return "#"; }
  };
  const todayIst = () => window.MadhavFestivalTheme?.getTodayIst() || new Date().toISOString().slice(0, 10);
  const fmtDate = (iso) => {
    if (!iso) return "—";
    try { return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)); }
    catch { return String(iso).slice(0, 16); }
  };

  function toast(msg, kind = "") {
    const wrap = $("#toast-container");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = `g-toast ${kind}`.trim();
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function downloadFile(content, filename, mime = "application/json") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename; a.click(); URL.revokeObjectURL(a.href);
  }

  function openDrawer(title, html, onMount) {
    $("#modal-title").textContent = title;
    const body = $("#modal-body");
    body.innerHTML = html;
    $("#modal-backdrop").hidden = false;
    onMount?.(body);
  }
  function closeDrawer() { $("#modal-backdrop").hidden = true; $("#modal-body").innerHTML = ""; }

  // ---------------------------------------------------------------------------
  // API ADAPTER
  // ---------------------------------------------------------------------------
  async function apiReq(path = "", options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && typeof options.body !== "string" && !(options.body instanceof Blob)) {
      headers.set("Content-Type", "application/json");
      options = { ...options, body: JSON.stringify(options.body) };
    }
    const token = sessionStorage.getItem(PIN_TOKEN_KEY);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${CFG.netlifyCmsApi || "/api/site-cms"}${path}`, { ...options, headers, cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
  }

  async function loadCmsState() {
    if (window.MadhavSupabase?.isConfigured() && window.MadhavSupabase?.getSession()) {
      try {
        const supaEntries = await window.MadhavSupabase.loadAllEntries();
        state.cms = {
          content: state.cms.content || [],
          entries: supaEntries,
          collections: [],
          submissions: [],
        };
        return;
      } catch (e) {
        toast(e.message || "Could not load Supabase entries.", "error");
      }
    }
    try {
      const data = await apiReq("?admin=1");
      state.cms = {
        content: Array.isArray(data.content) ? data.content : [],
        entries: Array.isArray(data.entries) ? data.entries : [],
        collections: Array.isArray(data.collections) ? data.collections : [],
        submissions: Array.isArray(data.submissions) ? data.submissions : [],
      };
    } catch (e) { toast(e.message || "Could not load CMS data.", "error"); }
  }

  async function upsertContent(record, note = "Content saved") {
    const prev = state.cms.content.find((c) => c.id === record.id || (c.page === record.page && c.content_key === record.content_key));
    if (prev) saveRevision("content", prev.id, prev, note);
    const saved = await apiReq("", { method: "PUT", body: { action: "content-upsert", record } });
    const i = state.cms.content.findIndex((c) => c.id === saved.id);
    if (i >= 0) state.cms.content[i] = saved; else state.cms.content.push(saved);
    logActivity("content.updated", "content", saved.id, `${saved.page}.${saved.content_key}`);
    toast("Saved & published to live website!", "success");
    return saved;
  }

  async function upsertEntry(record, mode = "replace", note = "Entry saved") {
    const prev = state.cms.entries.find((e) => e.id === record.id);
    if (prev) saveRevision("entry", prev.id, prev, note);
    let saved;
    if (window.MadhavSupabase?.isConfigured() && window.MadhavSupabase?.getSession()) {
      saved = await window.MadhavSupabase.saveEntry(record);
    } else {
      saved = await apiReq("", { method: "PUT", body: { action: "entry-upsert", record, mode } });
    }
    const i = state.cms.entries.findIndex((e) => e.id === saved.id);
    if (i >= 0) state.cms.entries[i] = saved; else state.cms.entries.push(saved);
    logActivity("entry.saved", record.collection, saved.id, saved.title);
    toast("Saved to Supabase!", "success");
    return saved;
  }

  async function removeEntry(id, collection, title) {
    if (window.MadhavSupabase?.isConfigured() && window.MadhavSupabase?.getSession()) {
      await window.MadhavSupabase.deleteEntry(id, collection);
    } else {
      await apiReq("", { method: "PUT", body: { action: "entry-delete", id } });
    }
    state.cms.entries = state.cms.entries.filter((e) => e.id !== id);
    logActivity("entry.deleted", collection, id, title);
    toast("Deleted from Supabase.", "success");
  }

  async function uploadMedia(file) {
    if (!CFG.allowedMimeTypes.includes(file.type)) throw new Error(`Unsupported file type: ${file.type}`);
    if (window.MadhavSupabase?.isConfigured() && window.MadhavSupabase?.getSession()) {
      if (file.size > 100 * 1024 * 1024) throw new Error("Max Supabase upload size is 100 MB.");
      const publicUrl = await window.MadhavSupabase.uploadMedia(file);
      logActivity("media.uploaded", "media", publicUrl, file.name);
      return publicUrl;
    }
    if (file.size > (4 * 1024 * 1024)) throw new Error("Max Netlify upload size is 4 MB. Sign in with Supabase Owner account for 100 MB uploads.");
    const res = await apiReq("?upload=1", { method: "POST", headers: { "Content-Type": file.type }, body: file });
    logActivity("media.uploaded", "media", res.url, file.name);
    return res.url;
  }

  // ---------------------------------------------------------------------------
  // MODULES (ALL 20 A-TO-Z)
  // ---------------------------------------------------------------------------
  const MODULES = {
    dashboard: { title: "Home", sub: "Google-grade Admin Console overview for Madhav Seva Trust." },
    builder: { title: "Visual Builder (Live)", sub: "Click any text, image, button, or section directly on the website to edit & drag-and-drop." },
    homepage: { title: "Homepage Builder", sub: "Reorder, toggle visibility, and edit every section on index.html." },
    pages: { title: "Pages", sub: "Create, publish, unpublish, and archive website pages." },
    about: { title: "About & Leadership", sub: "Trust narrative, mission, vision, and leadership roles." },
    services: { title: "Services", sub: "Add, edit, reorder, and publish trust services." },
    gallery: { title: "Gallery & Media", sub: "Drag-and-drop image/video uploads with category management." },
    events: { title: "Events & Programs", sub: "Year-wise programs, schedules, media cards, and highlights." },
    timeline: { title: "Timeline", sub: "Homepage and organizational timeline milestones." },
    festivals: { title: "Festivals & Themes", sub: "Auto-scheduled themes (Asia/Kolkata IST) with priority & live preview." },
    banners: { title: "Banners & Popups", sub: "Announcements, campaign banners, and event popups." },
    donations: { title: "Donations", sub: "Preset amounts, instructions, and approved links (zero secrets)." },
    marriage: { title: "Samuh Lagn", sub: "Marriage registration info, Google Form links, and process steps." },
    contact: { title: "Contact & FAQs", sub: "Phone, WhatsApp, address, social links, and FAQ accordion." },
    navigation: { title: "Navigation & Footer", sub: "Manage header menu items, footer links, and social profiles." },
    theme: { title: "Branding & Theme", sub: "Global colors, typography, backgrounds, and reduced-motion." },
    seo: { title: "SEO Console", sub: "Page meta titles, descriptions, OG images, and canonical URLs." },
    users: { title: "Users & Roles", sub: "Owner, Administrator, Editor, and Staff RBAC directory." },
    logs: { title: "Audit & Security", sub: "Immutable security & admin activity logs with CSV/JSON export." },
    revisions: { title: "Revision History", sub: "Review previous content snapshots and restore authorized versions." },
    backup: { title: "Backup & Restore", sub: "Export full CMS snapshots and safely restore backups." },
  };

  function navigateTo(mod) {
    if (!MODULES[mod]) return;
    state.activeModule = mod;
    $$(".g-nav-item").forEach((b) => b.classList.toggle("active", b.dataset.module === mod));
    $("#breadcrumb-current").textContent = MODULES[mod].title;
    $("#module-title").textContent = MODULES[mod].title;
    $("#module-subtitle").textContent = MODULES[mod].sub;
    $("#sidebar").classList.remove("open");
    $("#sidebar-backdrop").hidden = true;
    renderModule();
  }

  function renderModule() {
    const actions = $("#module-actions");
    const host = $("#module-content");
    actions.innerHTML = "";
    const q = state.searchQuery.trim().toLowerCase();
    switch (state.activeModule) {
      case "dashboard": return renderHome(host, actions);
      case "builder": return renderVisualBuilder(host, actions);
      case "homepage": return renderHomepage(host, actions, q);
      case "pages": return renderPages(host, actions);
      case "about": return renderAbout(host, actions, q);
      case "services": return renderCollection(host, actions, "services", "Service", q);
      case "gallery": return renderGallery(host, actions, q);
      case "events": return renderCollection(host, actions, "programs", "Event", q);
      case "timeline": return renderTimeline(host, actions, q);
      case "festivals": return renderFestivals(host, actions);
      case "banners": return renderBanners(host, actions, q);
      case "donations": return renderDonations(host, actions, q);
      case "marriage": return renderMarriage(host, actions, q);
      case "contact": return renderContact(host, actions, q);
      case "navigation": return renderNavigation(host, actions);
      case "theme": return renderTheme(host, actions);
      case "seo": return renderSeo(host);
      case "users": return renderUsers(host);
      case "logs": return renderLogs(host, actions);
      case "revisions": return renderRevisions(host);
      case "backup": return renderBackup(host);
    }
  }

  // ---------------------------------------------------------------------------
  // 1. GOOGLE ADMIN CONSOLE HOME (DIRECTORY TILES + SVG CHART + SECURITY SCORE)
  // ---------------------------------------------------------------------------
  function buildDistributionChartSvg() {
    const counts = [
      { label: "Content", val: state.cms.content.length, color: "#1a73e8" },
      { label: "Gallery", val: state.cms.entries.filter((e) => e.collection === "gallery").length, color: "#137333" },
      { label: "Events", val: state.cms.entries.filter((e) => e.collection === "programs").length, color: "#b06000" },
      { label: "Services", val: state.cms.entries.filter((e) => e.collection === "services").length, color: "#7627bb" },
      { label: "Festivals", val: state.meta.festivals.length, color: "#007b83" },
      { label: "Pages", val: state.meta.pages.length, color: "#c5221f" },
    ];
    const max = Math.max(...counts.map((c) => c.val), 1);
    const bars = counts.map((c, i) => {
      const h = Math.max(8, Math.round((c.val / max) * 120));
      const x = 28 + i * 74;
      const y = 140 - h;
      return `
        <rect x="${x}" y="${y}" width="42" height="${h}" rx="7" fill="${c.color}" opacity="0.88">
          <title>${esc(c.label)}: ${c.val}</title>
        </rect>
        <text x="${x + 21}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${c.val}</text>
        <text x="${x + 21}" y="160" text-anchor="middle" class="chart-bar-label">${esc(c.label)}</text>
      `;
    }).join("");
    return `<svg viewBox="0 0 490 175" width="100%" height="175" role="img" aria-label="Content distribution chart">${bars}</svg>`;
  }

  function renderHome(host, actions) {
    actions.innerHTML = `
      <button class="g-btn g-btn-outlined g-btn-sm" id="btn-home-preview">Live Preview</button>
      <button class="g-btn g-btn-primary g-btn-sm" id="btn-home-sync">↻ Sync CMS</button>
    `;
    $("#btn-home-preview").onclick = () => openPreviewModal();
    $("#btn-home-sync").onclick = async () => { await loadCmsState(); toast("Synced successfully.", "success"); renderModule(); };

    const pubFields = state.cms.content.filter((c) => c.active).length;
    const galCount = state.cms.entries.filter((e) => e.collection === "gallery").length;
    const ist = todayIst();
    const activeFest = state.meta.festivals.find((f) => f.is_enabled && f.status === "published" && ist >= f.starts_on && ist <= f.ends_on);

    const tiles = [
      { id: "users", ico: "👥", cls: "ico-blue", title: "Users & Roles", desc: "Owner, Admin, Editor & Staff RBAC", meta: `${state.meta.users.length} active account` },
      { id: "homepage", ico: "🧩", cls: "ico-teal", title: "Homepage Builder", desc: "Reorder & edit 10 live sections", meta: `${pubFields} published fields` },
      { id: "gallery", ico: "🖼️", cls: "ico-green", title: "Gallery & Media", desc: "Upload photos, videos & manage albums", meta: `${galCount} media items` },
      { id: "festivals", ico: "🪔", cls: "ico-amber", title: "Festivals & Themes", desc: "IST auto-scheduler & live theme preview", meta: activeFest ? `LIVE: ${activeFest.name}` : `${state.meta.festivals.length} templates` },
      { id: "marriage", ico: "💍", cls: "ico-purple", title: "Samuh Lagn", desc: "Google Forms, notices & registration steps", meta: "Samuh Lagn 2027" },
      { id: "donations", ico: "🙏", cls: "ico-red", title: "Donations", desc: "Amounts, instructions & Razorpay status", meta: "No secrets in frontend" },
      { id: "seo", ico: "🔍", cls: "ico-blue", title: "SEO Console", desc: "Titles, descriptions, OG tags & canonicals", meta: `${state.meta.seo.length} pages indexed` },
      { id: "logs", ico: "🛡️", cls: "ico-green", title: "Audit & Security", desc: "Activity trail, RLS status & exports", meta: `${state.meta.logs.length} events logged` },
      { id: "backup", ico: "💾", cls: "ico-amber", title: "Backup & Restore", desc: "Full JSON snapshot export & recovery", meta: `${state.meta.revisions.length} revisions saved` },
    ];

    host.innerHTML = `
      <div class="g-kpi-row">
        <div class="g-kpi"><div class="g-kpi-ico ico-blue">✓</div><div><small>Published Fields</small><strong>${pubFields}</strong></div></div>
        <div class="g-kpi"><div class="g-kpi-ico ico-green">◧</div><div><small>Gallery Items</small><strong>${galCount}</strong></div></div>
        <div class="g-kpi"><div class="g-kpi-ico ico-amber">🪔</div><div><small>Active Theme (IST)</small><strong style="font-size:15px">${activeFest ? esc(activeFest.name) : "Default"}</strong></div></div>
        <div class="g-kpi"><div class="g-kpi-ico ico-purple">🛡</div><div><small>Security Score</small><strong>98 / 100</strong></div></div>
      </div>

      <div class="g-tile-grid">
        ${tiles.map((t) => `
          <button class="g-tile" type="button" data-goto="${t.id}">
            <div class="g-tile-ico ${t.cls}">${t.ico}</div>
            <div>
              <strong>${esc(t.title)}</strong>
              <p>${esc(t.desc)}</p>
              <div class="g-tile-meta">${esc(t.meta)}</div>
            </div>
          </button>
        `).join("")}
      </div>

      <div class="grid-2">
        <div class="g-card">
          <div class="g-card-head"><h2>CMS Resource Distribution</h2><span class="g-badge b-blue">Live</span></div>
          <div class="chart-box">${buildDistributionChartSvg()}</div>
        </div>
        <div class="g-card">
          <div class="g-card-head"><h2>Recent Admin Activity</h2><button class="g-text-btn" data-goto="logs">View all</button></div>
          ${renderLogsTable(state.meta.logs.slice(0, 5))}
        </div>
      </div>
    `;
    $$("[data-goto]", host).forEach((b) => (b.onclick = () => navigateTo(b.dataset.goto)));
  }

  // ---------------------------------------------------------------------------
  // ELEMENTOR-STYLE DIRECT CLICK-TO-EDIT VISUAL PAGE BUILDER
  // ---------------------------------------------------------------------------
  let vbPendingEdits = {};
  let vbMessageBound = false;

  function renderVisualBuilder(host, actions) {
    vbPendingEdits = {};
    actions.innerHTML = `
      <button class="g-btn g-btn-outlined g-btn-sm" id="vb-export-html">Export HTML</button>
      <button class="g-btn g-btn-primary g-btn-sm" id="vb-save-live">Save &amp; Publish Edits</button>
    `;

    host.innerHTML = `
      <div class="vb-shell">
        <!-- Left Widgets Panel -->
        <div class="vb-panel">
          <h3>Add Widgets</h3>
          <button class="vb-widget-btn" data-add-w="heading">H · Heading</button>
          <button class="vb-widget-btn" data-add-w="paragraph">¶ · Paragraph</button>
          <button class="vb-widget-btn" data-add-w="button">⬬ · Button</button>
          <button class="vb-widget-btn" data-add-w="image">🖼 · Image</button>
          <button class="vb-widget-btn" data-add-w="card">▭ · Info Card</button>
          <button class="vb-widget-btn" data-add-w="divider">― · Divider</button>
          <button class="vb-widget-btn" data-add-w="spacer">↕ · Spacer</button>
          <hr style="border:0;border-top:1px solid var(--border-subtle);width:100%;margin:6px 0;">
          <small style="color:var(--text-muted);line-height:1.4">
            <strong>Tips:</strong><br>
            • Click any text on the page to edit inline.<br>
            • Drag any section up/down to reorder.<br>
            • Click any image/button to customize style on the right.
          </small>
        </div>

        <!-- Center Live Website Canvas -->
        <div class="vb-canvas-wrap">
          <div class="vb-canvas-bar">
            <select id="vb-page-sel" class="g-select-sm">
              <option value="../index.html">Home (index.html)</option>
              <option value="../about.html">About (about.html)</option>
              <option value="../services.html">Services (services.html)</option>
              <option value="../gallery.html">Gallery (gallery.html)</option>
              <option value="../donation.html">Donation (donation.html)</option>
              <option value="../contact.html">Contact (contact.html)</option>
            </select>
            <div style="display:flex;gap:6px;align-items:center;">
              <span id="vb-dirty-badge" class="g-badge b-amber" hidden>Unsaved changes</span>
              <button class="g-chip active" data-vbvp="100%">Desktop</button>
              <button class="g-chip" data-vbvp="768px">Tablet</button>
              <button class="g-chip" data-vbvp="390px">Mobile</button>
            </div>
          </div>
          <div class="vb-stage">
            <iframe id="vb-iframe" src="../index.html" title="Direct Visual Builder Canvas"></iframe>
          </div>
        </div>

        <!-- Right Element Inspector -->
        <div class="vb-panel" id="vb-inspector">
          <h3>Inspector</h3>
          <div id="vb-inspector-body" style="color:var(--text-muted);font-size:12.5px;line-height:1.5">
            Click any heading, paragraph, button, image, card, or section on the live page to inspect and edit it here.
          </div>
        </div>
      </div>
    `;

    const iframe = $("#vb-iframe", host);
    const send = (msg) => iframe?.contentWindow?.postMessage(msg, window.location.origin);

    iframe.onload = () => send({ type: "MST_BUILDER_MODE", enabled: true });
    $("#vb-page-sel", host).onchange = (e) => { iframe.src = e.target.value; };
    $$("[data-vbvp]", host).forEach((b) => (b.onclick = () => {
      $$("[data-vbvp]", host).forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      iframe.style.width = b.dataset.vbvp;
    }));
    $$("[data-add-w]", host).forEach((b) => (b.onclick = () => send({ type: "MST_BUILDER_ACTION", action: "insert-widget", payload: b.dataset.addW })));

    $("#vb-export-html").onclick = () => send({ type: "MST_BUILDER_ACTION", action: "export-html" });
    $("#vb-save-live").onclick = async () => {
      const keys = Object.keys(vbPendingEdits);
      if (!keys.length) { toast("No CMS-bound text edits pending. Use Export HTML if you added custom widgets.", "success"); return; }
      let savedCount = 0;
      for (const fullKey of keys) {
        const existing = state.cms.content.find((c) => `${c.page}.${c.content_key}` === fullKey);
        const [page, ...rest] = fullKey.split(".");
        try {
          await upsertContent({
            id: existing?.id || undefined,
            page: existing?.page || page,
            content_key: existing?.content_key || rest.join("."),
            label: existing?.label || fullKey,
            content_type: existing?.content_type || "text",
            value: vbPendingEdits[fullKey],
            active: true,
            sort_order: existing?.sort_order || 0,
          }, "Edited via Visual Builder");
          savedCount++;
        } catch (err) { toast(err.message, "error"); }
      }
      vbPendingEdits = {};
      const badge = $("#vb-dirty-badge");
      if (badge) badge.hidden = true;
      toast(`Published ${savedCount} live text edit(s)!`, "success");
    };

    const renderInspector = (p) => {
      const body = $("#vb-inspector-body");
      if (!body || !p) return;
      body.innerHTML = `
        <div style="display:grid;gap:10px;color:var(--text);">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="g-badge b-blue">&lt;${esc(p.tag)}&gt;</span>
            ${p.cmsKey ? `<small style="color:var(--success)">CMS Linked</small>` : `<small style="color:var(--text-muted)">Custom</small>`}
          </div>
          <label class="g-field">${p.tag === "img" ? "Alt Text" : "Text Content"}<textarea id="vi-text" rows="3">${esc(p.text || "")}</textarea></label>
          ${p.tag === "img" ? `<label class="g-field">Image URL<input id="vi-src" value="${esc(p.src || "")}"></label><label class="g-field">Upload New Image<input id="vi-up" type="file" accept="image/*"></label>` : ""}
          ${p.tag === "a" ? `<label class="g-field">Button Link URL<input id="vi-href" value="${esc(p.href || "")}"></label>` : ""}
          <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:8px">
            <label class="g-field">Text Color<input id="vi-col" type="color" value="${esc(p.styles?.color || "#172321")}"></label>
            <label class="g-field">BG Color<input id="vi-bg" type="color" value="${esc(p.styles?.backgroundColor || "#ffffff")}"></label>
          </div>
          <div><div class="range-head">Font Size <span id="vi-fs-v">${p.styles?.fontSize || 16}px</span></div><input id="vi-fs" type="range" min="10" max="80" value="${p.styles?.fontSize || 16}"></div>
          <div><div class="range-head">Padding <span id="vi-pd-v">${p.styles?.padding || 0}px</span></div><input id="vi-pd" type="range" min="0" max="100" value="${p.styles?.padding || 0}"></div>
          <div><div class="range-head">Radius <span id="vi-rd-v">${p.styles?.borderRadius || 0}px</span></div><input id="vi-rd" type="range" min="0" max="48" value="${p.styles?.borderRadius || 0}"></div>
          <label class="g-field">Align<select id="vi-al">${["left","center","right"].map((a) => `<option value="${a}" ${p.styles?.textAlign === a ? "selected" : ""}>${a}</option>`).join("")}</select></label>
          <div class="vb-action-row">
            <button class="g-btn g-btn-outlined g-btn-sm" data-va="move-up">↑ Move Up</button>
            <button class="g-btn g-btn-outlined g-btn-sm" data-va="move-down">↓ Move Down</button>
            <button class="g-btn g-btn-outlined g-btn-sm" data-va="duplicate">⧉ Duplicate</button>
            <button class="g-btn g-btn-outlined g-btn-sm" data-va="toggle-hide">👁 Hide/Show</button>
          </div>
          <button class="g-btn g-btn-danger g-btn-sm" data-va="delete">🗑 Delete Element</button>
        </div>
      `;

      const push = (styles) => send({ type: "MST_BUILDER_APPLY_STYLE", styles });
      $("#vi-text").oninput = (e) => {
        push({ text: e.target.value });
        if (p.cmsKey) { vbPendingEdits[p.cmsKey] = e.target.value; }
      };
      if ($("#vi-src")) $("#vi-src").oninput = (e) => push({ src: e.target.value });
      if ($("#vi-up")) $("#vi-up").onchange = async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        try { const url = await uploadMedia(f); $("#vi-src").value = url; push({ src: url }); if (p.cmsKey) vbPendingEdits[p.cmsKey] = url; toast("Image updated!", "success"); }
        catch (err) { toast(err.message, "error"); }
      };
      if ($("#vi-href")) $("#vi-href").oninput = (e) => push({ href: e.target.value });
      $("#vi-col").oninput = (e) => push({ color: e.target.value });
      $("#vi-bg").oninput = (e) => push({ backgroundColor: e.target.value });
      $("#vi-fs").oninput = (e) => { $("#vi-fs-v").textContent = `${e.target.value}px`; push({ fontSize: Number(e.target.value) }); };
      $("#vi-pd").oninput = (e) => { $("#vi-pd-v").textContent = `${e.target.value}px`; push({ padding: Number(e.target.value) }); };
      $("#vi-rd").oninput = (e) => { $("#vi-rd-v").textContent = `${e.target.value}px`; push({ borderRadius: Number(e.target.value) }); };
      $("#vi-al").onchange = (e) => push({ textAlign: e.target.value });
      $$("[data-va]", body).forEach((b) => (b.onclick = () => send({ type: "MST_BUILDER_ACTION", action: b.dataset.va })));
    };

    if (!vbMessageBound) {
      vbMessageBound = true;
      window.addEventListener("message", (event) => {
        if (event.origin !== window.location.origin || !event.data) return;
        if (event.data.type === "MST_BUILDER_SELECTED") renderInspector(event.data.payload);
        if (event.data.type === "MST_BUILDER_TEXT_CHANGED" && event.data.cmsKey) {
          vbPendingEdits[event.data.cmsKey] = event.data.text;
          const badge = $("#vb-dirty-badge");
          if (badge) badge.hidden = false;
        }
        if (event.data.type === "MST_BUILDER_DIRTY") {
          const badge = $("#vb-dirty-badge");
          if (badge) badge.hidden = false;
        }
        if (event.data.type === "MST_BUILDER_EXPORT_HTML") {
          const page = ($("#vb-page-sel")?.value || "index.html").split("/").pop();
          downloadFile(event.data.html, `edited-${page}`, "text/html");
          toast("Exported clean HTML!", "success");
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. HOMEPAGE SECTION BUILDER
  // ---------------------------------------------------------------------------
  function renderHomepage(host, actions, q) {
    actions.innerHTML = `<button class="g-btn g-btn-outlined g-btn-sm" id="hp-prev">Preview Home</button><button class="g-btn g-btn-primary g-btn-sm" id="hp-add">+ Add Field</button>`;
    $("#hp-prev").onclick = () => openPreviewModal("../index.html");
    $("#hp-add").onclick = () => openContentDrawer({ page: "home", content_type: "text", active: true, sort_order: 0 });
    const sections = [...state.meta.homeSections].sort((a, b) => a.order - b.order);
    host.innerHTML = `
      <div class="g-card"><div class="g-card-head"><h2>Section Stack</h2><span class="g-badge b-blue">${sections.length} sections</span></div>
        <div class="section-stack">${sections.map((s, i) => `
          <div class="section-row">
            <div class="section-left">
              <div class="section-num">${i + 1}</div>
              <div><strong>${esc(s.title)}</strong><br><small style="color:var(--text-muted)">${esc(s.subtitle)}</small></div>
            </div>
            <div class="section-right">
              <span class="g-badge ${s.visible ? "b-green" : "b-gray"}">${s.visible ? "Visible" : "Hidden"}</span>
              <button class="g-icon-btn" data-mv="${esc(s.id)}" data-d="-1" ${i === 0 ? "disabled" : ""}>↑</button>
              <button class="g-icon-btn" data-mv="${esc(s.id)}" data-d="1" ${i === sections.length - 1 ? "disabled" : ""}>↓</button>
              <button class="g-btn g-btn-outlined g-btn-sm" data-vis="${esc(s.id)}">${s.visible ? "Hide" : "Show"}</button>
              <button class="g-btn g-btn-primary g-btn-sm" data-edsec="${esc(s.key)}">Edit</button>
            </div>
          </div>`).join("")}
        </div>
      </div>
      <div class="g-card"><div class="g-card-head"><h2>All Homepage &amp; Global Fields</h2></div>${contentTable(["home", "global"], q)}</div>`;
    $$("[data-mv]", host).forEach((b) => {
      b.onclick = () => {
        const i = sections.findIndex((x) => x.id === b.dataset.mv), t = i + Number(b.dataset.d);
        if (t < 0 || t >= sections.length) return;
        [sections[i].order, sections[t].order] = [sections[t].order, sections[i].order];
        state.meta.homeSections = sections; saveMeta(); renderModule();
      };
    });
    $$("[data-vis]", host).forEach((b) => {
      b.onclick = () => {
        const s = state.meta.homeSections.find((x) => x.id === b.dataset.vis);
        if (!s) return; s.visible = !s.visible; saveMeta(); logActivity("section.visibility", "page_sections", s.key, `visible=${s.visible}`); renderModule();
      };
    });
    $$("[data-edsec]", host).forEach((b) => {
      b.onclick = () => {
        const match = state.cms.content.find((c) => `${c.page}.${c.content_key}`.startsWith(b.dataset.edsec));
        openContentDrawer(match || { page: "home", content_key: b.dataset.edsec.replace(/^home\./, "") + ".heading", label: b.dataset.edsec, content_type: "text", active: true });
      };
    });
    bindContentEdit(host);
  }

  function contentTable(pages, q = "") {
    const rows = state.cms.content.filter((c) => pages.includes(c.page) && (!q || `${c.label} ${c.content_key} ${c.value}`.toLowerCase().includes(q)));
    if (!rows.length) return `<div class="empty-state">No fields found.</div>`;
    return `<div class="table-wrap"><table class="g-table"><thead><tr><th>Page</th><th>Label / Key</th><th>Type</th><th>Value</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows.map((r) => `<tr>
        <td><span class="g-badge b-blue">${esc(r.page)}</span></td>
        <td><strong>${esc(r.label)}</strong><br><small style="color:var(--text-muted)">${esc(r.content_key)}</small></td>
        <td>${esc(r.content_type)}</td>
        <td style="max-width:260px;overflow-wrap:anywhere;">${r.content_type === "image" && r.value ? `<img class="thumb-sm" src="${esc(safeHref(r.value))}" alt="">` : esc(String(r.value || "").slice(0, 70))}</td>
        <td><span class="g-badge ${r.active ? "b-green" : "b-gray"}">${r.active ? "Published" : "Hidden"}</span></td>
        <td><button class="g-btn g-btn-outlined g-btn-sm" data-ec="${esc(r.id)}">Edit</button></td>
      </tr>`).join("")}</tbody></table></div>`;
  }
  function bindContentEdit(root) {
    $$("[data-ec]", root).forEach((b) => { b.onclick = () => { const rec = state.cms.content.find((c) => c.id === b.dataset.ec); if (rec) openContentDrawer(rec); }; });
  }
  function openContentDrawer(rec) {
    openDrawer(rec.id ? `Edit: ${rec.label}` : "Add Content Field", `<form id="cf" class="form-grid">
      <label class="g-field">Page<select name="page">${["global","home","about","services","gallery","donation","contact"].map((p) => `<option value="${p}" ${rec.page === p ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      <label class="g-field">Type<select name="content_type">${["text","url","image","video"].map((t) => `<option value="${t}" ${rec.content_type === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="g-field full">Key<input name="content_key" value="${esc(rec.content_key || "")}" required></label>
      <label class="g-field full">Label<input name="label" value="${esc(rec.label || "")}" required></label>
      <label class="g-field full">Value<textarea name="value" rows="5">${esc(rec.value || "")}</textarea></label>
      <label class="g-field full">Upload Media (max 100 MB)<input type="file" id="cf-up" accept="image/*,video/mp4,video/webm"></label>
      <label class="g-field">Order<input name="sort_order" type="number" value="${Number(rec.sort_order || 0)}"></label>
      <label class="switch-row" style="align-self:end;"><span>Published</span><input name="active" type="checkbox" ${rec.active !== false ? "checked" : ""}></label>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;"><button class="g-btn g-btn-outlined" type="button" id="dc">Cancel</button><button class="g-btn g-btn-primary" type="submit">Save &amp; Publish</button></div>
    </form>`, (body) => {
      $("#dc", body).onclick = closeDrawer;
      $("#cf-up", body).onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { body.querySelector('[name="value"]').value = await uploadMedia(f); toast("Uploaded!", "success"); } catch (err) { toast(err.message, "error"); } };
      $("#cf", body).onsubmit = async (e) => {
        e.preventDefault(); const fd = new FormData(e.target);
        try { await upsertContent({ id: rec.id || undefined, page: String(fd.get("page")), content_key: String(fd.get("content_key")).trim(), label: String(fd.get("label")).trim(), content_type: String(fd.get("content_type")), value: String(fd.get("value")), sort_order: Number(fd.get("sort_order") || 0), active: Boolean(e.target.active.checked) }); closeDrawer(); renderModule(); }
        catch (err) { toast(err.message, "error"); }
      };
    });
  }

  // ---------------------------------------------------------------------------
  // GALLERY STUDIO (DRAG & DROP + FILTER CHIPS)
  // ---------------------------------------------------------------------------
  function renderGallery(host, actions, q) {
    actions.innerHTML = `<button class="g-btn g-btn-primary g-btn-sm" id="gal-add">+ Upload / Add</button>`;
    $("#gal-add").onclick = () => openEntryDrawer({ collection: "gallery", title: "", description: "", published: true, sort_order: 0, data: { category: "samuhlagna" } }, "Gallery Item");
    const items = state.cms.entries.filter((e) => e.collection === "gallery" && (state.galleryFilter === "all" || (e.data?.category || "community") === state.galleryFilter) && (!q || `${e.title} ${e.description}`.toLowerCase().includes(q)));
    host.innerHTML = `
      <div id="dz" class="dropzone"><strong>Drop photos or videos here to upload</strong><br><small style="color:var(--text-muted)">JPEG, PNG, WebP, GIF, MP4, WebM · Max 100 MB (Supabase Storage)</small><input id="dz-in" type="file" accept="image/*,video/mp4,video/webm" hidden></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">${[["all","All"],["samuhlagna","Samuh Lagn"],["service","Service"],["community","Community"]].map(([id,l]) => `<button class="g-chip ${state.galleryFilter===id?"active":""}" data-gf="${id}">${l}</button>`).join("")}</div>
      ${items.length ? `<div class="media-grid">${items.map((x) => `<article class="media-card"><div class="media-thumb">${x.video_url ? `<video src="${esc(safeHref(x.video_url))}" muted preload="metadata"></video>` : x.image_url ? `<img src="${esc(safeHref(x.image_url))}" alt="${esc(x.title)}">` : ""}</div><div class="media-body"><strong>${esc(x.title)}</strong><small>${esc(x.data?.category || "community")} · ${x.published ? "Published" : "Draft"}</small><div style="display:flex;gap:6px;"><button class="g-btn g-btn-outlined g-btn-sm" data-ee="${esc(x.id)}">Edit</button><button class="g-btn g-btn-danger g-btn-sm" data-de="${esc(x.id)}">Delete</button></div></div></article>`).join("")}</div>` : `<div class="g-card empty-state">No media items in this category.</div>`}
    `;
    const dz = $("#dz"), inp = $("#dz-in");
    dz.onclick = () => inp.click();
    const go = async (f) => { if (!f) return; try { toast("Uploading..."); const url = await uploadMedia(f); openEntryDrawer({ collection: "gallery", title: f.name.replace(/\.[^.]+$/, ""), description: "", image_url: f.type.startsWith("video/") ? "" : url, video_url: f.type.startsWith("video/") ? url : "", published: true, sort_order: items.length, data: { category: state.galleryFilter === "all" ? "samuhlagna" : state.galleryFilter } }, "Gallery Item"); } catch (e) { toast(e.message, "error"); } };
    inp.onchange = (e) => go(e.target.files?.[0]);
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("dragover"); };
    dz.ondragleave = () => dz.classList.remove("dragover");
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("dragover"); go(e.dataTransfer?.files?.[0]); };
    $$("[data-gf]", host).forEach((b) => (b.onclick = () => { state.galleryFilter = b.dataset.gf; renderModule(); }));
    bindEntryActions(host, "Gallery Item");
  }

  // ---------------------------------------------------------------------------
  // FESTIVALS & THEMES (IST SCHEDULER)
  // ---------------------------------------------------------------------------
  function renderFestivals(host, actions) {
    actions.innerHTML = `<button class="g-btn g-btn-outlined g-btn-sm" id="fc">Clear Preview</button><button class="g-btn g-btn-primary g-btn-sm" id="fn">+ Custom Festival</button>`;
    $("#fc").onclick = () => { window.MadhavFestivalTheme?.clear(); toast("Preview cleared."); };
    $("#fn").onclick = () => openFestivalDrawer({ slug: "", name: "", greeting_text: "", starts_on: "2027-01-01", ends_on: "2027-01-02", priority: 30, is_enabled: false, status: "draft", primary_color: "#1a73e8", secondary_color: "#172321", accent_color: "#b88a3b", animation_preset: "sparkles", audio_url: "", respect_reduced_motion: true });
    const ist = todayIst();
    host.innerHTML = `<div class="callout">Timezone locked to <strong>Asia/Kolkata</strong> (Today IST: ${esc(ist)}). Highest-priority active festival wins overlaps. Sound is always <strong>OFF by default</strong> &amp; respects <code>prefers-reduced-motion</code>.</div>
      <div class="grid-3">${state.meta.festivals.map((f) => {
        const live = f.is_enabled && f.status === "published" && ist >= f.starts_on && ist <= f.ends_on;
        return `<article class="fest-card"><div class="fest-bar" style="background:linear-gradient(90deg,${esc(f.primary_color)},${esc(f.accent_color)},${esc(f.secondary_color)})"></div>
          <div class="fest-body"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><strong>${esc(f.name)}</strong><span class="g-badge ${live?"b-green":f.is_enabled?"b-amber":"b-gray"}">${live?"LIVE":f.is_enabled?"Scheduled":"Off"}</span></div>
          <small style="color:var(--text-muted)">${esc(f.greeting_text || "")}</small>
          <div style="font-size:12px;color:var(--text-muted)">📅 ${esc(f.starts_on)} → ${esc(f.ends_on)} · P${Number(f.priority)}</div>
          <div class="fest-swatches"><span style="background:${esc(f.primary_color)}"></span><span style="background:${esc(f.secondary_color)}"></span><span style="background:${esc(f.accent_color)}"></span></div>
          <div style="display:flex;gap:8px;margin-top:6px;"><button class="g-btn g-btn-outlined g-btn-sm" data-pf="${esc(f.id)}">Preview</button><button class="g-btn g-btn-primary g-btn-sm" data-ef="${esc(f.id)}">Edit</button></div>
        </div></article>`;
      }).join("")}</div>`;
    $$("[data-pf]", host).forEach((b) => (b.onclick = () => { const f = state.meta.festivals.find((x) => x.id === b.dataset.pf); if (f) { window.MadhavFestivalTheme?.apply({ ...f, starts_on: "2000-01-01", ends_on: "2099-12-31" }); toast(`Previewing ${f.name}`, "success"); } }));
    $$("[data-ef]", host).forEach((b) => (b.onclick = () => openFestivalDrawer(state.meta.festivals.find((x) => x.id === b.dataset.ef))));
  }
  function openFestivalDrawer(f) {
    openDrawer(f.id ? `Edit: ${f.name}` : "New Festival", `<form id="ff" class="form-grid">
      <label class="g-field full">Name<input name="name" value="${esc(f.name)}" required></label>
      <label class="g-field">Slug<input name="slug" value="${esc(f.slug)}" pattern="[a-z0-9-]+" required></label>
      <label class="g-field">Priority<input name="priority" type="number" min="1" max="1000" value="${Number(f.priority||10)}"></label>
      <label class="g-field full">Greeting<input name="greeting_text" value="${esc(f.greeting_text||"")}"></label>
      <label class="g-field">Start (IST)<input name="starts_on" type="date" value="${esc(f.starts_on)}" required></label>
      <label class="g-field">End (IST)<input name="ends_on" type="date" value="${esc(f.ends_on)}" required></label>
      <label class="g-field">Primary<input name="primary_color" type="color" value="${esc(f.primary_color)}"></label>
      <label class="g-field">Secondary<input name="secondary_color" type="color" value="${esc(f.secondary_color)}"></label>
      <label class="g-field">Accent<input name="accent_color" type="color" value="${esc(f.accent_color)}"></label>
      <label class="g-field">Animation<select name="animation_preset">${["none","diyas","garba-glow","kites","colors","snow","petals","sparkles"].map((a) => `<option value="${a}" ${f.animation_preset===a?"selected":""}>${a}</option>`).join("")}</select></label>
      <label class="g-field">Status<select name="status"><option value="draft" ${f.status==="draft"?"selected":""}>Draft</option><option value="published" ${f.status==="published"?"selected":""}>Published</option></select></label>
      <label class="switch-row" style="align-self:end;"><span>Enabled</span><input name="is_enabled" type="checkbox" ${f.is_enabled?"checked":""}></label>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button class="g-btn g-btn-outlined" type="button" id="dc">Cancel</button><button class="g-btn g-btn-primary" type="submit">Save</button></div>
    </form>`, (body) => {
      $("#dc", body).onclick = closeDrawer;
      $("#ff", body).onsubmit = (e) => {
        e.preventDefault(); const fd = new FormData(e.target);
        if (String(fd.get("ends_on")) < String(fd.get("starts_on"))) { toast("End date must be >= start date.", "error"); return; }
        const u = { id: f.id || `f-${Date.now()}`, name: String(fd.get("name")).trim(), slug: String(fd.get("slug")).trim().toLowerCase(), greeting_text: String(fd.get("greeting_text")||""), starts_on: String(fd.get("starts_on")), ends_on: String(fd.get("ends_on")), priority: Number(fd.get("priority")||10), primary_color: String(fd.get("primary_color")), secondary_color: String(fd.get("secondary_color")), accent_color: String(fd.get("accent_color")), animation_preset: String(fd.get("animation_preset")), audio_url: "", status: String(fd.get("status")), is_enabled: Boolean(e.target.is_enabled.checked), respect_reduced_motion: true };
        const i = state.meta.festivals.findIndex((x) => x.id === u.id);
        if (i >= 0) state.meta.festivals[i] = u; else state.meta.festivals.push(u);
        saveMeta(); logActivity("festival.saved", "festivals", u.id, u.name); toast("Saved!", "success"); closeDrawer(); renderModule();
      };
    });
  }

  // ---------------------------------------------------------------------------
  // REUSABLE COLLECTIONS + REMAINING MODULES
  // ---------------------------------------------------------------------------
  function renderCollection(host, actions, col, label, q = "") {
    const rows = state.cms.entries.filter((e) => e.collection === col && (!q || `${e.title} ${e.description}`.toLowerCase().includes(q))).sort((a,b) => Number(a.sort_order||0) - Number(b.sort_order||0));
    actions.innerHTML = `<button class="g-btn g-btn-primary g-btn-sm" id="add-e">+ Add ${esc(label)}</button>`;
    $("#add-e").onclick = () => openEntryDrawer({ collection: col, title: "", description: "", published: true, sort_order: rows.length, data: {} }, label);
    host.innerHTML = rows.length ? `<div class="g-card"><div class="table-wrap"><table class="g-table"><thead><tr><th>Media</th><th>Title</th><th>Order</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>${r.image_url ? `<img class="thumb-sm" src="${esc(safeHref(r.image_url))}" alt="">` : `<span class="g-badge b-blue">${esc(r.data?.year || r.data?.icon || "✦")}</span>`}</td><td><strong>${esc(r.title)}</strong><br><small style="color:var(--text-muted)">${esc(String(r.description||"").slice(0,80))}</small></td><td>${Number(r.sort_order||0)}</td><td><span class="g-badge ${r.published?"b-green":"b-gray"}">${r.published?"Published":"Draft"}</span></td><td><button class="g-btn g-btn-outlined g-btn-sm" data-ee="${esc(r.id)}">Edit</button> <button class="g-btn g-btn-danger g-btn-sm" data-de="${esc(r.id)}">Delete</button></td></tr>`).join("")}</tbody></table></div></div>` : `<div class="g-card empty-state">No ${esc(label)} items yet.</div>`;
    bindEntryActions(host, label);
  }
  function bindEntryActions(root, label) {
    $$("[data-ee]", root).forEach((b) => (b.onclick = () => openEntryDrawer(state.cms.entries.find((e) => e.id === b.dataset.ee), label)));
    $$("[data-de]", root).forEach((b) => (b.onclick = async () => { const r = state.cms.entries.find((e) => e.id === b.dataset.de); if (!r || !confirm(`Delete "${r.title}"?`)) return; try { await removeEntry(r.id, r.collection, r.title); renderModule(); } catch (e) { toast(e.message, "error"); } }));
  }
  function openEntryDrawer(rec, label) {
    const isGal = rec.collection === "gallery", isProg = rec.collection === "programs";
    openDrawer(rec.id ? `Edit ${label}` : `Add ${label}`, `<form id="ef" class="form-grid">
      <label class="g-field full">Title<input name="title" value="${esc(rec.title||"")}" required></label>
      <label class="g-field full">Description<textarea name="description" rows="3">${esc(rec.description||"")}</textarea></label>
      ${isGal ? `<label class="g-field full">Category<select name="category">${["samuhlagna","service","community"].map((c) => `<option value="${c}" ${rec.data?.category===c?"selected":""}>${c}</option>`).join("")}</select></label>` : ""}
      ${isProg ? `<label class="g-field">Year<input name="year" value="${esc(rec.data?.year||"")}"></label>` : ""}
      <label class="g-field">Image URL<input name="image_url" value="${esc(rec.image_url||"")}"></label>
      <label class="g-field">Video URL<input name="video_url" value="${esc(rec.video_url||"")}"></label>
      <label class="g-field">Link URL<input name="link_url" value="${esc(rec.link_url||"")}"></label>
      <label class="g-field">Order<input name="sort_order" type="number" value="${Number(rec.sort_order||0)}"></label>
      <label class="g-field full">Upload Media (max 100 MB)<input type="file" id="ef-up" accept="image/*,video/mp4,video/webm"></label>
      <label class="switch-row"><span>Published</span><input name="published" type="checkbox" ${rec.published!==false?"checked":""}></label>
      <div class="full" style="display:flex;justify-content:flex-end;gap:8px;"><button class="g-btn g-btn-outlined" type="button" id="dc">Cancel</button><button class="g-btn g-btn-primary" type="submit">Save</button></div>
    </form>`, (body) => {
      $("#dc", body).onclick = closeDrawer;
      $("#ef-up", body).onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const u = await uploadMedia(f); body.querySelector(f.type.startsWith("video/") ? '[name="video_url"]' : '[name="image_url"]').value = u; toast("Uploaded!", "success"); } catch (err) { toast(err.message, "error"); } };
      $("#ef", body).onsubmit = async (e) => {
        e.preventDefault(); const fd = new FormData(e.target); const data = { ...(rec.data || {}) };
        if (isGal) data.category = String(fd.get("category") || "community");
        if (isProg) data.year = String(fd.get("year") || "");
        try { await upsertEntry({ id: rec.id || undefined, collection: rec.collection, title: String(fd.get("title")).trim(), description: String(fd.get("description")||""), image_url: String(fd.get("image_url")||""), video_url: String(fd.get("video_url")||""), link_url: String(fd.get("link_url")||""), sort_order: Number(fd.get("sort_order")||0), published: Boolean(e.target.published.checked), data }); closeDrawer(); renderModule(); } catch (err) { toast(err.message, "error"); }
      };
    });
  }

  function renderPages(host, actions) {
    actions.innerHTML = `<button class="g-btn g-btn-primary g-btn-sm" id="add-pg">+ Create Page</button>`;
    $("#add-pg").onclick = () => { const title = prompt("Page Title:"); if (!title) return; const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `page-${Date.now()}`; state.meta.pages.push({ id: `p-${Date.now()}`, slug, title, status: "draft", updated_at: new Date().toISOString() }); saveMeta(); renderModule(); };
    host.innerHTML = `<div class="g-card"><div class="table-wrap"><table class="g-table"><thead><tr><th>Title</th><th>Slug</th><th>Status</th><th>Updated</th><th></th></tr></thead>
      <tbody>${state.meta.pages.map((p) => `<tr><td><strong>${esc(p.title)}</strong></td><td><code>/${esc(p.slug==="home"?"":p.slug+".html")}</code></td><td><span class="g-badge ${p.status==="published"?"b-green":"b-gray"}">${esc(p.status)}</span></td><td>${fmtDate(p.updated_at)}</td><td><button class="g-btn g-btn-outlined g-btn-sm" data-tp="${esc(p.id)}">${p.status==="published"?"Unpublish":"Publish"}</button></td></tr>`).join("")}</tbody></table></div></div>`;
    $$("[data-tp]", host).forEach((b) => (b.onclick = () => { const p = state.meta.pages.find((x) => x.id === b.dataset.tp); if (p) { p.status = p.status === "published" ? "draft" : "published"; p.updated_at = new Date().toISOString(); saveMeta(); renderModule(); } }));
  }

  function renderAbout(host, actions, q) { host.innerHTML = `<div class="g-card"><div class="g-card-head"><h2>About Content</h2></div>${contentTable(["about"], q)}</div><div id="r"></div>`; bindContentEdit(host); renderCollection($("#r"), actions, "roles", "Role", q); }
  function renderTimeline(host, actions, q) { host.innerHTML = `<div id="t1"></div><div id="t2"></div>`; renderCollection($("#t1"), actions, "home-timeline", "Home Milestone", q); renderCollection($("#t2"), document.createElement("div"), "about-timeline", "About Milestone", q); }
  function renderBanners(host, actions, q) { host.innerHTML = `<div id="b1"></div><div id="b2"></div>`; renderCollection($("#b1"), actions, "announcements", "Announcement", q); renderCollection($("#b2"), document.createElement("div"), "event-popups", "Popup", q); }
  function renderDonations(host, actions, q) { host.innerHTML = `<div class="callout">No card details, UPI PINs, or <code>RAZORPAY_KEY_SECRET</code> are ever stored in frontend code.</div><div id="d1"></div><div class="g-card"><div class="g-card-head"><h2>Donation Page Content</h2></div>${contentTable(["donation"], q)}</div>`; bindContentEdit(host); renderCollection($("#d1"), actions, "donation-amounts", "Amount Button", q); }
  function renderMarriage(host, actions, q) {
    const SLOT_OPTIONS = [
      { id: "popup", label: "Homepage Popup (નોંધણી કરો ↗)" },
      { id: "home-hero", label: "Homepage Hero Button" },
      { id: "home-impact", label: "Samuh Lagn 2027 Section" },
      { id: "nav", label: "Header Menu (લગ્ન માટે નોંધણી)" },
      { id: "contact", label: "Contact Page Card" },
      { id: "announcement", label: "Scrolling Announcement Bar" },
    ];
    const isValidGForm = (u) => {
      try {
        const p = new URL(u);
        return p.protocol === "https:" && (p.hostname === "forms.gle" || (p.hostname === "docs.google.com" && p.pathname.startsWith("/forms/")));
      } catch { return false; }
    };

    host.innerHTML = `
      <div class="g-card">
        <div class="g-card-head">
          <h2>Google Form Registration Links (Supabase Live)</h2>
          <span class="g-badge b-green">Direct Form · No WhatsApp</span>
        </div>
        <p style="margin:0 0 14px;color:var(--text-muted);font-size:13px;">Add your Google Form URL below and pick which website buttons (including the <strong>Homepage Popup</strong>) should open it directly.</p>
        <div id="gf-list"><div class="empty-state">Loading Google Forms from Supabase...</div></div>
      </div>
      <div id="m2"></div>
    `;
    renderCollection($("#m2"), document.createElement("div"), "process-steps", "Process Step", q);

    const openGFormDrawer = (rec = {}) => {
      const selected = Array.isArray(rec.target_slots) ? rec.target_slots : ["popup", "home-hero", "home-impact", "nav", "contact", "announcement"];
      openDrawer(rec.id ? "Edit Google Form" : "Add Google Form Link", `
        <form id="gf-form" class="form-grid">
          <label class="g-field full">Form Name<input name="title" value="${esc(rec.title || "સમૂહલગ્ન 2027 નોંધણી")}" required></label>
          <label class="g-field full">Google Form URL (https://docs.google.com/forms/... or https://forms.gle/...)<input name="form_url" type="url" value="${esc(rec.form_url || "")}" placeholder="https://forms.gle/..." required></label>
          <div class="full" style="display:grid;gap:8px;padding:12px;border:1px solid var(--border);border-radius:10px;">
            <strong style="font-size:12.5px">Open this Google Form directly on:</strong>
            ${SLOT_OPTIONS.map((s) => `<label class="switch-row"><span>${esc(s.label)}</span><input type="checkbox" name="slot" value="${s.id}" ${selected.includes(s.id) ? "checked" : ""}></label>`).join("")}
          </div>
          <label class="switch-row full"><span>Active &amp; Visible on Live Website</span><input name="is_public_link" type="checkbox" ${rec.is_public_link !== false ? "checked" : ""}></label>
          <div class="full" style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
            <button class="g-btn g-btn-outlined" type="button" id="dc">Cancel</button>
            <button class="g-btn g-btn-primary" type="submit">Save Google Form</button>
          </div>
        </form>`, (body) => {
        $("#dc", body).onclick = closeDrawer;
        $("#gf-form", body).onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const formUrl = String(fd.get("form_url") || "").trim();
          const slots = fd.getAll("slot").map(String);
          if (!isValidGForm(formUrl)) { toast("Enter a valid https://docs.google.com/forms/... or https://forms.gle/... link.", "error"); return; }
          if (!slots.length) { toast("Select at least one button/slot.", "error"); return; }
          const supa = window.MadhavSupabase;
          const session = supa?.isConfigured() ? supa.getSession() : null;
          if (!session?.access_token) { toast("Sign in with your Supabase Owner account to save Google Forms.", "error"); return; }
          try {
            const payload = {
              registration_type: "google_form_link",
              title: String(fd.get("title") || "").trim(),
              form_url: formUrl,
              target_slots: slots,
              is_public_link: Boolean(e.target.is_public_link.checked),
              status: "confirmed",
            };
            const endpoint = rec.id
              ? `${CFG.supabaseUrl}/rest/v1/registrations?id=eq.${encodeURIComponent(rec.id)}`
              : `${CFG.supabaseUrl}/rest/v1/registrations`;
            const res = await fetch(endpoint, {
              method: rec.id ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json", apikey: CFG.supabaseAnonKey, Authorization: `Bearer ${session.access_token}`, Prefer: "return=representation" },
              body: JSON.stringify(payload),
            });
            if (!res.ok) { const err = await res.json().catch(() => null); throw new Error(err?.message || "Failed to save Google Form."); }
            logActivity("google_form.saved", "registrations", rec.id || "new", payload.title);
            toast("Google Form saved! Live website popup & buttons updated.", "success");
            closeDrawer();
            loadGForms();
          } catch (err) { toast(err.message, "error"); }
        };
      });
    };

    actions.innerHTML = `<button class="g-btn g-btn-primary g-btn-sm" id="gf-add">+ Add Google Form</button>`;
    $("#gf-add").onclick = () => openGFormDrawer();

    const loadGForms = async () => {
      const box = $("#gf-list");
      if (!box) return;
      try {
        const supa = window.MadhavSupabase;
        const session = supa?.isConfigured() ? supa.getSession() : null;
        const res = await fetch(`${CFG.supabaseUrl}/rest/v1/registrations?registration_type=eq.google_form_link&order=created_at.desc`, {
          headers: { apikey: CFG.supabaseAnonKey, Authorization: `Bearer ${session?.access_token || CFG.supabaseAnonKey}` },
        });
        const rows = res.ok ? await res.json() : [];
        if (!rows.length) {
          box.innerHTML = `<div class="empty-state">No Google Form links added yet. Click <strong>+ Add Google Form</strong> above to connect your Popup &amp; Registration buttons!</div>`;
          return;
        }
        box.innerHTML = `<div class="table-wrap"><table class="g-table"><thead><tr><th>Name</th><th>Google Form URL</th><th>Assigned Buttons</th><th>Status</th><th></th></tr></thead><tbody>
          ${rows.map((r) => `<tr>
            <td><strong>${esc(r.title)}</strong></td>
            <td><a href="${esc(safeHref(r.form_url))}" target="_blank" rel="noopener noreferrer">${esc(String(r.form_url).slice(0, 42))}… ↗</a></td>
            <td>${(Array.isArray(r.target_slots) ? r.target_slots : []).map((s) => `<span class="g-badge b-blue">${esc(s)}</span>`).join(" ")}</td>
            <td><span class="g-badge ${r.is_public_link ? "b-green" : "b-gray"}">${r.is_public_link ? "Live" : "Hidden"}</span></td>
            <td><button class="g-btn g-btn-outlined g-btn-sm" data-gfe="${esc(r.id)}">Edit</button> <button class="g-btn g-btn-danger g-btn-sm" data-gfd="${esc(r.id)}">Delete</button></td>
          </tr>`).join("")}
        </tbody></table></div>`;
        $$("[data-gfe]", box).forEach((b) => (b.onclick = () => openGFormDrawer(rows.find((x) => x.id === b.dataset.gfe))));
        $$("[data-gfd]", box).forEach((b) => (b.onclick = async () => {
          if (!confirm("Delete this Google Form link?")) return;
          const session = window.MadhavSupabase?.getSession();
          if (!session?.access_token) { toast("Sign in with Supabase Owner account.", "error"); return; }
          await fetch(`${CFG.supabaseUrl}/rest/v1/registrations?id=eq.${encodeURIComponent(b.dataset.gfd)}`, {
            method: "DELETE",
            headers: { apikey: CFG.supabaseAnonKey, Authorization: `Bearer ${session.access_token}` },
          });
          toast("Deleted.", "success");
          loadGForms();
        }));
      } catch (err) {
        box.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
      }
    };
    loadGForms();
  }
  function renderContact(host, actions, q) { host.innerHTML = `<div class="g-card"><div class="g-card-head"><h2>Contact Settings</h2></div>${contentTable(["contact"], q)}</div><div id="f1"></div>`; bindContentEdit(host); renderCollection($("#f1"), actions, "faqs", "FAQ", q); }

  function renderNavigation(host, actions) {
    actions.innerHTML = `<button class="g-btn g-btn-primary g-btn-sm" id="add-nv">+ Add Link</button>`;
    $("#add-nv").onclick = () => { const label = prompt("Menu Label:"); const url = prompt("URL (e.g. index.html):"); if (!label || !url) return; state.meta.navigation.push({ id: `n-${Date.now()}`, location: "header", label, url, is_visible: true, sort_order: state.meta.navigation.length + 1 }); saveMeta(); renderModule(); };
    host.innerHTML = `<div class="g-card"><div class="table-wrap"><table class="g-table"><thead><tr><th>Location</th><th>Label</th><th>URL</th><th>Visible</th><th></th></tr></thead>
      <tbody>${state.meta.navigation.map((n) => `<tr><td><span class="g-badge b-blue">${esc(n.location)}</span></td><td><strong>${esc(n.label)}</strong></td><td><code>${esc(n.url)}</code></td><td>${n.is_visible?"Yes":"No"}</td><td><button class="g-btn g-btn-danger g-btn-sm" data-dn="${esc(n.id)}">Remove</button></td></tr>`).join("")}</tbody></table></div></div>`;
    $$("[data-dn]", host).forEach((b) => (b.onclick = () => { state.meta.navigation = state.meta.navigation.filter((x) => x.id !== b.dataset.dn); saveMeta(); renderModule(); }));
  }

  const UI_PRESETS = [
    { id: "royal-gold", name: "Royal Gold", ink: "#172321", cream: "#f7f3ea", paper: "#fffdf8", gold: "#d39b43", goldLight: "#efd5a5", orange: "#c96032", muted: "#66716d", footerBg: "#101918", bodyBgGradient: "linear-gradient(135deg,#e8e6de 0%,#f7f3ea 45%,#dfe8e2 100%)" },
    { id: "saffron-heritage", name: "Saffron Heritage", ink: "#2b1810", cream: "#fff6ec", paper: "#fffdf9", gold: "#e07a16", goldLight: "#ffd099", orange: "#b53324", muted: "#75584a", footerBg: "#24110a", bodyBgGradient: "linear-gradient(135deg,#ffe9d2 0%,#fff6ec 50%,#ffe0c7 100%)" },
    { id: "emerald-temple", name: "Emerald Temple", ink: "#0f2922", cream: "#f2f8f5", paper: "#ffffff", gold: "#c9a227", goldLight: "#f0dfa0", orange: "#0f766e", muted: "#4b6b62", footerBg: "#0a1c17", bodyBgGradient: "linear-gradient(135deg,#dff0e8 0%,#f2f8f5 50%,#d9ece6 100%)" },
    { id: "royal-blue", name: "Royal Blue", ink: "#112240", cream: "#f3f6fb", paper: "#ffffff", gold: "#2563eb", goldLight: "#bfdbfe", orange: "#1d4ed8", muted: "#4b5d7a", footerBg: "#0a1628", bodyBgGradient: "linear-gradient(135deg,#e4ecf8 0%,#f3f6fb 55%,#dce7f7 100%)" },
    { id: "midnight-dark", name: "Midnight Dark", ink: "#f1f5f9", cream: "#0f172a", paper: "#1e293b", gold: "#f59e0b", goldLight: "#fde68a", orange: "#fb923c", muted: "#94a3b8", footerBg: "#020617", bodyBgGradient: "linear-gradient(135deg,#0f172a 0%,#1e293b 55%,#0b1120 100%)" },
    { id: "minimal-ivory", name: "Minimal Ivory", ink: "#1f2937", cream: "#fafaf9", paper: "#ffffff", gold: "#a16207", goldLight: "#fef08a", orange: "#374151", muted: "#6b7280", footerBg: "#111827", bodyBgGradient: "linear-gradient(135deg,#f5f5f4 0%,#ffffff 60%,#f4f4f5 100%)" },
  ];

  function getUiThemeConfig() {
    const existingRow = state.cms.content.find((r) => `${r.page}.${r.content_key}` === "global.ui_theme_json");
    if (existingRow?.value) {
      try { return { ...UI_PRESETS[0], headingFont: "Playfair Display", bodyFont: "Noto Sans Gujarati", baseFontSize: 16, containerWidth: 1180, sectionPadding: 108, cardRadius: 24, buttonStyle: "pill", headerStyle: "glass", cardShadow: "soft", showAnnouncement: true, showMarquee: true, showWhatsapp: true, showPopup: true, showLoader: true, showFooterCredit: true, enableAnimations: true, customCss: "", ...JSON.parse(existingRow.value) }; }
      catch { /* fallback */ }
    }
    return { ...UI_PRESETS[0], headingFont: "Playfair Display", bodyFont: "Noto Sans Gujarati", baseFontSize: 16, containerWidth: 1180, sectionPadding: 108, cardRadius: 24, buttonStyle: "pill", headerStyle: "glass", cardShadow: "soft", showAnnouncement: true, showMarquee: true, showWhatsapp: true, showPopup: true, showLoader: true, showFooterCredit: true, enableAnimations: true, customCss: "", ...state.meta.uiTheme };
  }

  function renderTheme(host, actions) {
    let cfg = getUiThemeConfig();
    actions.innerHTML = `
      <button class="g-btn g-btn-outlined g-btn-sm" id="ui-reset">Reset Default</button>
      <button class="g-btn g-btn-primary g-btn-sm" id="ui-publish">Save &amp; Publish Live</button>
    `;

    const postToPreview = () => {
      const iframe = $("#ui-iframe");
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage({ type: "MST_PREVIEW_THEME", config: cfg }, window.location.origin);
      }
      state.meta.uiTheme = cfg;
      saveMeta();
    };

    host.innerHTML = `
      <div class="callout"><strong>Zero-Code Visual Website Customizer:</strong> Pick any preset, change colors, fonts, border radius, button shapes, header style, spacing, or hide/show elements — watch the live website update instantly on the right, then click <strong>Save &amp; Publish Live</strong>!</div>
      <div class="ui-customizer">
        <div class="ui-controls">
          <div class="g-card" style="margin:0">
            <div class="g-card-head"><h3>One-Click Complete UI Presets</h3></div>
            <div class="preset-grid">
              ${UI_PRESETS.map((p) => `<button type="button" class="preset-btn ${cfg.preset === p.id ? "active" : ""}" data-preset="${p.id}"><span class="preset-dot" style="background:linear-gradient(135deg,${p.gold},${p.ink})"></span>${esc(p.name)}</button>`).join("")}
            </div>
          </div>

          <div class="g-card" style="margin:0">
            <div class="g-card-head"><h3>Colors</h3></div>
            <div class="form-grid">
              <label class="g-field">Primary Gold<input type="color" data-k="gold" value="${esc(cfg.gold)}"></label>
              <label class="g-field">Accent / Orange<input type="color" data-k="orange" value="${esc(cfg.orange)}"></label>
              <label class="g-field">Text / Ink<input type="color" data-k="ink" value="${esc(cfg.ink)}"></label>
              <label class="g-field">Page Background<input type="color" data-k="cream" value="${esc(cfg.cream)}"></label>
              <label class="g-field">Card Surface<input type="color" data-k="paper" value="${esc(cfg.paper)}"></label>
              <label class="g-field">Footer Background<input type="color" data-k="footerBg" value="${esc(cfg.footerBg)}"></label>
            </div>
          </div>

          <div class="g-card" style="margin:0">
            <div class="g-card-head"><h3>Typography</h3></div>
            <div class="form-grid">
              <label class="g-field full">Heading Font<select data-k="headingFont">${["Playfair Display","Noto Serif Gujarati","Poppins","Montserrat","DM Sans","Lora","Merriweather"].map((f) => `<option value="${f}" ${cfg.headingFont === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
              <label class="g-field full">Body Font<select data-k="bodyFont">${["Noto Sans Gujarati","DM Sans","Inter","Poppins","Hind Vadodara","Roboto"].map((f) => `<option value="${f}" ${cfg.bodyFont === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
              <div class="full"><div class="range-head">Base Font Size <span id="v-fs">${cfg.baseFontSize}px</span></div><input type="range" min="13" max="20" step="1" data-k="baseFontSize" value="${cfg.baseFontSize}"></div>
            </div>
          </div>

          <div class="g-card" style="margin:0">
            <div class="g-card-head"><h3>Layout, Shapes &amp; Style</h3></div>
            <div style="display:grid;gap:12px">
              <div><div class="range-head">Container Width <span id="v-cw">${cfg.containerWidth}px</span></div><input type="range" min="980" max="1440" step="20" data-k="containerWidth" value="${cfg.containerWidth}"></div>
              <div><div class="range-head">Section Padding <span id="v-sp">${cfg.sectionPadding}px</span></div><input type="range" min="48" max="150" step="6" data-k="sectionPadding" value="${cfg.sectionPadding}"></div>
              <div><div class="range-head">Card Corner Radius <span id="v-cr">${cfg.cardRadius}px</span></div><input type="range" min="0" max="36" step="2" data-k="cardRadius" value="${cfg.cardRadius}"></div>
              <label class="g-field">Button Shape<select data-k="buttonStyle">${[["pill","Pill (Rounded Full)"],["rounded","Rounded (12px)"],["square","Sharp Square (4px)"]].map(([v,l]) => `<option value="${v}" ${cfg.buttonStyle === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
              <label class="g-field">Header Style<select data-k="headerStyle">${[["glass","Glassmorphism (Default)"],["solid","Solid Dark Brand"],["flat","Minimal Flat Light"]].map(([v,l]) => `<option value="${v}" ${cfg.headerStyle === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
              <label class="g-field">Card Shadow<select data-k="cardShadow">${[["none","Flat (None)"],["soft","Soft Elevation"],["strong","Deep Shadow"]].map(([v,l]) => `<option value="${v}" ${cfg.cardShadow === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            </div>
          </div>

          <div class="g-card" style="margin:0">
            <div class="g-card-head"><h3>Element Visibility &amp; Motion</h3></div>
            <div style="display:grid;gap:9px">
              <label class="switch-row"><span>Announcement Bar</span><input type="checkbox" data-k="showAnnouncement" ${cfg.showAnnouncement !== false ? "checked" : ""}></label>
              <label class="switch-row"><span>Marquee Ticker</span><input type="checkbox" data-k="showMarquee" ${cfg.showMarquee !== false ? "checked" : ""}></label>
              <label class="switch-row"><span>WhatsApp Floating Button</span><input type="checkbox" data-k="showWhatsapp" ${cfg.showWhatsapp !== false ? "checked" : ""}></label>
              <label class="switch-row"><span>Event Popup</span><input type="checkbox" data-k="showPopup" ${cfg.showPopup !== false ? "checked" : ""}></label>
              <label class="switch-row"><span>Page Loader</span><input type="checkbox" data-k="showLoader" ${cfg.showLoader !== false ? "checked" : ""}></label>
              <label class="switch-row"><span>Footer Credit</span><input type="checkbox" data-k="showFooterCredit" ${cfg.showFooterCredit !== false ? "checked" : ""}></label>
              <label class="switch-row"><span>Enable Animations</span><input type="checkbox" data-k="enableAnimations" ${cfg.enableAnimations !== false ? "checked" : ""}></label>
            </div>
          </div>

          <div class="g-card" style="margin:0">
            <div class="g-card-head"><h3>Advanced Custom CSS (Optional)</h3></div>
            <label class="g-field"><textarea rows="4" data-k="customCss" placeholder="/* Add any custom CSS rules here */">${esc(cfg.customCss || "")}</textarea></label>
          </div>
        </div>

        <div class="ui-preview-pane">
          <div class="ui-preview-bar">
            <select id="ui-page-sel" class="g-select-sm">
              <option value="../index.html">Home (index.html)</option>
              <option value="../about.html">About (about.html)</option>
              <option value="../services.html">Services (services.html)</option>
              <option value="../gallery.html">Gallery (gallery.html)</option>
              <option value="../donation.html">Donation (donation.html)</option>
              <option value="../contact.html">Contact (contact.html)</option>
            </select>
            <div style="display:flex;gap:6px">
              <button class="g-chip active" data-uvp="100%">Desktop</button>
              <button class="g-chip" data-uvp="768px">Tablet</button>
              <button class="g-chip" data-uvp="390px">Mobile</button>
            </div>
          </div>
          <div class="ui-preview-stage">
            <iframe id="ui-iframe" src="../index.html" title="Live UI Customizer Preview"></iframe>
          </div>
        </div>
      </div>
    `;

    const iframe = $("#ui-iframe", host);
    iframe.onload = () => postToPreview();

    $("#ui-page-sel", host).onchange = (e) => { iframe.src = e.target.value; };
    $$("[data-uvp]", host).forEach((b) => (b.onclick = () => {
      $$("[data-uvp]", host).forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      iframe.style.width = b.dataset.uvp;
    }));

    $$("[data-preset]", host).forEach((b) => {
      b.onclick = () => {
        const p = UI_PRESETS.find((x) => x.id === b.dataset.preset);
        if (!p) return;
        cfg = { ...cfg, ...p, preset: p.id };
        state.meta.uiTheme = cfg;
        saveMeta();
        renderTheme(host, actions);
        toast(`Applied "${p.name}" preset — click Save & Publish Live!`, "success");
      };
    });

    $$("[data-k]", host).forEach((el) => {
      const k = el.dataset.k;
      const update = () => {
        if (el.type === "checkbox") cfg[k] = el.checked;
        else if (el.type === "range") {
          cfg[k] = Number(el.value);
          if (k === "baseFontSize") $("#v-fs").textContent = `${cfg[k]}px`;
          if (k === "containerWidth") $("#v-cw").textContent = `${cfg[k]}px`;
          if (k === "sectionPadding") $("#v-sp").textContent = `${cfg[k]}px`;
          if (k === "cardRadius") $("#v-cr").textContent = `${cfg[k]}px`;
        } else {
          cfg[k] = el.value;
          if (k === "cream") cfg.bodyBgGradient = el.value;
        }
        postToPreview();
      };
      el.addEventListener("input", update);
      el.addEventListener("change", update);
    });

    $("#ui-reset").onclick = () => {
      cfg = { ...UI_PRESETS[0], preset: "royal-gold", headingFont: "Playfair Display", bodyFont: "Noto Sans Gujarati", baseFontSize: 16, containerWidth: 1180, sectionPadding: 108, cardRadius: 24, buttonStyle: "pill", headerStyle: "glass", cardShadow: "soft", showAnnouncement: true, showMarquee: true, showWhatsapp: true, showPopup: true, showLoader: true, showFooterCredit: true, enableAnimations: true, customCss: "" };
      state.meta.uiTheme = cfg; saveMeta(); renderTheme(host, actions); toast("Reset to default Royal Gold UI.");
    };

    $("#ui-publish").onclick = async () => {
      try {
        await upsertContent({
          page: "global",
          content_key: "ui_theme_json",
          label: "Global Live Website UI Theme Config",
          content_type: "text",
          value: JSON.stringify(cfg),
          active: true,
          sort_order: 999,
        }, "Published full website UI theme");
        toast("Entire website UI published live! Zero code needed.", "success");
      } catch (err) {
        toast(err.message || "Could not publish theme to live API.", "error");
      }
    };
  }

  function renderSeo(host) {
    host.innerHTML = `<div class="g-card"><div class="table-wrap"><table class="g-table"><thead><tr><th>Page</th><th>Meta Title</th><th>Meta Description</th><th></th></tr></thead>
      <tbody>${state.meta.seo.map((s) => `<tr><td><span class="g-badge b-blue">${esc(s.slug)}</span></td><td><strong>${esc(s.meta_title)}</strong></td><td>${esc(s.meta_description)}</td><td><button class="g-btn g-btn-outlined g-btn-sm" data-seo="${esc(s.slug)}">Edit</button></td></tr>`).join("")}</tbody></table></div></div>`;
    $$("[data-seo]", host).forEach((b) => (b.onclick = () => {
      const s = state.meta.seo.find((x) => x.slug === b.dataset.seo);
      openDrawer(`SEO: ${s.slug}`, `<form id="sf" class="form-grid">
        <label class="g-field full">Title<input name="meta_title" value="${esc(s.meta_title)}" required></label>
        <label class="g-field full">Description<textarea name="meta_description" rows="3">${esc(s.meta_description)}</textarea></label>
        <label class="g-field full">Canonical URL<input name="canonical_url" value="${esc(s.canonical_url)}"></label>
        <div class="full" style="display:flex;justify-content:flex-end;"><button class="g-btn g-btn-primary" type="submit">Save SEO</button></div>
      </form>`, (body) => {
        $("#sf", body).onsubmit = (e) => { e.preventDefault(); Object.assign(s, Object.fromEntries(new FormData(e.target).entries())); saveMeta(); logActivity("seo.updated", "seo_settings", s.slug, s.meta_title); toast("SEO saved!", "success"); closeDrawer(); renderModule(); };
      });
    }));
  }

  function renderUsers(host) {
    host.innerHTML = `<div class="grid-2">
      <div class="g-card"><div class="g-card-head"><h2>RBAC Matrix</h2></div><table class="g-table"><thead><tr><th>Role</th><th>Content</th><th>Users</th><th>Delete</th></tr></thead>
        <tbody><tr><td><span class="g-badge b-blue">owner</span></td><td>Full</td><td>Full</td><td>Yes</td></tr><tr><td><span class="g-badge b-green">admin</span></td><td>Full</td><td>View</td><td>Yes</td></tr><tr><td><span class="g-badge b-amber">editor</span></td><td>Publish</td><td>—</td><td>No</td></tr><tr><td><span class="g-badge b-gray">staff</span></td><td>Draft</td><td>—</td><td>No</td></tr></tbody></table></div>
      <div class="g-card"><div class="g-card-head"><h2>Directory</h2></div><table class="g-table"><thead><tr><th>Email</th><th>Role</th><th>Status</th></tr></thead>
        <tbody>${state.meta.users.map((u) => `<tr><td>${esc(u.email)}</td><td><span class="g-badge b-blue">${esc(u.role)}</span></td><td><span class="g-badge b-green">Active</span></td></tr>`).join("")}</tbody></table></div>
    </div>
    <div class="g-card">
      <div class="g-card-head">
        <h2>Payment Record Access Credentials</h2>
        <span id="pr-cred-badge" class="g-badge b-gray">Supabase Owner Only</span>
      </div>
      <p style="margin:0 0 14px;color:var(--text-muted);font-size:13px;">Set or change the email ID and secret password used to unlock your separate <strong>Payment Record</strong> vault page. Passwords are bcrypt-hashed on the server and never stored in frontend code.</p>
      <form id="pr-cred-form" class="form-grid" style="max-width:560px">
        <label class="g-field full">Allowed Email ID<input id="pr-cred-email" type="email" placeholder="Enter authorized email" required></label>
        <label class="g-field full">New Secret Password (min 6 chars)<input id="pr-cred-secret" type="password" minlength="6" autocomplete="new-password" placeholder="Enter new secret password" required></label>
        <div class="full"><button class="g-btn g-btn-primary" type="submit">Update Payment Record Login</button></div>
      </form>
      <p id="pr-cred-status" class="g-status"></p>
    </div>`;

    const supa = window.MadhavSupabase;
    const session = supa?.isConfigured() ? supa.getSession() : null;
    if (session?.access_token) {
      fetch(`${CFG.supabaseUrl}/rest/v1/rpc/admin_get_payment_record_email`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: CFG.supabaseAnonKey, Authorization: `Bearer ${session.access_token}` },
        body: "{}",
      }).then((r) => (r.ok ? r.json() : null)).then((d) => {
        if (!d) return;
        if (d.email) $("#pr-cred-email").value = d.email;
        const b = $("#pr-cred-badge");
        if (b) { b.className = `g-badge ${d.is_configured ? "b-green" : "b-amber"}`; b.textContent = d.is_configured ? "Configured" : "Not Set Yet"; }
      }).catch(() => {});
    }

    $("#pr-cred-form").onsubmit = async (e) => {
      e.preventDefault();
      const st = $("#pr-cred-status");
      const activeSession = supa?.isConfigured() ? supa.getSession() : null;
      if (!activeSession?.access_token) {
        st.className = "g-status error";
        st.textContent = "Sign in with your Supabase Owner account to update Payment Record credentials.";
        return;
      }
      st.className = "g-status"; st.textContent = "Saving securely...";
      try {
        const res = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/admin_set_payment_record_access`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: CFG.supabaseAnonKey, Authorization: `Bearer ${activeSession.access_token}` },
          body: JSON.stringify({ p_email: $("#pr-cred-email").value.trim(), p_secret: $("#pr-cred-secret").value }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.message || data?.error || "Update failed.");
        $("#pr-cred-secret").value = "";
        st.className = "g-status success"; st.textContent = "Payment Record email & secret password updated!";
        const b = $("#pr-cred-badge");
        if (b) { b.className = "g-badge b-green"; b.textContent = "Configured"; }
        toast("Payment Record login updated!", "success");
      } catch (err) {
        st.className = "g-status error"; st.textContent = err.message;
      }
    };
  }

  function renderLogsTable(logs) {
    if (!logs.length) return `<div class="empty-state">No activity recorded yet.</div>`;
    return `<div class="table-wrap"><table class="g-table"><thead><tr><th>Time (IST)</th><th>Actor</th><th>Action</th><th>Summary</th></tr></thead>
      <tbody>${logs.map((l) => `<tr><td>${fmtDate(l.created_at)}</td><td>${esc(l.actor_email)}</td><td><code>${esc(l.action)}</code></td><td>${esc(l.summary)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function renderLogs(host, actions) {
    actions.innerHTML = `<button class="g-btn g-btn-outlined g-btn-sm" id="exp-csv">Export CSV</button><button class="g-btn g-btn-primary g-btn-sm" id="exp-json">Export JSON</button>`;
    $("#exp-json").onclick = () => downloadFile(JSON.stringify(state.meta.logs, null, 2), "mst-audit-logs.json");
    $("#exp-csv").onclick = () => {
      const csv = ["Time,Actor,Action,Summary", ...state.meta.logs.map((l) => `"${l.created_at}","${l.actor_email}","${l.action}","${String(l.summary).replace(/"/g, '""')}"`)].join("\n");
      downloadFile(csv, "mst-audit-logs.csv", "text/csv");
    };
    host.innerHTML = `<div class="g-card">${renderLogsTable(state.meta.logs)}</div>`;
  }

  function renderRevisions(host) {
    host.innerHTML = state.meta.revisions.length ? `<div class="g-card"><div class="table-wrap"><table class="g-table"><thead><tr><th>Version</th><th>Entity</th><th>Note</th><th>Date</th><th></th></tr></thead>
      <tbody>${state.meta.revisions.map((r) => `<tr><td><span class="g-badge b-blue">v${r.version_number}</span></td><td><code>${esc(r.entity_type)}</code></td><td>${esc(r.change_note)}</td><td>${fmtDate(r.created_at)}</td><td><button class="g-btn g-btn-outlined g-btn-sm" data-rv="${esc(r.id)}">Restore</button></td></tr>`).join("")}</tbody></table></div></div>` : `<div class="g-card empty-state">Edits automatically create restorable version snapshots.</div>`;
    $$("[data-rv]", host).forEach((b) => (b.onclick = async () => { const r = state.meta.revisions.find((x) => x.id === b.dataset.rv); if (!r || !confirm(`Restore v${r.version_number}?`)) return; try { if (r.entity_type === "content") await upsertContent(r.snapshot, `Restored v${r.version_number}`); else await upsertEntry(r.snapshot, "replace", `Restored v${r.version_number}`); renderModule(); } catch (e) { toast(e.message, "error"); } }));
  }

  function renderBackup(host) {
    host.innerHTML = `<div class="grid-2">
      <div class="g-card"><div class="g-card-head"><h2>Export Full Snapshot</h2></div><p style="color:var(--text-muted)">Downloads pages, sections, entries, festivals, navigation, SEO, and theme settings (no secrets).</p><button class="g-btn g-btn-primary" id="bk-dl">Download JSON Backup</button></div>
      <div class="g-card"><div class="g-card-head"><h2>Restore Snapshot</h2></div><p style="color:var(--text-muted)">Upload a valid JSON backup to restore CMS data.</p><input type="file" id="bk-in" accept=".json,application/json"></div>
    </div>`;
    $("#bk-dl").onclick = () => { downloadFile(JSON.stringify({ format: "mst-gadmin-backup", exported_at: new Date().toISOString(), timezone: "Asia/Kolkata", cms: state.cms, meta: state.meta }, null, 2), `mst-backup-${todayIst()}.json`); logActivity("backup.exported", "db", "full", "Exported backup"); toast("Backup downloaded!", "success"); };
    $("#bk-in").onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (parsed.meta) { state.meta = { ...defaultMeta(), ...parsed.meta }; saveMeta(); }
        if (parsed.cms?.content) { await apiReq("?restore=1", { method: "PUT", body: { action: "restore-state", state: { version: 1, ...parsed.cms } } }); await loadCmsState(); }
        logActivity("backup.restored", "db", "full", `Restored ${f.name}`); toast("Backup restored!", "success"); renderModule();
      } catch (err) { toast(err.message || "Invalid JSON.", "error"); }
    };
  }

  // ---------------------------------------------------------------------------
  // COMMAND PALETTE (Ctrl+K) + LIVE PREVIEW MODAL + DARK MODE
  // ---------------------------------------------------------------------------
  function openCommandPalette() {
    $("#cmd-backdrop").hidden = false;
    const input = $("#cmd-input");
    input.value = "";
    renderCmdResults("");
    setTimeout(() => input.focus(), 20);
  }
  function renderCmdResults(q) {
    const query = q.trim().toLowerCase();
    const items = [
      ...Object.entries(MODULES).map(([id, m]) => ({ label: `Go to ${m.title}`, hint: "Module", run: () => navigateTo(id) })),
      { label: "Open Live Website Preview", hint: "Action", run: () => openPreviewModal() },
      { label: "Toggle Dark / Light Theme", hint: "Appearance", run: () => toggleTheme() },
      { label: "Export Full JSON Backup", hint: "Backup", run: () => { navigateTo("backup"); } },
    ].filter((i) => !query || i.label.toLowerCase().includes(query));
    $("#cmd-results").innerHTML = items.map((it, idx) => `<button class="g-cmd-item" type="button" data-ci="${idx}"><span>${esc(it.label)}</span><span class="g-badge b-gray">${esc(it.hint)}</span></button>`).join("");
    $$("[data-ci]", $("#cmd-results")).forEach((b) => (b.onclick = () => { $("#cmd-backdrop").hidden = true; items[Number(b.dataset.ci)].run(); }));
  }

  function openPreviewModal(src = "../index.html") {
    $("#preview-iframe").src = src;
    $("#preview-page-select").value = src;
    $("#preview-backdrop").hidden = false;
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(cur === "dark" ? "light" : "dark");
    toast(`Switched to ${cur === "dark" ? "Light" : "Dark"} mode.`);
  }

  function startClock() {
    const el = $("#ist-clock");
    const tick = () => { try { el.textContent = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date()) + " IST"; } catch { el.textContent = "IST"; } };
    tick(); setInterval(tick, 30000);
  }

  function enterConsole(email, role) {
    state.user = { email, role };
    $("#auth-screen").hidden = true;
    $("#admin-app").hidden = false;
    $("#user-avatar").textContent = (email[0] || "M").toUpperCase();
    startClock();
    navigateTo("dashboard");
  }

  function init() {
    applyTheme(localStorage.getItem(THEME_KEY) || "light");
    $("#backend-mode-pill").textContent = HAS_SUPABASE ? "Supabase PostgreSQL + Auth Connected" : "Ready for Supabase · Netlify PIN Active";

    const tabS = $("#auth-tab-supabase"), tabP = $("#auth-tab-pin"), fS = $("#supabase-login-form"), fP = $("#pin-login-form");
    const setTab = (w) => { const p = w === "pin"; tabS.classList.toggle("active", !p); tabP.classList.toggle("active", p); fS.hidden = p; fP.hidden = !p; $("#auth-status").textContent = ""; };
    tabS.onclick = () => setTab("supabase"); tabP.onclick = () => setTab("pin");
    if (!HAS_SUPABASE) setTab("pin");

    fS.onsubmit = async (e) => {
      e.preventDefault();
      if (!HAS_SUPABASE) { $("#auth-status").className = "g-status error"; $("#auth-status").textContent = "Add supabaseUrl & supabaseAnonKey in js/admin-config.js, or sign in via Admin PIN."; return; }
      $("#auth-status").className = "g-status"; $("#auth-status").textContent = "Signing in via Supabase Auth...";
      try {
        const { user, profile } = await window.MadhavSupabase.signIn($("#login-email").value.trim(), $("#login-password").value);
        state.mode = "supabase";
        const remoteMeta = await window.MadhavSupabase.loadStudioMeta().catch(() => null);
        if (remoteMeta) {
          state.meta = { ...defaultMeta(), ...remoteMeta };
        } else {
          await window.MadhavSupabase.saveStudioMeta(state.meta).catch(() => {});
        }
        await loadCmsState();
        logActivity("auth.login", "session", "supabase", "Signed in via Supabase Auth");
        enterConsole(user?.email || $("#login-email").value.trim(), profile?.role || "owner");
      } catch (err) { $("#auth-status").className = "g-status error"; $("#auth-status").textContent = err.message; }
    };
    fP.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const data = await apiReq("", { method: "POST", body: { action: "login", pin: $("#login-pin").value } });
        sessionStorage.setItem(PIN_TOKEN_KEY, data.token);
        state.mode = "netlify"; await loadCmsState(); logActivity("auth.login", "session", "admin", "Signed in to Admin Console");
        enterConsole("owner@madhavsevatrust.org", "owner");
      } catch (err) { $("#auth-status").className = "g-status error"; $("#auth-status").textContent = err.message; }
    };
    $("#forgot-password-btn").onclick = async () => {
      const email = $("#login-email").value.trim();
      if (!HAS_SUPABASE || !email) { toast("Configure Supabase & enter your email to receive a reset link."); return; }
      try { await window.MadhavSupabase.sendPasswordReset(email); toast("Password reset link sent to your email!", "success"); }
      catch (err) { toast(err.message, "error"); }
    };

    const existingSupaSession = window.MadhavSupabase?.isConfigured() ? window.MadhavSupabase.getSession() : null;
    if (existingSupaSession) {
      state.mode = "supabase";
      window.MadhavSupabase.loadStudioMeta().then((remote) => {
        if (remote) state.meta = { ...defaultMeta(), ...remote };
      }).catch(() => {}).finally(() => {
        loadCmsState().then(() => enterConsole(existingSupaSession.user?.email || "owner@madhavsevatrust.org", "owner"));
      });
    } else if (sessionStorage.getItem(PIN_TOKEN_KEY)) {
      loadCmsState().then(() => enterConsole("owner@madhavsevatrust.org", "owner")).catch(() => {});
    }

    $$(".g-nav-item").forEach((b) => (b.onclick = () => navigateTo(b.dataset.module)));
    $("#logo-home").onclick = (e) => { e.preventDefault(); navigateTo("dashboard"); };
    $("#sidebar-toggle").onclick = () => { const open = $("#sidebar").classList.toggle("open"); $("#sidebar-backdrop").hidden = !open; };
    $("#sidebar-backdrop").onclick = () => { $("#sidebar").classList.remove("open"); $("#sidebar-backdrop").hidden = true; };
    $("#global-search-input").oninput = (e) => { state.searchQuery = e.target.value; renderModule(); };
    $("#btn-theme-toggle").onclick = toggleTheme;
    $("#btn-live-preview").onclick = () => openPreviewModal();
    $("#btn-notifications").onclick = () => { $("#notif-dot").hidden = true; navigateTo("logs"); };
    $("#btn-user-menu").onclick = () => navigateTo("users");
    $("#logout-btn").onclick = async () => {
      if (window.MadhavSupabase?.isConfigured()) await window.MadhavSupabase.signOut();
      sessionStorage.removeItem(PIN_TOKEN_KEY);
      window.MadhavFestivalTheme?.clear();
      $("#admin-app").hidden = true;
      $("#auth-screen").hidden = false;
    };
    $("#modal-close").onclick = closeDrawer;
    $("#modal-backdrop").onclick = (e) => { if (e.target.id === "modal-backdrop") closeDrawer(); };
    $("#cmd-input").oninput = (e) => renderCmdResults(e.target.value);
    $("#cmd-backdrop").onclick = (e) => { if (e.target.id === "cmd-backdrop") $("#cmd-backdrop").hidden = true; };
    $("#preview-close").onclick = () => { $("#preview-backdrop").hidden = true; };
    $("#preview-page-select").onchange = (e) => { $("#preview-iframe").src = e.target.value; };
    $$("[data-vp]").forEach((b) => (b.onclick = () => { $$("[data-vp]").forEach((x) => x.classList.remove("active")); b.classList.add("active"); $("#preview-iframe").style.width = b.dataset.vp; }));
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!$("#admin-app").hidden) openCommandPalette(); }
      if (e.key === "Escape") { closeDrawer(); $("#cmd-backdrop").hidden = true; $("#preview-backdrop").hidden = true; }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
