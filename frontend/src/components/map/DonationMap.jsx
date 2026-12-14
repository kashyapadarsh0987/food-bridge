import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L, { addPanControl, addTiles, INDIA_CENTER, urgencyColor } from "./leafletSetup";
import {
  distanceKm,
  formatDistance,
  formatDuration,
  hasLocation,
  roadRoute,
  routeDirectionsUrl,
} from "../../lib/geo";
import { isOpen } from "../../lib/status";
import { t, useI18n } from "../../i18n/core";

const MAX_ROUTES = 10;
const SPREAD_ZOOM = 15; // from this zoom, dots on the same spot spread apart
const LABEL_ZOOM = 14; // from this zoom, each dot shows the food name

const colorOf = (d) => (isOpen(d) ? urgencyColor[d.urgency] || "#64748b" : "#94a3b8");
const rank = { Urgent: 0, Moderate: 1, Low: 2 };

// Donations within ~10 m of each other share a spot.
const spotKey = (d) => `${d.location.lat.toFixed(4)},${d.location.lng.toFixed(4)}`;

const el = (tag, css, text) => {
  const n = document.createElement(tag);
  if (css) n.style.cssText = css;
  if (text != null) n.textContent = text;
  return n;
};

const smallBtn = (label, primary) =>
  el(
    "button",
    `border:0;border-radius:6px;font-weight:600;font-size:12px;padding:5px 9px;cursor:pointer;${
      primary ? "background:#059669;color:#fff" : "background:#f1f5f9;color:#334155"
    }`,
    label
  );

// One donation's block inside a popup. Built with DOM nodes so user text is never HTML.
const donationBlock = (d, { userLocation, route, onOpen, onRoute }) => {
  const box = el("div", "padding:2px 0");
  box.append(el("p", "margin:0;font-weight:600;font-size:14px;color:#0f172a", d.foodType));
  box.append(el("p", "margin:2px 0 0;font-size:12px;color:#64748b", [d.quantity, d.urgency].filter(Boolean).join(" · ")));
  box.append(el("p", "margin:6px 0 0;font-size:12px;color:#334155", d.pickupAddress || ""));
  if (d.location?.approx || d.placedByAddress) {
    box.append(
      el(
        "p",
        "margin:4px 0 0;font-size:11px;color:#b45309",
        t(d.location?.approx ? "Approximate spot: only the area was found. Check the full address." : "Placed by address.")
      )
    );
  }
  if (route) {
    box.append(
      el("p", "margin:4px 0 0;font-size:12px;font-weight:600;color:#047857", t("{km} km by road · about {time}", { km: route.km.toFixed(1), time: formatDuration(route.minutes) }))
    );
  } else {
    const km = distanceKm(userLocation, d.location);
    if (km != null) box.append(el("p", "margin:4px 0 0;font-size:12px;font-weight:600;color:#047857", t("{distance} (straight line)", { distance: formatDistance(km) })));
  }
  const row = el("div", "display:flex;flex-wrap:wrap;gap:6px;margin-top:8px");
  if (onOpen) {
    const b = smallBtn(t("View details"), true);
    b.onclick = () => onOpen(d);
    row.append(b);
  }
  if (userLocation && onRoute) {
    const b = smallBtn(t("Show route"));
    b.onclick = () => onRoute(d);
    row.append(b);
  }
  const a = el("a", "font-size:12px;font-weight:600;color:#047857;align-self:center", t("Directions") + " ↗");
  a.href = routeDirectionsUrl(userLocation, d);
  a.target = "_blank";
  a.rel = "noreferrer";
  row.append(a);
  box.append(row);
  return box;
};

const groupPopup = (list, opts) => {
  const wrap = el("div", "min-width:200px;max-height:260px;overflow:auto");
  if (list.length > 1) wrap.append(el("p", "margin:0 0 6px;font-size:12px;font-weight:600;color:#475569", t("{n} donations at this spot", { n: list.length })));
  list.forEach((d, i) => {
    if (i > 0) wrap.append(el("hr", "border:0;border-top:1px solid #e2e8f0;margin:8px 0"));
    const r = opts.routesRef.current[d._id];
    wrap.append(donationBlock(d, { ...opts, route: r?.coords ? r : null }));
  });
  return wrap;
};

const fitAll = (map, points) => {
  if (points.length === 1) map.setView(points[0], 13);
  else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 14 });
  else map.setView(INDIA_CENTER, 5);
};

