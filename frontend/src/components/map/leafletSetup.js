import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Free OpenStreetMap tiles; no API key needed. Attribution is required by OSM.
export const addTiles = (map) =>
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

export const INDIA_CENTER = [20.59, 78.96];

export const urgencyColor = { Urgent: "#ef4444", Moderate: "#f59e0b", Low: "#10b981" };

export default L;
