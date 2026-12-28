import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import defaultState from "../../data/site-cms-defaults.mjs";
import {
  DEFAULTS_MIGRATION,
  mergeMissingDefaultData,
  restoreZeroedHeroStats
} from "./site-cms-migrations.mjs";
import { hasValidMediaSignature } from "./media-validation.mjs";
import { consumeRequestRateLimit } from "./request-rate-limit.mjs";
import {
  upsertEventPopupEntry,
  upsertGoogleFormEntry
} from "./managed-entry-state.mjs";
import {
  LOGIN_RATE_LIMIT_KEY,
  nextLoginRateLimitState
} from "./admin-login-rate-limit.mjs";

const stateStore = getStore("madhav-seva-trust-cms", { consistency: "strong" });
const mediaStore = getStore("madhav-seva-trust-media", { consistency: "strong" });
const authStore = getStore("madhav-seva-trust-auth", { consistency: "strong" });
const requestRateLimitStore = getStore("madhav-seva-trust-rate-limits", { consistency: "strong" });
const STATE_KEY = "cms-state-v1";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_JSON_BYTES = 256 * 1024;
const MAX_BACKUP_JSON_BYTES = 5 * 1024 * 1024;
const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const MIN_ADMIN_PIN_LENGTH = 12;
const GOOGLE_FORM_TARGETS = new Set([
  "home-hero",
  "home-impact",
  "nav",
  "contact",
  "popup",
  "announcement"
]);

const MEDIA_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm"
};

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Strict-Transport-Security": "max-age=31536000",
      ...extraHeaders
    }
  });
}

function cloneDefaultState() {
  const state = JSON.parse(JSON.stringify(defaultState));
  state.migrations = [DEFAULTS_MIGRATION];
  return state;
}

function isValidState(state) {
  return state && state.version === 1 &&
    Array.isArray(state.content) &&
    Array.isArray(state.entries) &&
    Array.isArray(state.collections) &&
    Array.isArray(state.submissions) &&
    (state.migrations === undefined ||
      (Array.isArray(state.migrations) && state.migrations.every(item => typeof item === "string")));
}

async function readStateSnapshot() {
  const snapshot = await stateStore.getWithMetadata(STATE_KEY, { type: "json" });
  if (!snapshot) return { state: cloneDefaultState(), etag: null };
  if (!isValidState(snapshot.data)) {
    throw new Error("Stored CMS state has an unsupported or invalid format.");
  }
  const state = snapshot.data;
  const popupSetting = defaultState.content.find(row => row.page === "home" && row.content_key === "popup.enabled");
  if (popupSetting && !state.content.some(row => row.page === "home" && row.content_key === "popup.enabled")) {
    state.content.push({ ...popupSetting });
  }
  return { state, etag: snapshot.etag };
}

async function migrateStoredDefaults() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const snapshot = await stateStore.getWithMetadata(STATE_KEY, { type: "json" });
    if (!snapshot) return;
    if (!isValidState(snapshot.data)) {
      throw new Error("Stored CMS state has an unsupported or invalid format.");
    }

    const state = snapshot.data;
    const defaultsMigrated = mergeMissingDefaultData(state, defaultState);
    const heroStatsMigrated = restoreZeroedHeroStats(state, defaultState);
    if (!defaultsMigrated && !heroStatsMigrated) return;
    const write = await stateStore.setJSON(STATE_KEY, state, snapshot.etag
      ? { onlyIfMatch: snapshot.etag }
      : { onlyIfNew: true });
    if (write.modified) return;
  }

  const error = new Error("The CMS was updated at the same time. Refresh and try again.");
  error.statusCode = 409;
  throw error;
}

async function mutateState(mutator) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const snapshot = await readStateSnapshot();
    const result = mutator(snapshot.state);
    const write = await stateStore.setJSON(STATE_KEY, snapshot.state, snapshot.etag
      ? { onlyIfMatch: snapshot.etag }
      : { onlyIfNew: true });
    if (write.modified) return result;
  }
  const error = new Error("The CMS was updated at the same time. Refresh and try again.");
  error.statusCode = 409;
  throw error;
}

