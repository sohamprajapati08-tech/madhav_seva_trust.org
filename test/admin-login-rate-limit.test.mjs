import assert from "node:assert/strict";
import test from "node:test";
import {
  LOGIN_LOCKOUT_MS,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
  nextLoginRateLimitState
} from "../netlify/functions/admin-login-rate-limit.mjs";

test("locks admin PIN login after five failures and reports the retry interval", () => {
  const now = 1_000_000;
  let state = null;
  for (let attempt = 0; attempt < LOGIN_MAX_FAILURES; attempt++) {
    const result = nextLoginRateLimitState(state, false, now + attempt);
    state = result.state;
    assert.equal(result.limited, attempt === LOGIN_MAX_FAILURES - 1);
  }

  const locked = nextLoginRateLimitState(state, false, now + LOGIN_MAX_FAILURES);
  assert.equal(locked.limited, true);
  assert.equal(locked.retryAfter, Math.ceil(LOGIN_LOCKOUT_MS / 1000));
  assert.equal(locked.state.failedAttempts, LOGIN_MAX_FAILURES);
});

test("expires old attempts and lets a valid PIN clear the lockout", () => {
  const now = 2_000_000;
  const lockedState = {
    version: 1,
    windowStartedAt: now,
    failedAttempts: LOGIN_MAX_FAILURES,
    lockedUntil: now + LOGIN_LOCKOUT_MS
  };
  const validLogin = nextLoginRateLimitState(lockedState, true, now + 1);
  assert.equal(validLogin.limited, false);
  assert.equal(validLogin.state.failedAttempts, 0);
  assert.equal(validLogin.state.lockedUntil, 0);

  const expired = nextLoginRateLimitState({
    version: 1,
    windowStartedAt: now,
    failedAttempts: 4,
    lockedUntil: 0
  }, false, now + LOGIN_WINDOW_MS);
  assert.equal(expired.state.failedAttempts, 1);
  assert.equal(expired.limited, false);
});
