import { createHmac, timingSafeEqual } from "node:crypto";

const MIN_AMOUNT_PAISE = 100;
const MAX_AMOUNT_PAISE = 100_000_000;
const PURPOSES = new Set(["general", "samuhlagna", "education", "medical", "other"]);

function invalid(message) {
  const error = new Error(message);
  error.statusCode = 400;
  throw error;
}

function normalizePhone(value) {
  if (typeof value !== "string" || !/^\+?[\d\s()-]{10,20}$/.test(value.trim())) {
    invalid("Enter a valid phone number.");
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (value.trim().startsWith("+") && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  invalid("Enter a valid phone number.");
}

export function normalizeDonation(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    invalid("Donation details are invalid.");
  }

  const amountText = typeof body.amount === "number" ? String(body.amount) : body.amount;
  if (typeof amountText !== "string" || !/^\d{1,7}(?:\.\d{1,2})?$/.test(amountText)) {
    invalid("Enter a valid donation amount.");
  }
  const [rupees, paise = ""] = amountText.split(".");
  const amountPaise = Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
  if (!Number.isSafeInteger(amountPaise) ||
      amountPaise < MIN_AMOUNT_PAISE ||
      amountPaise > MAX_AMOUNT_PAISE) {
    invalid("Donation amount must be between ₹1 and ₹10,00,000.");
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120 || /[\u0000-\u001f\u007f]/.test(name)) {
    invalid("Enter a valid donor name.");
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    invalid("Enter a valid email address.");
  }
  const purpose = body.purpose;
  if (typeof purpose !== "string" || !PURPOSES.has(purpose)) {
    invalid("Choose a valid donation purpose.");
  }
  const note = body.note === undefined ? "" : body.note;
  if (typeof note !== "string" || note.length > 250) {
    invalid("Donation note must be 250 characters or fewer.");
  }

  return {
    amountPaise,
    donor: { name, email, phone: normalizePhone(body.phone) },
    purpose,
    note: note.trim()
  };
}

function matchesHexDigest(expected, received) {
  if (typeof received !== "string" || !/^[a-f0-9]{64}$/i.test(received)) return false;
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");
  return expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function verifyCheckoutSignature(orderId, paymentId, signature, secret) {
  const expected = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return matchesHexDigest(expected, signature);
}

export function verifyWebhookSignature(rawBody, signature, secret) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return matchesHexDigest(expected, signature);
}
