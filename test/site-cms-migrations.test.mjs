import assert from "node:assert/strict";
import test from "node:test";
import defaultState from "../data/site-cms-defaults.mjs";
import {
  DEFAULTS_MIGRATION,
  HERO_STATS_MIGRATION,
  mergeMissingDefaultData,
  restoreZeroedHeroStats
} from "../netlify/functions/site-cms-migrations.mjs";

const emptyState = () => ({
  version: 1,
  content: [],
  entries: [],
  collections: [],
  submissions: []
});

test("imports missing defaults without replacing existing edits", () => {
  const state = emptyState();
  const editedTitle = {
    ...defaultState.entries.find(row => row.collection === "gallery"),
    title: "મારો બદલેલો ફોટો"
  };
  const editedBrand = {
    ...defaultState.content.find(row => row.page === "global" && row.content_key === "brand"),
    value: "બદલાયેલું નામ"
  };
  state.entries.push(editedTitle);
  state.content.push(editedBrand);
  state.collections.push({ collection: "gallery", mode: "append" });

  assert.equal(mergeMissingDefaultData(state, defaultState), true);
  assert.equal(state.content.find(row => row.content_key === "brand").value, "બદલાયેલું નામ");
  assert.equal(state.entries.find(row => row.id === editedTitle.id).title, "મારો બદલેલો ફોટો");
  assert.equal(state.entries.filter(row => row.collection === "gallery").length,
    defaultState.entries.filter(row => row.collection === "gallery").length);
  assert.equal(state.entries.filter(row => row.collection === "programs").length,
    defaultState.entries.filter(row => row.collection === "programs").length);
  assert.equal(state.entries.filter(row => row.collection === "home-timeline").length, 4);
  assert.equal(state.entries.filter(row => row.collection === "about-timeline").length, 5);
  assert.equal(state.collections.find(row => row.collection === "gallery").mode, "replace");
  assert.ok(state.migrations.includes(DEFAULTS_MIGRATION));
});

test("keeps a removed popup removed and does not reseed after later deletions", () => {
  const state = emptyState();
  const popupSetting = defaultState.content.find(row =>
    row.page === "home" && row.content_key === "popup.enabled");
  state.content.push({ ...popupSetting, value: "false" });

  assert.equal(mergeMissingDefaultData(state, defaultState), true);
  assert.equal(state.content.some(row => row.content_key === "popup.title"), false);

  const galleryItem = state.entries.find(row => row.collection === "gallery");
  state.entries = state.entries.filter(row => row.id !== galleryItem.id);
  assert.equal(mergeMissingDefaultData(state, defaultState), false);
  assert.equal(state.entries.some(row => row.id === galleryItem.id), false);
});

test("restores only untouched zero-valued homepage stats once", () => {
  const defaults = defaultState.entries.filter(row => row.collection === "hero-stats");
  const state = {
    ...emptyState(),
    entries: defaults.map(row => ({
      ...row,
      title: "0",
      data: { ...row.data, count: 0 }
    })),
    migrations: [DEFAULTS_MIGRATION]
  };
  const edited = state.entries[0];
  edited.title = "12";
  edited.data.count = 12;

  assert.equal(restoreZeroedHeroStats(state, defaultState), true);
  assert.equal(state.entries[0].title, "12");
  assert.equal(state.entries[0].data.count, 12);
  assert.equal(state.entries[1].title, "4");
  assert.equal(state.entries[2].title, "100");
  assert.equal(state.entries[2].data.count, 100);
  assert.equal(state.entries[3].data.countdown_date, "2027-01-22");
  assert.ok(state.migrations.includes(HERO_STATS_MIGRATION));

  state.entries[1].title = "99";
  assert.equal(restoreZeroedHeroStats(state, defaultState), false);
  assert.equal(state.entries[1].title, "99");
});
