// Turn a pickup address into { lat, lng } with OpenStreetMap's free Nominatim service,
// for donations posted without a map pin. Returns null if not found or on any error.
const lookup = async (query) => {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    // Nominatim asks every app to identify itself.
    headers: { "User-Agent": "FoodBridge/1.0 (food rescue app)", Accept: "application/json" },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;
  const [hit] = await res.json();
  return hit || null;
};

// If the full address isn't found, retry without the first part, down to the town.
// `approx` is true when only an area (not the street) was found.
const geocodeAddress = async (address) => {
  if (!address || !String(address).trim()) return null;
  const parts = String(address).split(",").map((p) => p.trim()).filter(Boolean);
  try {
    for (let i = 0; i < parts.length && i < 3; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, 1100)); // Nominatim allows ~1 request/second
      const hit = await lookup(parts.slice(i).join(", "));
      if (!hit) continue;
      const lat = Number(hit.lat);
      const lng = Number(hit.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return { lat, lng, approx: i > 0 || Number(hit.place_rank) < 25 };
    }
    return null;
  } catch {
    return null;
  }
};

module.exports = geocodeAddress;
