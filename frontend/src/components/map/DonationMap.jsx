import { useEffect, useRef } from "react";
import L, { addTiles, INDIA_CENTER, urgencyColor } from "./leafletSetup";
import { hasLocation, formatDistance, distanceKm } from "../../lib/geo";
import { isOpen } from "../../lib/status";

// Build popup content with DOM nodes so user text is never treated as HTML.
const popupContent = (d, userLocation, onOpen) => {
  const el = document.createElement("div");
  el.style.minWidth = "180px";
  const title = document.createElement("p");
  title.textContent = d.foodType;
  title.style.cssText = "margin:0;font-weight:600;font-size:14px;color:#0f172a";
  const qty = document.createElement("p");
  qty.textContent = [d.quantity, d.urgency].filter(Boolean).join(" · ");
  qty.style.cssText = "margin:2px 0 0;font-size:12px;color:#64748b";
  const addr = document.createElement("p");
  addr.textContent = (d.pickupAddress || "") + (d.approxLocation ? " (placed by address)" : "");
  addr.style.cssText = "margin:6px 0 0;font-size:12px;color:#334155";
  el.append(title, qty, addr);
  const km = distanceKm(userLocation, d.location);
  if (km != null) {
    const dist = document.createElement("p");
    dist.textContent = formatDistance(km);
    dist.style.cssText = "margin:4px 0 0;font-size:12px;font-weight:600;color:#047857";
    el.append(dist);
  }
  if (onOpen) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "View details";
    btn.style.cssText =
      "margin-top:8px;border:0;border-radius:6px;background:#059669;color:#fff;font-weight:600;font-size:12px;padding:6px 10px;cursor:pointer";
    btn.onclick = () => onOpen(d);
    el.append(btn);
  }
  return el;
};

export default function DonationMap({ donations, userLocation, onOpen, className = "h-[32rem]" }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(INDIA_CENTER, 5);
    addTiles(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points = [];

    donations.filter(hasLocation).forEach((d) => {
      const latlng = [d.location.lat, d.location.lng];
      points.push(latlng);
      L.circleMarker(latlng, {
        radius: 9,
        weight: 2,
        color: "#fff",
        fillColor: isOpen(d) ? urgencyColor[d.urgency] || "#64748b" : "#94a3b8",
        fillOpacity: 0.95,
      })
        .bindPopup(() => popupContent(d, userLocation, onOpen))
        .addTo(layer);
    });

    if (userLocation) {
      const me = [userLocation.lat, userLocation.lng];
      points.push(me);
      L.circleMarker(me, { radius: 7, weight: 3, color: "#fff", fillColor: "#2563eb", fillOpacity: 1 })
        .bindTooltip("You are here")
        .addTo(layer);
    }

    if (points.length === 1) map.setView(points[0], 13);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 14 });
  }, [donations, userLocation, onOpen]);

  return <div ref={containerRef} className={`isolate z-0 w-full overflow-hidden rounded-2xl border border-slate-200 ${className}`} />;
}
