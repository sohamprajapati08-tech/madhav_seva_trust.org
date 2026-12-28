import assert from "node:assert/strict";
import test from "node:test";
import {
  upsertEventPopupEntry,
  upsertGoogleFormEntry
} from "../netlify/functions/managed-entry-state.mjs";

test("assigns each registration button to one Google Form", () => {
  const entries = [
    { id: "form-a", collection: "google-forms", data: { targets: ["nav", "contact"] } },
    { id: "form-b", collection: "google-forms", data: { targets: ["home-hero"] } }
  ];
  const updated = upsertGoogleFormEntry(entries, {
    id: "form-c",
    collection: "google-forms",
    data: { targets: ["nav"] }
  });

  assert.deepEqual(updated[0].data.targets, ["contact"]);
  assert.deepEqual(updated[1].data.targets, ["home-hero"]);
  assert.deepEqual(updated[2].data.targets, ["nav"]);
});

test("publishing a popup hides the previous one but saving a hidden popup does not", () => {
  const entries = [
    { id: "popup-a", collection: "event-popups", published: true },
    { id: "popup-b", collection: "event-popups", published: false }
  ];
  const published = upsertEventPopupEntry(entries, {
    id: "popup-b",
    collection: "event-popups",
    published: true
  });

  assert.equal(published[0].published, false);
  assert.equal(published[1].published, true);
  const hidden = upsertEventPopupEntry(published, {
    id: "popup-b",
    collection: "event-popups",
    published: false
  });
  assert.equal(hidden[0].published, false);
  assert.equal(hidden[1].published, false);
});