function getAdminPin() {
  const pin = process.env.ADMIN_PIN;
  return typeof pin === "string" && pin.length >= MIN_ADMIN_PIN_LENGTH ? pin : "";
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

async function recordAdminLoginAttempt(isValidPin) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const snapshot = await authStore.getWithMetadata(LOGIN_RATE_LIMIT_KEY, { type: "json" });
    const result = nextLoginRateLimitState(snapshot?.data, isValidPin);
    if (result.state === snapshot?.data) return result;
    const write = await authStore.setJSON(LOGIN_RATE_LIMIT_KEY, result.state, snapshot?.etag
      ? { onlyIfMatch: snapshot.etag }
      : { onlyIfNew: true });
    if (write.modified) return result;
  }
  const error = new Error("Admin login attempts changed concurrently. Try again.");
  error.statusCode = 409;
  throw error;
}

function createSessionToken(pin) {
  const expiresAt = String(Date.now() + SESSION_TTL_MS);
  const signature = createHmac("sha256", pin).update(expiresAt).digest("base64url");
  return `${expiresAt}.${signature}`;
}

function isAdminRequest(request) {
  const pin = getAdminPin();
  if (!pin) return false;
  const token = request.headers.get("authorization")?.match(/^Bearer ([0-9]+\.[A-Za-z0-9_-]+)$/)?.[1];
  if (!token) return false;
  const [expiresAt, signature] = token.split(".");
  const expiry = Number(expiresAt);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now() || expiry > Date.now() + SESSION_TTL_MS + 60_000) {
    return false;
  }
  const expected = createHmac("sha256", pin).update(expiresAt).digest("base64url");
  return safeEqual(signature, expected);
}

async function readJsonBody(request, maxBytes = MAX_JSON_BYTES) {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    const error = new Error("Request body is too large.");
    error.statusCode = 413;
    throw error;
  }
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.statusCode = 400;
    throw error;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    const error = new Error("Request body must be a JSON object.");
    error.statusCode = 400;
    throw error;
  }
  return value;
}

function stringField(value, name, maxLength, required = false) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string" || value.length > maxLength || (required && !value.trim())) {
    const error = new Error(`Invalid ${name}.`);
    error.statusCode = 400;
    throw error;
  }
  return value;
}

function normalizeContent(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    const error = new Error("Content record is invalid.");
    error.statusCode = 400;
    throw error;
  }
  const page = stringField(record.page, "page", 40, true);
  const contentKey = stringField(record.content_key, "content key", 120, true);
  const contentType = stringField(record.content_type, "content type", 12, true);
  if (!["global", "home", "about", "services", "gallery", "donation", "contact"].includes(page) ||
      !["text", "url", "image", "video"].includes(contentType)) {
    const error = new Error("Page or content type is not supported.");
    error.statusCode = 400;
    throw error;
  }
  return {
    id: typeof record.id === "string" && record.id ? record.id : randomUUID(),
    page,
    content_key: contentKey,
    label: stringField(record.label, "label", 160, true),
    content_type: contentType,
    value: stringField(record.value, "value", 100_000),
    active: record.active !== false,
    sort_order: Number.isFinite(Number(record.sort_order)) ? Number(record.sort_order) : 0
  };
}

function normalizeEntry(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    const error = new Error("Entry record is invalid.");
    error.statusCode = 400;
    throw error;
  }
  if (!record.data || typeof record.data !== "object" || Array.isArray(record.data)) {
    const error = new Error("Entry data must be a JSON object.");
    error.statusCode = 400;
    throw error;
  }
  return {
    id: typeof record.id === "string" && record.id ? record.id : randomUUID(),
    collection: stringField(record.collection, "collection", 80, true),
    title: stringField(record.title, "title", 500, true),
    description: stringField(record.description, "description", 5_000),
    image_url: stringField(record.image_url, "image URL", 2_000),
    video_url: stringField(record.video_url, "video URL", 2_000),
    link_url: stringField(record.link_url, "link URL", 2_000),
    data: record.data,
    sort_order: Number.isFinite(Number(record.sort_order)) ? Number(record.sort_order) : 0,
    published: record.published !== false
  };
}

function isGoogleFormUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      (url.hostname === "forms.gle" ||
        (url.hostname === "docs.google.com" && url.pathname.startsWith("/forms/")));
  } catch {
    return false;
  }
}

function normalizeGoogleForm(record) {
  const normalized = normalizeEntry({ ...record, collection: "google-forms" });
  if (!isGoogleFormUrl(normalized.link_url)) {
    const error = new Error("Google Form માટે માન્ય HTTPS share link આપો.");
    error.statusCode = 400;
    throw error;
  }
  const targets = record.data?.targets;
  if (!Array.isArray(targets) || targets.length === 0 ||
      targets.some(target => !GOOGLE_FORM_TARGETS.has(target)) ||
      new Set(targets).size !== targets.length) {
    const error = new Error("Google Form કયા બટન પર ખુલશે તે પસંદ કરો.");
    error.statusCode = 400;
    throw error;
  }
  normalized.data = { targets };
  normalized.published = true;
  return normalized;
}

function normalizeEventPopup(record) {
  const normalized = normalizeEntry({ ...record, collection: "event-popups" });
  const fields = [
    "badge",
    "date",
    "year",
    "meta1_value",
    "meta1_label",
    "meta2_value",
    "meta2_label",
    "meta3_value",
    "meta3_label",
    "cta"
  ];
  const data = {};
  for (const key of fields) {
    data[key] = stringField(record.data?.[key], `popup ${key}`, 1_000);
  }
  normalized.data = data;
  return normalized;
}

function normalizeSubmission(record) {
  if (!record || typeof record !== "object" || Array.isArray(record) ||
      !["contact", "donation"].includes(record.submission_type)) {
    const error = new Error("Submission type is invalid.");
    error.statusCode = 400;
    throw error;
  }
  const amount = record.amount === null || record.amount === undefined || record.amount === ""
    ? null
    : Number(record.amount);
  if (amount !== null && (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000)) {
    const error = new Error("Donation amount is invalid.");
    error.statusCode = 400;
    throw error;
  }
  return {
    id: randomUUID(),
    submission_type: record.submission_type,
    name: stringField(record.name, "name", 160, true).trim(),
    phone: stringField(record.phone, "phone", 40, true).trim(),
    email: stringField(record.email, "email", 254).trim(),
    city: stringField(record.city, "city", 160).trim(),
    amount,
    category: stringField(record.category, "category", 160).trim(),
    preferred_language: stringField(record.preferred_language, "preferred language", 40).trim(),
    extra_info: stringField(record.extra_info, "extra information", 1_000).trim(),
    message: stringField(record.message, "message", 2_000).trim(),
    status: "new",
    created_at: new Date().toISOString()
  };
}

function normalizeStoredSubmission(record) {
  if (!record || typeof record !== "object" || Array.isArray(record) ||
      typeof record.id !== "string" || !record.id ||
      !["new", "contacted", "confirmed", "archived"].includes(record.status)) {
    const error = new Error("Backup contains an invalid submission.");
    error.statusCode = 400;
    throw error;
  }
  const submission = normalizeSubmission(record);
  const createdAt = stringField(record.created_at, "submission date", 50, true);
  if (Number.isNaN(Date.parse(createdAt))) {
    const error = new Error("Backup contains an invalid submission date.");
    error.statusCode = 400;
    throw error;
  }
  return { ...submission, id: record.id, status: record.status, created_at: createdAt };
}

