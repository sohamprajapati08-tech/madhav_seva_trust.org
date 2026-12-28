import { randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";
import {
  normalizeDonation,
  verifyCheckoutSignature,
  verifyWebhookSignature
} from "./payment-utils.mjs";
import { consumeRequestRateLimit } from "./request-rate-limit.mjs";

let paymentStore;
let requestRateLimitStore;
const MAX_BODY_BYTES = 16 * 1024;
const ORDER_ID_PATTERN = /^order_[A-Za-z0-9]+$/;
const PAYMENT_ID_PATTERN = /^pay_[A-Za-z0-9]+$/;

function getPaymentStore() {
  if (!paymentStore) {
    paymentStore = getStore("madhav-seva-trust-payments", { consistency: "strong" });
  }
  return paymentStore;
}

function getRequestRateLimitStore() {
  if (!requestRateLimitStore) {
    requestRateLimitStore = getStore("madhav-seva-trust-rate-limits", { consistency: "strong" });
  }
  return requestRateLimitStore;
}

function response(status, body, extraHeaders = {}) {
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

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret?.trim()) {
    throw httpError(503, "Online payments are not configured yet.");
  }
  return { keyId, keySecret };
}

async function readJsonBody(request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    throw httpError(413, "Request body is too large.");
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    throw httpError(413, "Request body is too large.");
  }
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    throw httpError(400, "Request body must be valid JSON.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw httpError(400, "Request body must be a JSON object.");
  }
  return value;
}

async function razorpayRequest(path, method, credentials, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let result;
  try {
    const fetchResponse = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`,
        "Content-Type": "application/json"
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
    try {
      result = await fetchResponse.json();
    } catch {
      throw httpError(502, "Razorpay returned an invalid response.");
    }
    if (!fetchResponse.ok) {
      console.error("Razorpay API request failed.", {
        status: fetchResponse.status,
        code: result?.error?.code || "unknown"
      });
      throw httpError(502, "Razorpay could not process the payment request.");
    }
  } finally {
    clearTimeout(timeout);
  }
  return result;
}

async function createOrder(request, context) {
  const credentials = getCredentials();
  const rateLimit = await consumeRequestRateLimit(
    getRequestRateLimitStore(),
    "payment-orders",
    context?.ip,
    credentials.keySecret,
    10,
    15 * 60 * 1000
  );
  if (rateLimit.limited) {
    return response(429, { error: "Too many payment attempts. Please wait before trying again." }, {
      "Retry-After": String(rateLimit.retryAfter)
    });
  }
  const donation = normalizeDonation(await readJsonBody(request));
  const receipt = `don_${randomUUID().replace(/-/g, "").slice(0, 32)}`;
  const providerOrder = await razorpayRequest("/orders", "POST", credentials, {
    amount: donation.amountPaise,
    currency: "INR",
    receipt,
    notes: { purpose: donation.purpose }
  });
  if (!providerOrder?.id || providerOrder.amount !== donation.amountPaise ||
      providerOrder.currency !== "INR") {
    throw httpError(502, "Razorpay returned an unexpected order.");
  }

  const order = {
    orderId: providerOrder.id,
    amountPaise: donation.amountPaise,
    currency: "INR",
    donor: donation.donor,
    purpose: donation.purpose,
    note: donation.note,
    status: "created",
    createdAt: new Date().toISOString()
  };
  const write = await getPaymentStore().setJSON(`orders/${providerOrder.id}`, order, { onlyIfNew: true });
  if (!write.modified) throw httpError(409, "Could not safely save the payment order.");

  return response(201, {
    keyId: credentials.keyId,
    orderId: providerOrder.id,
    amount: donation.amountPaise,
    currency: "INR",
    name: "Madhav Seva Trust",
    donor: donation.donor
  });
}

async function updateStoredOrder(orderId, update) {
  const store = getPaymentStore();
  const key = `orders/${orderId}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const snapshot = await store.getWithMetadata(key, { type: "json" });
    if (!snapshot) return null;
    const next = update(snapshot.data);
    if (next === snapshot.data) return snapshot.data;
    const write = await store.setJSON(key, next, snapshot.etag
      ? { onlyIfMatch: snapshot.etag }
      : { onlyIfNew: true });
    if (write.modified) return next;
  }
  throw httpError(409, "Payment status changed concurrently; retry verification.");
}

function validatePaymentDetails(body) {
  const orderId = body.razorpay_order_id;
  const paymentId = body.razorpay_payment_id;
  const signature = body.razorpay_signature;
  if (typeof orderId !== "string" || !ORDER_ID_PATTERN.test(orderId) ||
      typeof paymentId !== "string" || !PAYMENT_ID_PATTERN.test(paymentId) ||
      typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) {
    throw httpError(400, "Payment verification details are invalid.");
  }
  return { orderId, paymentId, signature };
}

