export function upsertGoogleFormEntry(entries, record) {
  const updated = entries.map(entry => {
    if (entry.collection !== "google-forms" || entry.id === record.id) return entry;
    return {
      ...entry,
      data: {
        ...entry.data,
        targets: (entry.data?.targets || []).filter(target => !record.data.targets.includes(target))
      }
    };
  });
  const index = updated.findIndex(entry =>
    entry.collection === "google-forms" && entry.id === record.id);
  if (index >= 0) updated[index] = record;
  else updated.push(record);
  return updated;
}

export function upsertEventPopupEntry(entries, record) {
  const updated = entries.map(entry => {
    if (entry.collection !== "event-popups" || entry.id === record.id || !record.published) {
      return entry;
    }
    return { ...entry, published: false };
  });
  const index = updated.findIndex(entry =>
    entry.collection === "event-popups" && entry.id === record.id);
  if (index >= 0) updated[index] = record;
  else updated.push(record);
  return updated;
}
