import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { t } from "../../i18n/core";

// Free OpenStreetMap tiles; no API key needed. Attribution is required by OSM.
export const addTiles = (map) =>
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

export const INDIA_CENTER = [20.59, 78.96];

export const urgencyColor = { Urgent: "#ef4444", Moderate: "#f59e0b", Low: "#10b981" };

export default L;

// Arrow buttons to move the map up, down, left and right, plus a button to
// bring every point back into view. Dragging with the mouse or a finger and the
// keyboard arrow keys (after clicking the map) also move it.
const PanControl = L.Control.extend({
  options: { position: "topleft", onCenter: null },
  onAdd(map) {
    const wrap = L.DomUtil.create("div", "leaflet-bar fb-pan");
    const cells = [
      [null],
      ["up", "▲", "Move up", [0, -1]],
      [null],
      ["left", "◀", "Move left", [-1, 0]],
      ["center", "⌖", "Show everything", null],
      ["right", "▶", "Move right", [1, 0]],
      [null],
      ["down", "▼", "Move down", [0, 1]],
      [null],
    ];
    cells.forEach(([name, label, title, dir]) => {
      if (!name) {
        L.DomUtil.create("span", "fb-pan-gap", wrap);
        return;
      }
      const a = L.DomUtil.create("a", `fb-pan-${name}`, wrap);
      a.href = "#";
      a.role = "button";
      a.title = t(title);
      a.setAttribute("aria-label", t(title));
      a.textContent = label;
      L.DomEvent.disableClickPropagation(a);
      L.DomEvent.on(a, "click", (e) => {
        L.DomEvent.preventDefault(e);
        if (dir) {
          const size = map.getSize();
          map.panBy([dir[0] * size.x * 0.4, dir[1] * size.y * 0.4]);
        } else if (this.options.onCenter) {
          this.options.onCenter();
        }
      });
    });
    return wrap;
  },
});

export const addPanControl = (map, onCenter) => new PanControl({ onCenter }).addTo(map);
