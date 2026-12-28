export const DEFAULTS_MIGRATION = "seed-missing-cms-defaults-v1";
export const HERO_STATS_MIGRATION = "restore-zeroed-homepage-stats-v1";

export function mergeMissingDefaultData(state, defaults) {
  const migrations = Array.isArray(state.migrations) ? state.migrations : [];
  if (migrations.includes(DEFAULTS_MIGRATION)) return false;

  const popupSetting = state.content.find(row =>
    row && row.page === "home" && row.content_key === "popup.enabled");
  const popupWasDeleted = popupSetting &&
    String(popupSetting.value).toLowerCase() === "false" &&
    !state.content.some(row =>
      row && row.page === "home" && typeof row.content_key === "string" &&
      row.content_key.startsWith("popup.") && row.content_key !== "popup.enabled");

  defaults.content.forEach(record => {
    if (popupWasDeleted && record.page === "home" && record.content_key.startsWith("popup.") &&
        record.content_key !== "popup.enabled") return;
    if (!state.content.some(row =>
      row && row.page === record.page && row.content_key === record.content_key)) {
      state.content.push({ ...record });
    }
  });

  defaults.entries.forEach(record => {
    if (!state.entries.some(row =>
      row && (row.id === record.id ||
        (row.collection === record.collection && row.title === record.title)))) {
      state.entries.push(JSON.parse(JSON.stringify(record)));
    }
  });

  defaults.collections.forEach(record => {
    const current = state.collections.find(row => row && row.collection === record.collection);
    if (current) current.mode = record.mode;
    else state.collections.push({ ...record });
  });

  state.migrations = [...migrations, DEFAULTS_MIGRATION];
  return true;
}

export function restoreZeroedHeroStats(state, defaults) {
  const migrations = Array.isArray(state.migrations) ? state.migrations : [];
  if (migrations.includes(HERO_STATS_MIGRATION)) return false;

  defaults.entries
    .filter(record => record.collection === "hero-stats")
    .forEach(record => {
      const current = state.entries.find(row =>
        row && row.id === record.id && row.collection === "hero-stats");
      if (!current || current.title !== "0" ||
          Number(current.data?.count) !== 0 ||
          current.description !== record.description) return;

      current.title = record.title;
      current.data = { ...(current.data || {}), ...record.data };
    });

  state.migrations = [...migrations, HERO_STATS_MIGRATION];
  return true;
}
