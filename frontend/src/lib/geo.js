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

import { t } from "../i18n/core";

export const formatDistance = (km) => {
  if (km == null) return "";
  if (km < 1) return t("{n} m away", { n: Math.round(km * 1000) });
  return t("{n} km away", { n: km < 10 ? km.toFixed(1) : Math.round(km) });
};

export const hasLocation = (d) => d?.location && d.location.lat != null && d.location.lng != null;

// Browser location as a promise.
export const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser can't share location"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? "Location is blocked for this site. Allow location in your browser's site settings (the icon next to the address bar), then try again"
              : err.code === 3
              ? "Finding your location took too long. Try again, or drop the pin on the map"
              : "Couldn't get your location. Try again, or drop the pin on the map"
          )
        ),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });

// Free address lookups with OpenStreetMap's Nominatim. Its rules allow about one
// request per second, so every lookup goes through this queue.
const NOMINATIM = "https://nominatim.openstreetmap.org";
let queue = Promise.resolve();
const throttled = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1100)));
  return run;
};

const nominatim = (path) =>
  throttled(async () => {
    const res = await fetch(`${NOMINATIM}${path}`, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("Address lookup failed");
    return res.json();
  });

// Nominatim's place_rank: 26+ is a street or building; lower is an area like a town.
const STREET_RANK = 25;

// Address text -> { lat, lng, approx }, or null if nothing matches. If the full address
// isn't found, retry without the first part (e.g. the shop name), down to the town.
// `approx` is true when only an area (not the street) was found.
const geocode = async (query) => {
  const parts = String(query).split(",").map((p) => p.trim()).filter(Boolean);
  for (let i = 0; i < parts.length && i < 3; i++) {
    const q = parts.slice(i).join(", ");
    const hits = await nominatim(`/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`);
    const hit = hits?.[0];
    if (hit) {
      return {
        lat: Number(hit.lat),
        lng: Number(hit.lon),
        approx: i > 0 || Number(hit.place_rank) < STREET_RANK,
      };
    }
  }
  return null;
};

export const searchAddress = async (query) => {
  const hit = await geocode(query);
  if (!hit) throw new Error("Couldn't find that address. Try adding the city, or drop the pin on the map.");
  return { lat: hit.lat, lng: hit.lng };
};

// { lat, lng } -> a readable address, e.g. "12, MG Road, Koregaon Park, Pune, 411001".
export const reverseGeocode = async ({ lat, lng }) => {
  const data = await nominatim(`/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${lat}&lon=${lng}`);
  const a = data?.address;
  if (!a) return data?.display_name || "";
  const parts = [
    [a.house_number, a.building].filter(Boolean).join(" "),
    a.road,
    a.neighbourhood || a.suburb || a.quarter,
    a.city || a.town || a.village || a.county,
    a.state,
    a.postcode,
  ].filter(Boolean);
  return parts.length >= 2 ? [...new Set(parts)].join(", ") : data.display_name || "";
};

// Cached lookup for donations saved without a map pin (older posts).
const CACHE_KEY = "fb_geocode_v2";
const readCache = () => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
};
export const cachedLocation = (address) => {
  const hit = readCache()[address?.trim().toLowerCase()];
  return hit === undefined ? undefined : hit; // null means "looked up, not found"
};
export const geocodeCached = async (address) => {
  const key = address.trim().toLowerCase();
  const known = cachedLocation(key);
  if (known !== undefined) return known;
  let result = null;
  try {
    result = await geocode(address);
  } catch {
    return null; // network problem: don't cache, try again next time
  }
  const cache = readCache();
  cache[key] = result;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // storage full: fine, just don't cache
  }
  return result;
};

// Road route from one point to another with the free OSRM demo server (no key needed).
// Returns { coords: [[lat, lng], ...], km, minutes }.
const routeCache = new Map();
export const roadRoute = async (from, to) => {
  const key = [from.lat, from.lng, to.lat, to.lng].map((n) => n.toFixed(5)).join(",");
  if (routeCache.has(key)) return routeCache.get(key);
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Route service is busy");
  const data = await res.json();
  const r = data?.routes?.[0];
  if (data?.code !== "Ok" || !r) throw new Error("No road route found");
  const result = {
    coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    km: r.distance / 1000,
    minutes: Math.round(r.duration / 60),
  };
  routeCache.set(key, result);
  return result;
};

export const formatDuration = (minutes) => {
  if (minutes < 60) return t("{n} min", { n: Math.max(1, minutes) });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? t("{h} h {m} min", { h, m }) : t("{h} h", { h });
};

// Google Maps turn-by-turn directions, from `from` if known.
export const routeDirectionsUrl = (from, d) => {
  const dest = hasLocation(d) && !d.location.approx ? `${d.location.lat},${d.location.lng}` : d?.pickupAddress || "";
  const origin = from ? `&origin=${from.lat},${from.lng}` : "";
  return `https://www.google.com/maps/dir/?api=1${origin}&destination=${encodeURIComponent(dest)}`;
};

export const directionsUrl = (d) => {
  const q = hasLocation(d) ? `${d.location.lat},${d.location.lng}` : d?.pickupAddress || "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};