function normalizeBackupState(candidate) {
  if (!isValidState(candidate) || candidate.content.length > 2_000 ||
      candidate.entries.length > 2_000 || candidate.collections.length > 100 ||
      candidate.submissions.length > 1_000) {
    const error = new Error("Backup format or record count is invalid.");
    error.statusCode = 400;
    throw error;
  }

  const ids = new Set();
  const rememberId = record => {
    if (!record || typeof record !== "object" || Array.isArray(record) ||
        typeof record.id !== "string" || !record.id || record.id.length > 100 || ids.has(record.id)) {
      const error = new Error("Backup contains a missing or duplicate record ID.");
      error.statusCode = 400;
      throw error;
    }
    ids.add(record.id);
  };
  const contentKeys = new Set();
  const content = candidate.content.map(record => {
    rememberId(record);
    const normalized = normalizeContent(record);
    const key = `${normalized.page}.${normalized.content_key}`;
    if (contentKeys.has(key)) {
      const error = new Error("Backup contains duplicate content keys.");
      error.statusCode = 400;
      throw error;
    }
    contentKeys.add(key);
    return normalized;
  });
  const entries = candidate.entries.map(record => {
    rememberId(record);
    return normalizeEntry(record);
  });
  const collections = candidate.collections.map(record => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      const error = new Error("Backup contains an invalid collection.");
      error.statusCode = 400;
      throw error;
    }
    return {
      collection: stringField(record.collection, "collection", 80, true),
      mode: record.mode === "append" ? "append" : record.mode === "replace" ? "replace" : ""
    };
  });
  if (collections.some(record => !record.mode) ||
      new Set(collections.map(record => record.collection)).size !== collections.length ||
      entries.some(entry => !collections.some(item => item.collection === entry.collection))) {
    const error = new Error("Backup contains an invalid or duplicate collection.");
    error.statusCode = 400;
    throw error;
  }
  const submissions = candidate.submissions.map(record => {
    rememberId(record);
    return normalizeStoredSubmission(record);
  });
  return {
    version: 1,
    content,
    entries,
    collections,
    submissions,
    migrations: Array.isArray(candidate.migrations) ? candidate.migrations : []
  };
}

async function serveMedia(key) {
  if (!/^media\/[0-9a-f-]+\.(jpg|png|webp|gif|mp4|webm)$/i.test(key)) {
    return jsonResponse(400, { error: "Invalid media key." });
  }
  const item = await mediaStore.getWithMetadata(key, { type: "arrayBuffer" });
  if (!item) return jsonResponse(404, { error: "Media not found." });
  const contentType = item.metadata?.contentType;
  if (!Object.prototype.hasOwnProperty.call(MEDIA_TYPES, contentType)) {
    return jsonResponse(415, { error: "Unsupported media type." });
  }
  return new Response(item.data, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Strict-Transport-Security": "max-age=31536000"
    }
  });
}

async function uploadMedia(request) {
  if (!isAdminRequest(request)) return jsonResponse(401, { error: "Admin login required." });
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const extension = MEDIA_TYPES[contentType];
  if (!extension) return jsonResponse(415, { error: "Only JPEG, PNG, WebP, GIF, MP4 and WebM files are supported." });
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_MEDIA_BYTES) {
    return jsonResponse(413, { error: "Media file must be between 1 byte and 4 MB." });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_MEDIA_BYTES) {
    return jsonResponse(413, { error: "Media file must be between 1 byte and 4 MB." });
  }
  if (!hasValidMediaSignature(bytes, contentType)) {
    return jsonResponse(415, { error: "File content does not match the selected media type." });
  }
  const key = `media/${randomUUID()}.${extension}`;
  await mediaStore.set(key, bytes, { metadata: { contentType } });
  return jsonResponse(201, { url: `/api/site-cms?media=${encodeURIComponent(key)}` });
}

