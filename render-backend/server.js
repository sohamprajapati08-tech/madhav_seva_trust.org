/**
 * Madhav Seva Trust — Standalone Razorpay Payment Gateway Backend (Render)
 * Zero external npm dependencies (uses Node.js 18+ built-in http, crypto, fetch).
 *
 * Endpoints:
 *   GET  /health
 *   POST /api/payments/order
 *   POST /api/payments/verify
 *   POST /api/payments/webhook
 *
 * Required Environment Variables on Render:
 *   RAZORPAY_KEY_ID
 *   RAZORPAY_KEY_SECRET          (SERVER-ONLY — never expose in frontend)
 *   RAZORPAY_WEBHOOK_SECRET      (SERVER-ONLY)
 * Optional:
 *   ALLOWED_ORIGIN               (default: https://madhavsevatrustgandhinagar.netlify.app)
 *   SUPABASE_URL                 (optional: store payment logs server-side)
 *   SUPABASE_SERVICE_ROLE_KEY    (optional: SERVER-ONLY)
 *   PORT                         (Render sets this automatically)
 */
import { createServer } from "node:http";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGIN || "https://madhavsevatrustgandhinagar.netlify.app")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

const MAX_BODY_BYTES = 16 * 1024;
const MAX_WEBHOOK_BYTES = 1024 * 1024;
const MIN_AMOUNT_PAISE = 100;
const MAX_AMOUNT_PAISE = 100_000_000;
const PURPOSES = new Set(["general", "samuhlagna", "education", "medical", "other"]);
const ORDER_ID_PATTERN = /^order_[A-Za-z0-9]+$/;
const PAYMENT_ID_PATTERN = /^pay_[A-Za-z0-9]+$/;

// In-memory store + rate limit (for production persistence, set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)
const orders = new Map();
const processedWebhookEvents = new Set();
const rateLimitMap = new Map();

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has("*") || ALLOWED_ORIGINS.has(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+--)?madhavsevatrustgandhinagar2?\.netlify\.app$/i.test(origin)) return true;
  return false;
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  const allow = isAllowedOrigin(origin)
    ? origin
    : Array.from(ALLOWED_ORIGINS)[0] || "https://madhavsevatrustgandhinagar.netlify.app";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-razorpay-signature, x-razorpay-event-id",
    Vary: "Origin",
  };
}

function sendJson(req, res, status, body, extra = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000",
    ...corsHeaders(req),
    ...extra,
  });
  res.end(payload);
}

function getCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret?.trim()) {
    throw httpError(503, "Online payments are not configured on Render yet.");
  }
  return { keyId, keySecret };
}

