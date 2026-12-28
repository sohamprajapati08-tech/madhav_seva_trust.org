import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  normalizeDonation,
  verifyCheckoutSignature,
  verifyWebhookSignature
} from "../netlify/functions/payment-utils.mjs";

const validDonation = {
  amount: "1.25",
  name: "Test Donor",
  email: "DONOR@example.com",
  phone: "99982 01643",
  purpose: "general"
};

test("normalizes donor details and converts rupees to paise", () => {
  assert.deepEqual(normalizeDonation(validDonation), {
    amountPaise: 125,
    donor: {
      name: "Test Donor",
      email: "donor@example.com",
      phone: "+919998201643"
    },
    purpose: "general",
    note: ""
  });
});

test("rejects malformed, too-small, too-large, and unsupported donation values", () => {
  for (const donation of [
    { ...validDonation, amount: "1.001" },
    { ...validDonation, amount: "0.99" },
    { ...validDonation, amount: "1000000.01" },
    { ...validDonation, purpose: "unknown" },
    { ...validDonation, phone: "123" }
  ]) {
    assert.throws(() => normalizeDonation(donation), { statusCode: 400 });
  }
});

test("verifies Razorpay checkout and raw-body webhook HMAC signatures", () => {
  const secret = "test-secret";
  const orderId = "order_123abc";
  const paymentId = "pay_456def";
  const checkoutSignature = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const rawBody = '{"event":"payment.captured"}';
  const webhookSignature = createHmac("sha256", secret).update(rawBody).digest("hex");

  assert.equal(verifyCheckoutSignature(orderId, paymentId, checkoutSignature, secret), true);
  assert.equal(verifyCheckoutSignature(orderId, paymentId, "0".repeat(64), secret), false);
  assert.equal(verifyWebhookSignature(rawBody, webhookSignature, secret), true);
  assert.equal(verifyWebhookSignature(`${rawBody} `, webhookSignature, secret), false);
  assert.equal(verifyWebhookSignature(rawBody, "invalid", secret), false);
});
