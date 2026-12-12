import { useEffect, useMemo, useState } from "react";
import { cachedLocation, geocodeCached, hasLocation } from "./geo";

const MAX_LOOKUPS = 30;

// Donations posted without a map pin (for example older ones) only have an address.
// When `enabled`, look those addresses up so they can still appear on the map and be
// sorted by distance. Results are cached in the browser.
export default function useDonationLocations(donations, enabled) {
  const [found, setFound] = useState({}); // address -> { lat, lng } | null

  const missing = useMemo(() => {
    const seen = new Set();
    return donations
      .filter((d) => !hasLocation(d) && d.pickupAddress?.trim())
      .map((d) => d.pickupAddress.trim())
      .filter((a) => (seen.has(a.toLowerCase()) ? false : seen.add(a.toLowerCase())));
  }, [donations]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      for (const address of missing.slice(0, MAX_LOOKUPS)) {
        if (!alive) return;
        if (found[address] !== undefined) continue;
        const loc = await geocodeCached(address);
        if (!alive) return;
        setFound((f) => ({ ...f, [address]: loc }));
      }
    })();
    return () => {
      alive = false;
    };
    // `found` is read only to skip work; re-running on every result would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing, enabled]);

  return useMemo(
    () =>
      donations.map((d) => {
        if (hasLocation(d) || !d.pickupAddress) return d;
        const address = d.pickupAddress.trim();
        const loc = found[address] ?? cachedLocation(address);
        return loc ? { ...d, location: loc, placedByAddress: true } : d;
      }),
    [donations, found]
  );
}