async function verifyPayment(request) {
  const credentials = getCredentials();
  const details = validatePaymentDetails(await readJsonBody(request));
  if (!verifyCheckoutSignature(
    details.orderId,
    details.paymentId,
    details.signature,
    credentials.keySecret
  )) {
    throw httpError(400, "Payment signature is invalid.");
  }

  const existing = await getPaymentStore().getWithMetadata(`orders/${details.orderId}`, { type: "json" });
  if (!existing) throw httpError(404, "Payment order was not found.");
  if (existing.data.status === "captured") {
    if (existing.data.paymentId !== details.paymentId) {
      throw httpError(409, "This order is already associated with another payment.");
    }
    return response(200, { ok: true, status: "captured", orderId: details.orderId });
  }

  const payment = await razorpayRequest(
    `/payments/${details.paymentId}`,
    "GET",
    credentials
  );
  if (payment.id !== details.paymentId ||
      payment.order_id !== details.orderId ||
      payment.amount !== existing.data.amountPaise ||
      payment.currency !== "INR") {
    throw httpError(400, "Payment does not match the saved order.");
  }

  if (payment.status === "captured") {
    await updateStoredOrder(details.orderId, current => ({
      ...current,
      paymentId: details.paymentId,
      paymentMethod: payment.method || "",
      status: "captured",
      capturedAt: new Date().toISOString()
    }));
    return response(200, { ok: true, status: "captured", orderId: details.orderId });
  }

  if (payment.status === "failed") {
    await updateStoredOrder(details.orderId, current => current.status === "captured"
      ? current
      : { ...current, paymentId: details.paymentId, status: "failed" });
    throw httpError(402, "Razorpay reports that this payment failed.");
  }

  await updateStoredOrder(details.orderId, current => current.status === "captured"
    ? current
    : { ...current, paymentId: details.paymentId, status: payment.status || "pending" });
  return response(202, { ok: true, status: "pending", orderId: details.orderId });
}

async function handleWebhook(request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret?.trim()) throw httpError(503, "Payment webhook is not configured yet.");
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 1024 * 1024) {
    throw httpError(413, "Webhook body is too large.");
  }
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > 1024 * 1024) {
    throw httpError(413, "Webhook body is too large.");
  }
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    throw httpError(400, "Webhook signature is invalid.");
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    throw httpError(400, "Webhook body must be valid JSON.");
  }
  const eventId = request.headers.get("x-razorpay-event-id");
  if (!eventId || !/^[A-Za-z0-9_.-]{1,128}$/.test(eventId)) {
    throw httpError(400, "Webhook event ID is missing or invalid.");
  }
  const eventKey = `webhook-events/${eventId}`;
  const store = getPaymentStore();
  const previousEvent = await store.getWithMetadata(eventKey, { type: "json" });
  if (previousEvent?.data?.processedAt) return response(200, { ok: true, duplicate: true });

  if (event.event === "payment.captured" || event.event === "payment.failed") {
    const payment = event.payload?.payment?.entity;
    if (payment && ORDER_ID_PATTERN.test(payment.order_id || "")) {
      const updated = await updateStoredOrder(payment.order_id, current => {
        if (payment.amount !== current.amountPaise || payment.currency !== "INR") {
          throw httpError(400, "Webhook payment does not match the saved order.");
        }
        if (current.status === "captured") return current;
        if (event.event === "payment.captured") {
          return {
            ...current,
            paymentId: payment.id,
            paymentMethod: payment.method || "",
            status: "captured",
            capturedAt: new Date().toISOString()
          };
        }
        return { ...current, paymentId: payment.id, status: "failed" };
      });
      if (!updated) {
        console.warn("Ignoring Razorpay webhook for an unknown order.", { orderId: payment.order_id });
      }
    }
  }

  const eventRecord = { event: event.event || "unknown", processedAt: new Date().toISOString() };
  await store.setJSON(eventKey, eventRecord, previousEvent?.etag
    ? { onlyIfMatch: previousEvent.etag }
    : { onlyIfNew: true });
  return response(200, { ok: true });
}

async function dispatch(action, request, context) {
  if (action === "order" && request.method === "POST") return await createOrder(request, context);
  if (action === "verify" && request.method === "POST") return await verifyPayment(request);
  if (action === "webhook" && request.method === "POST") return await handleWebhook(request);
  return response(405, { error: "Method or payment action is not supported." });
}

async function runAction(action, request, context) {
  try {
    return await dispatch(action, request, context);
  } catch (error) {
    console.error("Payment request failed.", error);
    return response(error.statusCode || 500, {
      error: error.statusCode ? error.message : "Payment service is temporarily unavailable."
    });
  }
}

export const handleOrderRequest = (request, context) => runAction("order", request, context);
export const handleVerifyRequest = (request, context) => runAction("verify", request, context);
export const handleWebhookRequest = (request, context) => runAction("webhook", request, context);

export default async request => {
  const url = new URL(request.url);
  const pathAction = url.pathname.match(/\/api\/payments\/(order|verify|webhook)\/?$/)?.[1];
  return await runAction(pathAction || url.searchParams.get("action"), request);
};
