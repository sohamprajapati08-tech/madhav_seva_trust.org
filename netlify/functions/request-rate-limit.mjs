import { createHmac } from "node:crypto";

const MAX_TRACKED_CLIENTS = 2_048;
const MAX_WRITE_ATTEMPTS = 5;

function rateState(clients = {}) {
  return { version: 1, clients };
}

export function nextRequestRateLimitState(current, clientKey, limit, windowMs, now = Date.now()) {
  if (!Number.isSafeInteger(limit) || limit < 1 ||
      !Number.isSafeInteger(windowMs) || windowMs < 1 ||
      typeof clientKey !== "string" || !clientKey) {
    throw new Error("Request rate-limit parameters are invalid.");
  }
  if (current && (current.version !== 1 || !current.clients ||
      typeof current.clients !== "object" || Array.isArray(current.clients))) {
    throw new Error("Stored request rate-limit state is invalid.");
  }

  const activeClients = {};
  for (const [key, bucket] of Object.entries(current?.clients || {})) {
    if (!bucket || !Number.isSafeInteger(bucket.windowStartedAt) ||
        !Number.isSafeInteger(bucket.count) || bucket.count < 1) {
      throw new Error("Stored request rate-limit bucket is invalid.");
    }
    if (now >= bucket.windowStartedAt && now - bucket.windowStartedAt < windowMs) {
      activeClients[key] = bucket;
    }
  }

  const existingBucket = activeClients[clientKey];
  if (existingBucket && existingBucket.count >= limit) {
    const state = Object.keys(activeClients).length === Object.keys(current?.clients || {}).length
      ? current
      : rateState(activeClients);
    return {
      state,
      limited: true,
      retryAfter: Math.max(1, Math.ceil((existingBucket.windowStartedAt + windowMs - now) / 1000))
    };
  }

  if (!existingBucket && Object.keys(activeClients).length >= MAX_TRACKED_CLIENTS) {
    const earliestExpiry = Math.min(...Object.values(activeClients)
      .map(bucket => bucket.windowStartedAt + windowMs));
    return {
      state: rateState(activeClients),
      limited: true,
      retryAfter: Math.max(1, Math.ceil((earliestExpiry - now) / 1000))
    };
  }

  activeClients[clientKey] = {
    windowStartedAt: existingBucket?.windowStartedAt ?? now,
    count: (existingBucket?.count || 0) + 1
  };
  return { state: rateState(activeClients), limited: false, retryAfter: 0 };
}

export async function consumeRequestRateLimit(store, scope, clientIp, secret, limit, windowMs) {
  if (typeof secret !== "string" || !secret) {
    throw new Error("Request rate-limit signing secret is not configured.");
  }
  const ip = typeof clientIp === "string" && clientIp ? clientIp : "unknown";
  const clientKey = createHmac("sha256", secret).update(ip).digest("hex");
  const key = `request-limits/${scope}`;

  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
    const snapshot = await store.getWithMetadata(key, { type: "json" });
    const decision = nextRequestRateLimitState(snapshot?.data, clientKey, limit, windowMs);
    if (decision.limited && decision.state === snapshot?.data) return decision;
    const write = await store.setJSON(key, decision.state, snapshot?.etag
      ? { onlyIfMatch: snapshot.etag }
      : { onlyIfNew: true });
    if (write.modified) return decision;
  }

  const error = new Error("Request rate-limit state changed concurrently. Retry shortly.");
  error.statusCode = 503;
  throw error;
}
