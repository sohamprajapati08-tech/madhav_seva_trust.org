export const LOGIN_RATE_LIMIT_KEY = "admin-login-attempts-v1";
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

const emptyState = now => ({
  version: 1,
  windowStartedAt: now,
  failedAttempts: 0,
  lockedUntil: 0
});

export function nextLoginRateLimitState(current, isValidPin, now = Date.now()) {
  let state = current ?? emptyState(now);
  if (!state || state.version !== 1 ||
      !Number.isSafeInteger(state.windowStartedAt) ||
      !Number.isSafeInteger(state.failedAttempts) ||
      !Number.isSafeInteger(state.lockedUntil)) {
    throw new Error("Stored admin login rate-limit state is invalid.");
  }

  if (isValidPin) {
    return { state: emptyState(now), limited: false, retryAfter: 0 };
  }

  if (state.lockedUntil > now) {
    return {
      state,
      limited: true,
      retryAfter: Math.ceil((state.lockedUntil - now) / 1000)
    };
  }

  if (now - state.windowStartedAt >= LOGIN_WINDOW_MS) {
    state = emptyState(now);
  }

  const failedAttempts = state.failedAttempts + 1;
  const lockedUntil = failedAttempts >= LOGIN_MAX_FAILURES ? now + LOGIN_LOCKOUT_MS : 0;
  const nextState = { ...state, failedAttempts, lockedUntil };
  return {
    state: nextState,
    limited: lockedUntil > now,
    retryAfter: lockedUntil > now ? Math.ceil(LOGIN_LOCKOUT_MS / 1000) : 0
  };
}
