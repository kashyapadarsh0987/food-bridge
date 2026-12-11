// Distance between two { lat, lng } points in kilometres (haversine formula).
export const distanceKm = (a, b) => {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const formatDistance = (km) => {
  if (km == null) return "";
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
};

export const hasLocation = (d) => d?.location && d.location.lat != null && d.location.lng != null;

// Browser location as a promise.
export const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser can't share location"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(new Error(err.code === 1 ? "Location permission was denied" : "Couldn't get your location")),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });

// Free address search with OpenStreetMap's Nominatim (light use only, one search per click).
export const searchAddress = async (query) => {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Address search failed");
  const [hit] = await res.json();
  if (!hit) throw new Error("Couldn't find that address. Try adding the city, or drop the pin on the map.");
  return { lat: Number(hit.lat), lng: Number(hit.lon) };
};

export const directionsUrl = (d) => {
  const q = hasLocation(d) ? `${d.location.lat},${d.location.lng}` : d?.pickupAddress || "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};