export default async (request, context) => {
  try {
    const url = new URL(request.url);
    const mediaKey = url.searchParams.get("media");
    if (request.method === "GET" && mediaKey) return await serveMedia(mediaKey);

    if (request.method === "GET") {
      await migrateStoredDefaults();
      const { state } = await readStateSnapshot();
      if (url.searchParams.get("admin") === "1") {
        if (!isAdminRequest(request)) return jsonResponse(401, { error: "Admin login required." });
        return jsonResponse(200, state);
      }
      return jsonResponse(200, {
        content: state.content.filter(row => row.active),
        entries: state.entries.filter(row => row.published),
        collections: state.collections
      }, {
        "Cache-Control": "public, max-age=0, must-revalidate",
        "Netlify-CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=300"
      });
    }

    if (request.method === "POST" && url.searchParams.get("upload") === "1") {
      return await uploadMedia(request);
    }

    if (request.method === "POST") {
      const body = await readJsonBody(request);
      if (body.action === "login") {
        const pin = getAdminPin();
        if (!pin) return jsonResponse(503, { error: "Set ADMIN_PIN (at least 12 characters) in Netlify environment variables." });
        const validPin = typeof body.pin === "string" && safeEqual(body.pin, pin);
        const attempt = await recordAdminLoginAttempt(validPin);
        if (attempt.limited && !validPin) {
          return jsonResponse(429, { error: "Too many incorrect PIN attempts. Try again in 15 minutes." }, {
            "Retry-After": String(attempt.retryAfter)
          });
        }
        if (!validPin) {
          return jsonResponse(401, { error: "Admin PIN is incorrect." });
        }
        return jsonResponse(200, { ok: true, token: createSessionToken(pin) });
      }
      if (body.action === "submit") {
        const rateLimit = await consumeRequestRateLimit(
          requestRateLimitStore,
          "public-submissions",
          context?.ip,
          process.env.ADMIN_PIN || process.env.RAZORPAY_KEY_SECRET || "",
          5,
          60 * 60 * 1000
        );
        if (rateLimit.limited) {
          return jsonResponse(429, { error: "Too many submissions. Please try again later." }, {
            "Retry-After": String(rateLimit.retryAfter)
          });
        }
        const submission = normalizeSubmission(body.submission);
        await mutateState(state => {
          state.submissions.unshift(submission);
          state.submissions = state.submissions.slice(0, 1_000);
        });
        return jsonResponse(201, { ok: true });
      }
      return jsonResponse(400, { error: "Unknown request action." });
    }

    if (request.method === "PUT") {
      if (!isAdminRequest(request)) return jsonResponse(401, { error: "Admin login required." });
      const body = await readJsonBody(request, url.searchParams.get("restore") === "1"
        ? MAX_BACKUP_JSON_BYTES
        : MAX_JSON_BYTES);
      let payload;
      if (body.action === "restore-state") {
        const restoredState = normalizeBackupState(body.state);
        payload = await mutateState(state => {
          Object.assign(state, restoredState);
          return { ok: true };
        });
      } else if (body.action === "factory-reset") {
        payload = await mutateState(state => {
          const submissions = state.submissions;
          const defaults = cloneDefaultState();
          state.version = defaults.version;
          state.content = defaults.content;
          state.entries = defaults.entries;
          state.collections = defaults.collections;
          state.submissions = submissions;
          state.migrations = defaults.migrations;
          return { ok: true };
        });
      } else if (body.action === "content-batch-upsert") {
        if (!Array.isArray(body.records) || body.records.length < 1 || body.records.length > 100) {
          const error = new Error("Content batch must contain between 1 and 100 records.");
          error.statusCode = 400;
          throw error;
        }
        const records = body.records.map(normalizeContent);
        const keys = records.map(record => `${record.page}.${record.content_key}`);
        if (new Set(keys).size !== keys.length) {
          const error = new Error("Content batch contains duplicate keys.");
          error.statusCode = 400;
          throw error;
        }
        payload = await mutateState(state => {
          records.forEach(record => {
            const index = state.content.findIndex(row => row.id === record.id ||
              (row.page === record.page && row.content_key === record.content_key));
            if (index >= 0) {
              record.id = state.content[index].id;
              state.content[index] = record;
            } else {
              state.content.push(record);
            }
          });
          return { ok: true, updated: records.length };
        });
      } else if (body.action === "content-upsert") {
        const record = normalizeContent(body.record);
        payload = await mutateState(state => {
          const index = state.content.findIndex(row => row.id === record.id);
          if (index >= 0) state.content[index] = record;
          else state.content.push(record);
          return record;
        });
      } else if (body.action === "popup-delete") {
        payload = await mutateState(state => {
          state.content = state.content.filter(row =>
            row.page !== "home" || !row.content_key.startsWith("popup."));
          const setting = defaultState.content.find(row =>
            row.page === "home" && row.content_key === "popup.enabled");
          state.content.push({ ...setting, value: "false", active: true });
          return { ok: true };
        });
      } else if (body.action === "content-delete") {
        const id = stringField(body.id, "content id", 100, true);
        payload = await mutateState(state => {
          const record = state.content.find(row => row.id === id);
          if (record?.page === "home" && record.content_key === "popup.enabled") {
            record.value = "false";
            record.active = true;
          } else {
            if (record) {
              record.value = "";
              record.active = false;
              record.deleted = true;
            }
          }
          return { ok: true };
        });
      } else if (body.action === "entry-upsert") {
        const record = normalizeEntry(body.record);
        const mode = body.mode === "append" ? "append" : "replace";
        payload = await mutateState(state => {
          const index = state.entries.findIndex(row => row.id === record.id);
          if (index >= 0) state.entries[index] = record;
          else state.entries.push(record);
          const existingMode = state.collections.find(row => row.collection === record.collection);
          if (existingMode) existingMode.mode = mode;
          else state.collections.push({ collection: record.collection, mode });
          return record;
        });
      } else if (body.action === "google-form-upsert") {
        const record = normalizeGoogleForm(body.record);
        payload = await mutateState(state => {
          state.entries = upsertGoogleFormEntry(state.entries, record);
          const legacyRegistration = state.content.find(row =>
            row.page === "home" && row.content_key === "hero.register_url");
          if (legacyRegistration) legacyRegistration.active = false;
          const collection = state.collections.find(row => row.collection === "google-forms");
          if (collection) collection.mode = "replace";
          else state.collections.push({ collection: "google-forms", mode: "replace" });
          return record;
        });
      } else if (body.action === "google-form-delete") {
        const id = stringField(body.id, "Google Form id", 100, true);
        payload = await mutateState(state => {
          state.entries = state.entries.filter(row => row.id !== id || row.collection !== "google-forms");
          const legacyRegistration = state.content.find(row =>
            row.page === "home" && row.content_key === "hero.register_url");
          if (legacyRegistration) {
            legacyRegistration.active = false;
            if (id === "legacy-google-form") legacyRegistration.value = "";
          }
          return { ok: true };
        });
      } else if (body.action === "event-popup-upsert") {
        const record = normalizeEventPopup(body.record);
        payload = await mutateState(state => {
          state.entries = upsertEventPopupEntry(state.entries, record);
          const legacyPopup = state.content.find(row =>
            row.page === "home" && row.content_key === "popup.enabled");
          if (legacyPopup) legacyPopup.value = "false";
          const collection = state.collections.find(row => row.collection === "event-popups");
          if (collection) collection.mode = "replace";
          else state.collections.push({ collection: "event-popups", mode: "replace" });
          return record;
        });
      } else if (body.action === "event-popup-delete") {
        const id = stringField(body.id, "popup id", 100, true);
        payload = await mutateState(state => {
          state.entries = state.entries.filter(row => row.id !== id || row.collection !== "event-popups");
          const legacyPopup = state.content.find(row =>
            row.page === "home" && row.content_key === "popup.enabled");
          if (legacyPopup) legacyPopup.value = "false";
          return { ok: true };
        });
      } else if (body.action === "entry-delete") {
        const id = stringField(body.id, "entry id", 100, true);
        payload = await mutateState(state => {
          state.entries = state.entries.filter(row => row.id !== id);
          return { ok: true };
        });
      } else if (body.action === "submission-status") {
        const id = stringField(body.id, "submission id", 100, true);
        if (!["new", "contacted", "confirmed", "archived"].includes(body.status)) {
          return jsonResponse(400, { error: "Submission status is invalid." });
        }
        payload = await mutateState(state => {
          const record = state.submissions.find(row => row.id === id);
          if (!record) {
            const error = new Error("Submission not found.");
            error.statusCode = 404;
            throw error;
          }
          record.status = body.status;
          return record;
        });
      } else if (body.action === "submission-delete") {
        const id = stringField(body.id, "submission id", 100, true);
        payload = await mutateState(state => {
          state.submissions = state.submissions.filter(row => row.id !== id);
          return { ok: true };
        });
      } else {
        return jsonResponse(400, { error: "Unknown admin action." });
      }
      return jsonResponse(200, payload);
    }

    return jsonResponse(405, { error: "Method not allowed." }, { Allow: "GET, POST, PUT" });
  } catch (error) {
    const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    if (status >= 500) console.error("Site CMS request failed:", error);
    return jsonResponse(status, { error: status >= 500 ? "CMS storage request failed." : error.message });
  }
};
