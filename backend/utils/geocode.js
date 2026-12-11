// Turn a pickup address into { lat, lng } with OpenStreetMap's free Nominatim service,
// for donations posted without a map pin. Returns null if not found or on any error.
const geocodeAddress = async (address) => {
  if (!address || !String(address).trim()) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(address)}`;
    const res = await fetch(url, {
      // Nominatim asks every app to identify itself.
      headers: { "User-Agent": "FoodBridge/1.0 (food rescue app)", Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const [hit] = await res.json();
    if (!hit) return null;
    const lat = Number(hit.lat);
    const lng = Number(hit.lon);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
};

module.exports = geocodeAddress;