function checkRateLimit(ip, limit = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const key = String(ip || "unknown");
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false };
  }
  if (entry.count >= limit) {
    return { limited: true, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { limited: false };
}

function readRawBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(httpError(413, "Request body is too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function normalizePhone(value) {
  if (typeof value !== "string" || !/^\+?[\d\s()-]{10,20}$/.test(value.trim())) {
    throw httpError(400, "Enter a valid phone number.");
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (value.trim().startsWith("+") && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  throw httpError(400, "Enter a valid phone number.");
}

function normalizeDonation(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw httpError(400, "Donation details are invalid.");
  }
  const amountText = typeof body.amount === "number" ? String(body.amount) : body.amount;
  if (typeof amountText !== "string" || !/^\d{1,7}(?:\.\d{1,2})?$/.test(amountText)) {
    throw httpError(400, "Enter a valid donation amount.");
  }
  const [rupees, paise = ""] = amountText.split(".");
  const amountPaise = Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
  if (!Number.isSafeInteger(amountPaise) || amountPaise < MIN_AMOUNT_PAISE || amountPaise > MAX_AMOUNT_PAISE) {
    throw httpError(400, "Donation amount must be between ₹1 and ₹10,00,000.");
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120) throw httpError(400, "Enter a valid donor name.");
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError(400, "Enter a valid email address.");
  }
  const purpose = body.purpose;
  if (typeof purpose !== "string" || !PURPOSES.has(purpose)) {
    throw httpError(400, "Choose a valid donation purpose.");
  }
  const note = body.note === undefined ? "" : body.note;
  if (typeof note !== "string" || note.length > 250) {
    throw httpError(400, "Donation note must be 250 characters or fewer.");
  }
  return {
    amountPaise,
    donor: { name, email, phone: normalizePhone(body.phone) },
    purpose,
    note: note.trim(),
  };
}

function matchesHex(expected, received) {
  if (typeof received !== "string" || !/^[a-f0-9]{64}$/i.test(received)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(received, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function verifyCheckoutSignature(orderId, paymentId, signature, secret) {
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return matchesHex(expected, signature);
}

function verifyWebhookSignature(rawBody, signature, secret) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return matchesHex(expected, signature);
}

async function razorpayRequest(path, method, credentials, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const result = await res.json().catch(() => null);
    if (!result) throw httpError(502, "Razorpay returned an invalid response.");
    if (!res.ok) {
      console.error("Razorpay API error:", res.status, result?.error?.code || "unknown");
      throw httpError(502, "Razorpay could not process the payment request.");
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}

async function logPaymentToSupabase(event, orderData) {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return;
  const authHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };
  try {
    // 1. Upsert into private public.payment_records table
    if (orderData?.orderId) {
      await fetch(`${url}/rest/v1/payment_records?on_conflict=order_id`, {
        method: "POST",
        headers: { ...authHeaders, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          order_id: orderData.orderId,
          payment_id: orderData.paymentId || "",
          donor_name: orderData.donor?.name || "",
          donor_email: orderData.donor?.email || "",
          donor_phone: orderData.donor?.phone || "",
          amount_paise: Number(orderData.amountPaise || 0),
          currency: orderData.currency || "INR",
          purpose: orderData.purpose || "general",
          donor_note: orderData.note || "",
          payment_method: orderData.paymentMethod || "",
          status: orderData.status || "created",
        }),
      });
    }

    // 2. If donor sent a message/note on order creation, also save to contact_messages
    if (event === "payment.order.created" && orderData?.note) {
      await fetch(`${url}/rest/v1/contact_messages`, {
        method: "POST",
        headers: { ...authHeaders, Prefer: "return=minimal" },
        body: JSON.stringify({
          sender_name: orderData.donor?.name || "",
          sender_email: orderData.donor?.email || "",
          sender_phone: orderData.donor?.phone || "",
          source: "donation_note",
          subject: `Donation Note (${orderData.purpose || "general"})`,
          message: orderData.note,
          status: "new",
        }),
      });
    }

    // 3. Record audit trail entry
    await fetch(`${url}/rest/v1/activity_logs`, {
      method: "POST",
      headers: { ...authHeaders, Prefer: "return=minimal" },
      body: JSON.stringify({
        actor_email: orderData?.donor?.email || "donor",
        actor_role: "payment",
        action: event,
        entity_type: "donation_payment",
        entity_id: orderData?.orderId || "",
        summary: `₹${((orderData?.amountPaise || 0) / 100).toFixed(2)} · ${orderData?.purpose || "general"} · ${orderData?.status || ""}`,
      }),
    });
  } catch (err) {
    console.warn("Supabase payment log warning:", err.message);
  }
}

async function handleCreateOrder(req, res) {
  const credentials = getCredentials();
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const rl = checkRateLimit(ip);
  if (rl.limited) {
    return sendJson(req, res, 429, { error: "Too many payment attempts. Please wait." }, {
      "Retry-After": String(rl.retryAfter),
    });
  }
  const raw = await readRawBody(req);
  let body;
  try { body = JSON.parse(raw); } catch { throw httpError(400, "Invalid JSON body."); }
  const donation = normalizeDonation(body);
  const receipt = `don_${randomUUID().replace(/-/g, "").slice(0, 32)}`;
  const providerOrder = await razorpayRequest("/orders", "POST", credentials, {
    amount: donation.amountPaise,
    currency: "INR",
    receipt,
    notes: { purpose: donation.purpose },
  });
  if (!providerOrder?.id || providerOrder.amount !== donation.amountPaise || providerOrder.currency !== "INR") {
    throw httpError(502, "Razorpay returned an unexpected order.");
  }
  const record = {
    orderId: providerOrder.id,
    amountPaise: donation.amountPaise,
    currency: "INR",
    donor: donation.donor,
    purpose: donation.purpose,
    note: donation.note,
    status: "created",
    createdAt: new Date().toISOString(),
  };
  orders.set(providerOrder.id, record);
  await logPaymentToSupabase("payment.order.created", record);
  return sendJson(req, res, 201, {
    keyId: credentials.keyId,
    orderId: providerOrder.id,
    amount: donation.amountPaise,
    currency: "INR",
    name: "Madhav Seva Trust",
    donor: donation.donor,
  });
}

async function handleVerifyPayment(req, res) {
  const credentials = getCredentials();
  const raw = await readRawBody(req);
  let body;
  try { body = JSON.parse(raw); } catch { throw httpError(400, "Invalid JSON body."); }
  const orderId = body?.razorpay_order_id;
  const paymentId = body?.razorpay_payment_id;
  const signature = body?.razorpay_signature;
  if (typeof orderId !== "string" || !ORDER_ID_PATTERN.test(orderId) ||
      typeof paymentId !== "string" || !PAYMENT_ID_PATTERN.test(paymentId) ||
      typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) {
    throw httpError(400, "Payment verification details are invalid.");
  }
  if (!verifyCheckoutSignature(orderId, paymentId, signature, credentials.keySecret)) {
    throw httpError(400, "Payment signature is invalid.");
  }
  const payment = await razorpayRequest(`/payments/${paymentId}`, "GET", credentials);
  const existing = orders.get(orderId);
  if (payment.id !== paymentId || payment.order_id !== orderId || payment.currency !== "INR" ||
      (existing && payment.amount !== existing.amountPaise)) {
    throw httpError(400, "Payment does not match the saved order.");
  }
  const updated = {
    ...(existing || { orderId, amountPaise: payment.amount, currency: "INR" }),
    paymentId,
    paymentMethod: payment.method || "",
    status: payment.status === "captured" ? "captured" : payment.status === "failed" ? "failed" : "pending",
    capturedAt: payment.status === "captured" ? new Date().toISOString() : undefined,
  };
  orders.set(orderId, updated);
  await logPaymentToSupabase(`payment.${updated.status}`, updated);
  if (updated.status === "failed") throw httpError(402, "Razorpay reports that this payment failed.");
  return sendJson(req, res, updated.status === "captured" ? 200 : 202, {
    ok: true,
    status: updated.status,
    orderId,
  });
}

async function handleWebhook(req, res) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret?.trim()) throw httpError(503, "Webhook secret is not configured.");
  const rawBody = await readRawBody(req, MAX_WEBHOOK_BYTES);
  const signature = req.headers["x-razorpay-signature"];
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    throw httpError(400, "Webhook signature is invalid.");
  }
  const eventId = req.headers["x-razorpay-event-id"];
  if (eventId && processedWebhookEvents.has(String(eventId))) {
    return sendJson(req, res, 200, { ok: true, duplicate: true });
  }
  let event;
  try { event = JSON.parse(rawBody); } catch { throw httpError(400, "Invalid webhook JSON."); }
  if (event.event === "payment.captured" || event.event === "payment.failed") {
    const p = event.payload?.payment?.entity;
    if (p && ORDER_ID_PATTERN.test(p.order_id || "")) {
      const existing = orders.get(p.order_id) || { orderId: p.order_id, amountPaise: p.amount, currency: p.currency };
      if (existing.status !== "captured") {
        existing.paymentId = p.id;
        existing.paymentMethod = p.method || "";
        existing.status = event.event === "payment.captured" ? "captured" : "failed";
        orders.set(p.order_id, existing);
        await logPaymentToSupabase(`webhook.${event.event}`, existing);
      }
    }
  }
  if (eventId) processedWebhookEvents.add(String(eventId));
  return sendJson(req, res, 200, { ok: true });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(req));
      res.end();
      return;
    }
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return sendJson(req, res, 200, {
        ok: true,
        service: "madhav-seva-trust-payment-backend",
        razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        timestamp: new Date().toISOString(),
      });
    }
    if (req.method === "POST" && url.pathname === "/api/payments/order") return await handleCreateOrder(req, res);
    if (req.method === "POST" && url.pathname === "/api/payments/verify") return await handleVerifyPayment(req, res);
    if (req.method === "POST" && url.pathname === "/api/payments/webhook") return await handleWebhook(req, res);
    return sendJson(req, res, 404, { error: "Endpoint not found." });
  } catch (err) {
    const status = Number.isInteger(err.statusCode) ? err.statusCode : 500;
    if (status >= 500) console.error("Payment server error:", err);
    return sendJson(req, res, status, {
      error: status >= 500 ? "Payment service temporarily unavailable." : err.message,
    });
  }
});

server.listen(PORT, () => {
  console.log(`Madhav Seva Trust Payment Backend listening on port ${PORT}`);
});