const countIcon = (n, color) =>
  L.divIcon({
    className: "",
    html: `<div style="width:30px;height:30px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font:700 13px/1 Inter,system-ui,sans-serif">${n}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });

export default function DonationMap({ donations, userLocation, onOpen, onLocate, locating, className = "h-[32rem]" }) {
  const { lang } = useI18n();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const [zoom, setZoom] = useState(5);
  const [routes, setRoutes] = useState({}); // donationId -> { coords, km, minutes } | { error }
  const [routing, setRouting] = useState(false);
  const [showAllRoutes, setShowAllRoutes] = useState(false);
  const [focusId, setFocusId] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const fittedRef = useRef("");
  const pointsRef = useRef([]);
  // Popups are built when opened, so they read the latest routes from here
  // instead of redrawing every marker each time a route arrives.
  const routesRef = useRef(routes);
  useEffect(() => {
    routesRef.current = routes;
  }, [routes]);

  const located = useMemo(() => donations.filter(hasLocation), [donations]);

  // Nearest first, so the routes worth drawing come first.
  const byDistance = useMemo(() => {
    if (!userLocation) return located;
    return [...located].sort((a, b) => distanceKm(userLocation, a.location) - distanceKm(userLocation, b.location));
  }, [located, userLocation]);

  useEffect(() => {
    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
      dragging: true,
      keyboard: true,
      inertia: true,
      maxZoom: 19,
    }).setView(INDIA_CENTER, 5);
    addTiles(map);
    // Arrow pad to move around; the middle button shows every donation again.
    addPanControl(map, () => fitAll(map, pointsRef.current));
    routeLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    map.on("zoomend", () => setZoom(map.getZoom()));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const fetchRoute = useCallback(
    async (d) => {
      try {
        const r = await roadRoute(userLocation, d.location);
        setRoutes((m) => ({ ...m, [d._id]: r }));
        return r;
      } catch (err) {
        setRoutes((m) => ({ ...m, [d._id]: { error: err.message } }));
        return null;
      }
    },
    [userLocation]
  );

  // Route to one donation, from its popup.
  const showOneRoute = useCallback(
    async (d) => {
      mapRef.current?.closePopup();
      setFocusId(d._id);
      setRouting(true);
      const r = routes[d._id]?.coords ? routes[d._id] : await fetchRoute(d);
      setRouting(false);
      if (r?.coords && mapRef.current) mapRef.current.fitBounds(r.coords, { padding: [40, 40] });
    },
    [routes, fetchRoute]
  );

  // Routes to the nearest donations, one request at a time to be kind to the free service.
  useEffect(() => {
    if (!showAllRoutes || !userLocation) return;
    let alive = true;
    (async () => {
      setRouting(true);
      for (const d of byDistance.slice(0, MAX_ROUTES)) {
        if (!alive) return;
        if (routes[d._id]) continue;
        await fetchRoute(d);
      }
      if (alive) setRouting(false);
    })();
    return () => {
      alive = false;
    };
    // `routes` is read only to skip finished ones; re-running on each result would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAllRoutes, userLocation, byDistance, fetchRoute]);

  // New location means old routes are wrong.
  useEffect(() => {
    setRoutes({});
    setFocusId(null);
  }, [userLocation]);

  // Draw markers.
  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const groups = new Map();
    located.forEach((d) => {
      const k = spotKey(d);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(d);
    });

    const popupOpts = { userLocation, onOpen, onRoute: showOneRoute, routesRef };
    const spread = zoom >= SPREAD_ZOOM;

    groups.forEach((list) => {
      list.sort((a, b) => (rank[a.urgency] ?? 3) - (rank[b.urgency] ?? 3));
      const { lat, lng } = list[0].location;

      if (list.length > 1 && !spread) {
        L.marker([lat, lng], { icon: countIcon(list.length, colorOf(list[0])), title: t("{n} donations", { n: list.length }) })
          .bindPopup(() => groupPopup(list, popupOpts), { maxWidth: 280 })
          .bindTooltip(t("{n} donations here. Tap to see them, or zoom in.", { n: list.length }), { direction: "top", offset: [0, -14] })
          .addTo(layer);
        return;
      }

      list.forEach((d, i) => {
        // Spread same-spot donations in a small circle (about 25 m) so each one can be tapped.
        let pos = [lat, lng];
        if (list.length > 1) {
          const angle = (2 * Math.PI * i) / list.length;
          const r = 0.00025;
          pos = [lat + r * Math.sin(angle), lng + (r * Math.cos(angle)) / Math.cos((lat * Math.PI) / 180)];
        }
        const m = L.circleMarker(pos, {
          radius: 9,
          weight: 2,
          color: "#fff",
          dashArray: d.location.approx ? "3 3" : null,
          fillColor: colorOf(d),
          fillOpacity: 0.95,
        }).bindPopup(() => groupPopup([d], popupOpts), { maxWidth: 280 });
        if (zoom >= LABEL_ZOOM) {
          m.bindTooltip(d.foodType, { permanent: true, direction: "right", offset: [10, 0], className: "fb-map-label" });
        }
        m.addTo(layer);
      });
    });

    if (userLocation) {
      L.circleMarker([userLocation.lat, userLocation.lng], { radius: 7, weight: 3, color: "#fff", fillColor: "#2563eb", fillOpacity: 1 })
        .bindTooltip(t("You are here"))
        .addTo(layer);
    }
  }, [located, userLocation, onOpen, showOneRoute, zoom, lang]);

  // Fit the view when the set of points changes (not on every zoom).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const points = located.map((d) => [d.location.lat, d.location.lng]);
    if (userLocation) points.push([userLocation.lat, userLocation.lng]);
    pointsRef.current = points;
    const key = points.map((p) => p.join(",")).join("|");
    if (key === fittedRef.current) return;
    fittedRef.current = key;
    fitAll(map, points);
  }, [located, userLocation]);

  // Full-screen mode: Leaflet needs to re-measure after the box changes size.
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 60);
    if (!expanded) return () => clearTimeout(t);
    const onKey = (e) => e.key === "Escape" && setExpanded(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [expanded]);

  // Draw routes.
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const ids = new Set(showAllRoutes ? byDistance.slice(0, MAX_ROUTES).map((d) => d._id) : []);
    if (focusId) ids.add(focusId);
    located
      .filter((d) => ids.has(d._id) && routes[d._id]?.coords)
      .forEach((d) => {
        const r = routes[d._id];
        L.polyline(r.coords, {
          color: colorOf(d),
          weight: d._id === focusId ? 6 : 4,
          opacity: d._id === focusId || !focusId ? 0.85 : 0.45,
        })
          .bindTooltip(t("{food}: {km} km by road, about {time}", { food: d.foodType, km: r.km.toFixed(1), time: formatDuration(r.minutes) }), { sticky: true })
          .addTo(layer);
      });
  }, [routes, showAllRoutes, focusId, byDistance, located, lang]);

  const routeList = byDistance
    .filter((d) => (showAllRoutes || d._id === focusId) && routes[d._id])
    .map((d) => ({ d, r: routes[d._id] }))
    .sort((a, b) => (a.r.km ?? Infinity) - (b.r.km ?? Infinity));
  const failed = routeList.some(({ r }) => r.error);

  return (
    <div className={expanded ? "fixed inset-0 z-[60] flex flex-col bg-white p-3 sm:p-4" : ""}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {userLocation ? (
          <button
            onClick={() => {
              setShowAllRoutes((v) => !v);
              setFocusId(null);
            }}
            className={`btn btn-sm ${showAllRoutes ? "btn-primary" : "btn-secondary"}`}
          >
            {t(showAllRoutes ? "Hide road routes" : "Show road routes to donations")}
          </button>
        ) : (
          <button onClick={onLocate} disabled={locating} className="btn btn-secondary btn-sm">
            {t(locating ? "Finding you…" : "Show my location and routes")}
          </button>
        )}
        {routing && <span className="text-xs text-slate-500">{t("Finding road routes…")}</span>}
        <span className="hidden text-xs text-slate-500 lg:inline">
          {t("Drag the map or use the arrows to move around. Scroll or pinch to zoom.")}
        </span>
        <button onClick={() => setExpanded((v) => !v)} className="btn btn-secondary btn-sm ml-auto">
          {t(expanded ? "Exit full screen" : "Full screen")}
        </button>
      </div>

      {/* Leaflet adds its own classes to the inner box, so only the outer box changes size. */}
      <div className={`w-full ${expanded ? "min-h-0 flex-1" : className}`}>
        <div
          ref={containerRef}
          tabIndex={0}
          aria-label={t("Map of donations. Drag, or use the arrow keys, to move around.")}
          className="isolate z-0 h-full w-full overflow-hidden rounded-2xl border border-slate-200"
        />
      </div>

      {routeList.length > 0 && !expanded && (
        <div className="card mt-4 overflow-hidden">
          <p className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">{t("Nearest by road")}</p>
          <ul className="divide-y divide-slate-100">
            {routeList.map(({ d, r }) => (
              <li key={d._id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(d) }} />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium text-slate-900">{d.foodType}</span>
                  <span className="text-slate-500"> · {d.pickupAddress}</span>
                </span>
                <span className="text-slate-600">
                  {r.error ? t("No road route") : `${t("{n} km", { n: r.km.toFixed(1) })} · ${formatDuration(r.minutes)}`}
                </span>
                <button onClick={() => showOneRoute(d)} className="btn btn-ghost btn-sm">
                  {t("Show")}
                </button>
                <a href={routeDirectionsUrl(userLocation, d)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                  {t("Directions")}
                </a>
              </li>
            ))}
          </ul>
          {failed && (
            <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
              {t("The free route service couldn't answer for some donations. The Directions button still opens Google Maps.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
