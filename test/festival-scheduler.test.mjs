import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  getTodayInKolkata,
  resolveActiveFestival,
  hasRolePermission,
  isValidFestivalRange,
} from "../netlify/functions/festival-scheduler.mjs";

test("computes current date in Asia/Kolkata timezone", () => {
  // 2026-12-24 20:00 UTC is 2026-12-25 01:30 IST
  const istChristmas = new Date("2026-12-24T20:00:00.000Z");
  assert.equal(getTodayInKolkata(istChristmas), "2026-12-25");
});

test("selects highest-priority active published festival and keeps audio off", () => {
  const festivals = [
    { slug: "low", name: "Low", starts_on: "2026-12-24", ends_on: "2026-12-26", priority: 10, is_enabled: true, status: "published", audio_enabled_default: true },
    { slug: "high", name: "High", starts_on: "2026-12-24", ends_on: "2026-12-26", priority: 80, is_enabled: true, status: "published", audio_enabled_default: true },
    { slug: "disabled", name: "Disabled", starts_on: "2026-12-24", ends_on: "2026-12-26", priority: 999, is_enabled: false, status: "published" },
    { slug: "draft", name: "Draft", starts_on: "2026-12-24", ends_on: "2026-12-26", priority: 999, is_enabled: true, status: "draft" },
  ];
  const active = resolveActiveFestival(festivals, new Date("2026-12-25T06:00:00.000Z"));
  assert.equal(active?.slug, "high");
  assert.equal(active?.audio_enabled_default, false);
});

test("returns null when no festival matches the current IST date", () => {
  const festivals = [
    { slug: "expired", starts_on: "2026-11-01", ends_on: "2026-11-05", priority: 50, is_enabled: true, status: "published" },
  ];
  assert.equal(resolveActiveFestival(festivals, new Date("2026-12-25T06:00:00.000Z")), null);
});

test("validates festival date ranges and role permissions", () => {
  assert.equal(isValidFestivalRange("2027-01-13", "2027-01-15"), true);
  assert.equal(isValidFestivalRange("2027-01-15", "2027-01-13"), false);
  assert.equal(hasRolePermission("owner", ["owner", "admin"]), true);
  assert.equal(hasRolePermission("staff", ["owner", "admin"]), false);
});

test("supabase migration includes all 20 required tables with RLS enabled", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/001_initial_schema.sql", import.meta.url),
    "utf8"
  );
  const requiredTables = [
    "profiles",
    "pages",
    "page_sections",
    "media",
    "services",
    "events",
    "timeline_items",
    "festivals",
    "festival_themes",
    "banners",
    "gallery_albums",
    "gallery_items",
    "donations",
    "registrations",
    "contact_settings",
    "navigation_items",
    "site_settings",
    "seo_settings",
    "activity_logs",
    "content_revisions",
  ];
  for (const table of requiredTables) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}\\b`), `Missing table: ${table}`);
    assert.match(sql, new RegExp(`'${table}'`), `Missing RLS loop entry for: ${table}`);
  }
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /Asia\/Kolkata/);
});
