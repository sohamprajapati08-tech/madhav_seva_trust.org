import assert from "node:assert/strict";
import test from "node:test";
import { hasValidMediaSignature } from "../netlify/functions/media-validation.mjs";

test("accepts supported media signatures and rejects MIME-only spoofing", () => {
  const validCases = [
    ["image/jpeg", [0xff, 0xd8, 0xff, 0x00]],
    ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["image/webp", [...Buffer.from("RIFF"), 0x00, 0x00, 0x00, 0x00, ...Buffer.from("WEBP")]],
    ["image/gif", [...Buffer.from("GIF89a"), 0x00]],
    ["video/mp4", [0x00, 0x00, 0x00, 0x18, ...Buffer.from("ftyp"), 0x00]],
    ["video/webm", [0x1a, 0x45, 0xdf, 0xa3, 0x00]]
  ];

  for (const [contentType, bytes] of validCases) {
    assert.equal(hasValidMediaSignature(Uint8Array.from(bytes), contentType), true, contentType);
  }

  assert.equal(hasValidMediaSignature(Buffer.from("<script>alert(1)</script>"), "image/png"), false);
  assert.equal(hasValidMediaSignature(Buffer.from("RIFFxxxxWEBP"), "image/jpeg"), false);
  assert.equal(hasValidMediaSignature(new Uint8Array(), "image/gif"), false);
});
