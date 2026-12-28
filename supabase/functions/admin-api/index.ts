// Supabase Edge Function: admin-api
// Handles privileged operations that MUST NOT rely on frontend-only checks:
// - Role updates (owner only)
// - Server-validated audit logging
// - Revision restoration
// - Full CMS JSON backup export (no secrets/passwords included)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const VALID_ROLES = new Set(["owner", "admin", "editor", "staff"]);
const BACKUP_TABLES = [
  "pages",
  "page_sections",
  "services",
  "events",
  "timeline_items",
  "gallery_albums",
  "gallery_items",
  "festivals",
  "festival_themes",
  "banners",
  "donations",
  "contact_settings",
  "navigation_items",
  "site_settings",
  "seo_settings",
];

function json(status: number, data: unknown) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json(401, { error: "Authentication required." });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceRoleKey) {
      return json(503, { error: "Server environment variables are not configured." });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    const { data: userData, error: userErr } = await adminClient.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return json(401, { error: "Invalid or expired session." });
    }

    const { data: actorProfile } = await adminClient
      .from("profiles")
      .select("id, email, role, is_active")
      .eq("id", userData.user.id)
      .single();

    if (!actorProfile || !actorProfile.is_active) {
      return json(403, { error: "Account is not active for CMS access." });
    }

    const body = await req.json();
    const action = String(body?.action ?? "");

    if (action === "update-user-role") {
      if (actorProfile.role !== "owner") {
        return json(403, { error: "Only the Owner can change user roles." });
      }
      const targetUserId = String(body.user_id ?? "");
      const newRole = String(body.role ?? "");
      const isActive = Boolean(body.is_active ?? true);
      if (!targetUserId || !VALID_ROLES.has(newRole)) {
        return json(400, { error: "Invalid user_id or role." });
      }
      const { error } = await adminClient
        .from("profiles")
        .update({ role: newRole, is_active: isActive })
        .eq("id", targetUserId);
      if (error) return json(400, { error: error.message });

      await adminClient.from("activity_logs").insert({
        actor_id: actorProfile.id,
        actor_email: actorProfile.email,
        actor_role: actorProfile.role,
        action: "user.role.updated",
        entity_type: "profiles",
        entity_id: targetUserId,
        summary: `Updated role to ${newRole} (active=${isActive})`,
      });
      return json(200, { ok: true });
    }

    if (action === "export-backup") {
      if (!["owner", "admin"].includes(actorProfile.role)) {
        return json(403, { error: "Only Owner or Administrator can export backups." });
      }
      const snapshot: Record<string, unknown> = {};
      for (const table of BACKUP_TABLES) {
        const { data, error } = await adminClient.from(table).select("*");
        if (error) throw error;
        snapshot[table] = data ?? [];
      }
      await adminClient.from("activity_logs").insert({
        actor_id: actorProfile.id,
        actor_email: actorProfile.email,
        actor_role: actorProfile.role,
        action: "backup.exported",
        entity_type: "database",
        entity_id: "full",
        summary: "Exported CMS JSON backup (no secrets included)",
      });
      return json(200, {
        format: "madhav-seva-trust-supabase-backup",
        exported_at: new Date().toISOString(),
        timezone: "Asia/Kolkata",
        tables: snapshot,
      });
    }

    if (action === "restore-revision") {
      if (!["owner", "admin", "editor"].includes(actorProfile.role)) {
        return json(403, { error: "Insufficient permissions to restore revisions." });
      }
      const revisionId = String(body.revision_id ?? "");
      if (!revisionId) return json(400, { error: "revision_id is required." });
      const { data: rev, error: revErr } = await adminClient
        .from("content_revisions")
        .select("*")
        .eq("id", revisionId)
        .single();
      if (revErr || !rev) return json(404, { error: "Revision not found." });

      if (!BACKUP_TABLES.includes(rev.entity_type)) {
        return json(400, { error: "Unsupported entity type for restore." });
      }
      const { error: upsertErr } = await adminClient
        .from(rev.entity_type)
        .upsert(rev.snapshot);
      if (upsertErr) return json(400, { error: upsertErr.message });

      await adminClient.from("activity_logs").insert({
        actor_id: actorProfile.id,
        actor_email: actorProfile.email,
        actor_role: actorProfile.role,
        action: "revision.restored",
        entity_type: rev.entity_type,
        entity_id: rev.entity_id,
        summary: `Restored revision v${rev.version_number}`,
      });
      return json(200, { ok: true, restored: rev.entity_type, id: rev.entity_id });
    }

    return json(400, { error: "Unknown admin action." });
  } catch (err) {
    console.error("admin-api error:", err);
    return json(500, { error: "Internal server error." });
  }
});
