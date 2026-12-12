import { useEffect, useRef } from "react";
import L, { addPanControl, addTiles, INDIA_CENTER } from "./leafletSetup";

// Click the map (or drag the pin) to set the pickup point.
export default function LocationPicker({ value, onChange }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const map = L.map(containerRef.current).setView(INDIA_CENTER, 4);
    addTiles(map);
    addPanControl(map, () => {
      const p = markerRef.current?.getLatLng();
      if (p) map.setView(p, Math.max(map.getZoom(), 15));
      else map.setView(INDIA_CENTER, 4);
    });
    map.on("click", (e) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    // The picker opens inside a modal; recalc size once it's visible.
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!value) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }
    const latlng = [value.lat, value.lng];
    if (!markerRef.current) {
      const icon = L.divIcon({
        className: "",
        html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:#059669;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);transform:rotate(-45deg)"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      });
      markerRef.current = L.marker(latlng, { draggable: true, icon }).addTo(map);
      markerRef.current.on("dragend", (e) => {
        const p = e.target.getLatLng();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });
      map.setView(latlng, Math.max(map.getZoom(), 15));
    } else {
      markerRef.current.setLatLng(latlng);
      if (!map.getBounds().contains(latlng)) map.setView(latlng, Math.max(map.getZoom(), 15));
    }
  }, [value]);

  return <div ref={containerRef} className="isolate z-0 h-56 w-full overflow-hidden rounded-xl border border-slate-200" />;
}
