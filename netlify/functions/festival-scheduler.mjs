/**
 * Pure festival scheduling & RBAC helper utilities.
 * Timezone: Asia/Kolkata (IST, UTC+05:30).
 */

export function getTodayInKolkata(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now); // YYYY-MM-DD
}

export function resolveActiveFestival(festivals = [], now = new Date()) {
  const todayIst = getTodayInKolkata(now);
  const eligible = festivals
    .filter((f) => {
      if (!f || !f.is_enabled || f.status !== "published") return false;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.starts_on || ""))) return false;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.ends_on || ""))) return false;
      return todayIst >= f.starts_on && todayIst <= f.ends_on;
    })
    .sort((a, b) => {
      const pDiff = Number(b.priority || 0) - Number(a.priority || 0);
      if (pDiff !== 0) return pDiff;
      return String(b.starts_on).localeCompare(String(a.starts_on));
    });

  if (!eligible.length) return null;
  const active = eligible[0];
  return {
    ...active,
    audio_enabled_default: false, // Mandatory: sound is ALWAYS off by default
  };
}

export function hasRolePermission(userRole, requiredRoles = []) {
  if (!userRole || !Array.isArray(requiredRoles)) return false;
  return requiredRoles.includes(userRole);
}

export function isValidFestivalRange(startsOn, endsOn) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(startsOn || ""))) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(endsOn || ""))) return false;
  return endsOn >= startsOn;
}
