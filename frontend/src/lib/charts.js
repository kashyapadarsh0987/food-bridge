// Count items per day for the last `days` days, by a date field.
export function dailySeries(items, days = 14, field = "createdAt", now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: d, value: 0 };
  });
  items.forEach((it) => {
    const t = it?.[field] ? new Date(it[field]) : null;
    if (!t || Number.isNaN(t.getTime()) || t < start) return;
    const idx = Math.floor((t - start) / 86400000);
    if (idx >= 0 && idx < days) buckets[idx].value += 1;
  });
  return buckets.map(({ date, value }) => {
    const label = date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
    return { label, value, title: `${label}: ${value} donation${value === 1 ? "" : "s"}` };
  });
}
