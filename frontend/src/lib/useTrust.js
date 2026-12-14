import { useEffect, useState } from "react";
import api from "../api";

// Ratings and badges per user id, cached for a few minutes and fetched in batches.
const cache = new Map(); // id -> { at, data }
const TTL = 5 * 60 * 1000;

export const forgetTrust = (id) => cache.delete(String(id));

export default function useTrust(ids) {
  const key = [...new Set((ids || []).filter(Boolean).map(String))].sort().join(",");
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    const missing = key.split(",").filter((id) => !cache.has(id) || Date.now() - cache.get(id).at > TTL);
    if (!missing.length) return undefined;
    let alive = true;
    const chunks = [];
    for (let i = 0; i < missing.length; i += 100) chunks.push(missing.slice(i, i + 100));
    Promise.all(chunks.map((c) => api.get(`/users/trust?ids=${c.join(",")}`).then((r) => r.data).catch(() => ({}))))
      .then((parts) => {
        const now = Date.now();
        for (const id of missing) cache.set(id, { at: now, data: null });
        for (const part of parts) for (const [id, data] of Object.entries(part || {})) cache.set(id, { at: now, data });
        if (alive) setTick((n) => n + 1);
      });
    return () => {
      alive = false;
    };
  }, [key]);

  const out = {};
  if (key) for (const id of key.split(",")) out[id] = cache.get(id)?.data || null;
  return out;
}
