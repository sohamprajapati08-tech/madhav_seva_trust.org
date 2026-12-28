import assert from "node:assert/strict";
import test from "node:test";
import { nextRequestRateLimitState } from "../netlify/functions/request-rate-limit.mjs";

test("enforces a fixed per-client request window without sharing counts", () => {
  const now = 3_000_000;
  const first = nextRequestRateLimitState(null, "client-a", 2, 60_000, now);
  const second = nextRequestRateLimitState(first.state, "client-a", 2, 60_000, now + 1);
  const blocked = nextRequestRateLimitState(second.state, "client-a", 2, 60_000, now + 2);
  const otherClient = nextRequestRateLimitState(blocked.state, "client-b", 2, 60_000, now + 3);

  assert.equal(first.limited, false);
  assert.equal(second.limited, false);
  assert.equal(blocked.limited, true);
  assert.equal(blocked.retryAfter, 60);
  assert.equal(otherClient.limited, false);
});

test("resets expired client windows and rejects invalid stored state", () => {
  const now = 4_000_000;
  const prior = nextRequestRateLimitState(null, "client-a", 1, 60_000, now);
  const reset = nextRequestRateLimitState(prior.state, "client-a", 1, 60_000, now + 60_000);

  assert.equal(reset.limited, false);
  assert.equal(reset.state.clients["client-a"].count, 1);
  assert.throws(() => nextRequestRateLimitState({ version: 1, clients: { bad: {} } }, "client-a", 1, 60_000, now));
});
