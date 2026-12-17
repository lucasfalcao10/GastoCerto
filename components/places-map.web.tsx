import "maplibre-gl/dist/maplibre-gl.css";
import Ionicons from "@expo/vector-icons/Ionicons";
import type * as MapLibre from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { categoryColor, palette } from "@/components/places-ui";
import { CATEGORY_ICONS, CITY, type Place } from "@/lib/places-store";
import type { Point, Route } from "@/lib/routing";

type Props = { places: Place[]; selectedId: string | null; onSelect: (id: string | null) => void; route?: Route | null; user?: Point | null };

const EMPTY_LINE = { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: [] as [number, number][] } };

/** The blue dot for where the person is. */
function userElement() {
  const dot = document.createElement("span");
  dot.setAttribute("aria-label", "Você está aqui");
  dot.style.cssText = "display:block;width:18px;height:18px;border-radius:50%;background:#2F7BF6;border:3px solid #fff;box-shadow:0 0 0 6px rgba(47,123,246,.22),0 2px 6px rgba(0,0,0,.3);";
  return dot;
}

/** Free vector map from OpenFreeMap (OpenStreetMap data), no API key needed. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

/** The Ionicons glyph for a category, drawn with the icon font the app already loads. */
function glyph(category: string) {
  const name = (CATEGORY_ICONS[category] || "location-outline").replace(/-outline$/, "");
  const map = (Ionicons as unknown as { glyphMap: Record<string, number> }).glyphMap;
  const code = map[name] ?? map[`${name}-outline`] ?? map.location;
  return String.fromCodePoint(code);
}

function escapeText(text: string) {
  const span = document.createElement("span");
  span.textContent = text;
  return span.innerHTML;
}

/** A round badge with the category icon and the place's name beside it. */
function pinElement(place: Place, selected: boolean) {
  const color = categoryColor(place.category);
  const been = place.status === "been";
  const size = selected ? 40 : 32;
  // MapLibre positions the outer element with its own transform, so styling goes on inner ones.
  const holder = document.createElement("button");
  holder.type = "button";
  holder.setAttribute("aria-label", place.name);
  holder.style.cssText = `background:none;border:0;padding:0;cursor:pointer;z-index:${selected ? 3 : 1};`;
  const row = document.createElement("span");
  row.style.cssText = "display:flex;align-items:center;gap:0;font-family:Inter,system-ui,-apple-system,sans-serif;";
  const badge = document.createElement("span");
  badge.style.cssText = `position:relative;flex:none;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 3px 10px rgba(20,20,30,.28);display:flex;align-items:center;justify-content:center;color:#fff;font-family:ionicons;font-size:${Math.round(size * 0.48)}px;line-height:1;`;
  badge.textContent = glyph(place.category);
  // A small corner mark tells "quero ir" from "já fomos".
  const mark = document.createElement("span");
  mark.style.cssText = `position:absolute;right:-5px;bottom:-4px;width:16px;height:16px;border-radius:50%;border:2px solid #fff;background:${been ? palette.been : palette.want};color:#fff;font-family:ionicons;font-size:9px;display:flex;align-items:center;justify-content:center;`;
  mark.textContent = String.fromCodePoint((Ionicons as unknown as { glyphMap: Record<string, number> }).glyphMap[been ? "checkmark" : "bookmark"]);
  badge.appendChild(mark);
  const label = document.createElement("span");
  const rating = been && place.rating ? ` <span style="color:${palette.star}">★</span> ${place.rating.toFixed(1).replace(".", ",")}` : "";
  label.innerHTML = `${escapeText(place.name.length > 26 ? `${place.name.slice(0, 25)}…` : place.name)}${rating}`;
  label.style.cssText = `margin-left:-6px;padding:5px 10px 5px 12px;border-radius:0 999px 999px 0;background:${selected ? palette.night : "#fff"};color:${selected ? "#fff" : palette.text};font-size:12.5px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(20,20,30,.18);`;
  row.appendChild(badge);
  row.appendChild(label);
  holder.appendChild(row);
  return holder;
}

/** Browser map drawn with MapLibre. */
export function PlacesMap({ places, selectedId, onSelect, route = null, user = null }: Props) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<MapLibre.Map | null>(null);
  const markers = useRef<MapLibre.Marker[]>([]);
  const fittedFor = useRef<string>("");
  const fitAll = useRef<() => void>(() => undefined);
  const userMoved = useRef(false);
  const routing = useRef(false);
  const userMarker = useRef<MapLibre.Marker | null>(null);
  const [styleReady, setStyleReady] = useState(false);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  // MapLibre needs `window`, so it loads only in the browser, never during static rendering.
  const [lib, setLib] = useState<typeof MapLibre | null>(null);
  useEffect(() => {
    let active = true;
    import("maplibre-gl").then((module) => {
      if (active) setLib((module as unknown as { default?: typeof MapLibre }).default ?? module);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!lib || !holder.current || map.current) return;
    const instance = new lib.Map({ container: holder.current, style: STYLE_URL, center: [CITY.longitude, CITY.latitude], zoom: 12.5, attributionControl: { compact: true } });
    // On a phone, pinching zooms and the buttons would sit under the cards.
    if (holder.current.clientWidth >= 600) instance.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
    instance.on("click", () => select.current(null));
    const moved = (event: { originalEvent?: unknown }) => {
      if (event.originalEvent) userMoved.current = true;
    };
    instance.on("dragstart", moved);
    instance.on("zoomstart", moved);
    // A tile that fails to load leaves a gap; it is not worth an error screen.
    instance.on("error", () => undefined);
    instance.on("load", () => setStyleReady(true));
    map.current = instance;
    // The tab can mount while hidden; recompute the size when its box changes.
    // Until they move the map, keep every place in view as the box settles.
    const observer = new ResizeObserver(() => {
      instance.resize();
      if (!userMoved.current && !routing.current) fitAll.current();
    });
    observer.observe(holder.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      setStyleReady(false);
    };
  }, [lib]);

  useEffect(() => {
    if (!lib || !map.current) return;
    markers.current.forEach((marker) => marker.remove());
    markers.current = places.map((place) => {
      const element = pinElement(place, place.id === selectedId);
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        select.current(place.id);
      });
      return new lib.Marker({ element, anchor: "left", offset: [-18, 0] }).setLngLat([place.longitude!, place.latitude!]).addTo(map.current!);
    });
    if (routing.current) return;
    const selected = places.find((place) => place.id === selectedId);
    if (selected) {
      map.current.easeTo({ center: [selected.longitude!, selected.latitude!], zoom: Math.max(map.current.getZoom(), 14.5), duration: 500 });
      return;
    }
    // Frame every place when the set of places changes, so none starts off screen.
    const instance = map.current;
    fitAll.current = () => {
      const box = instance.getContainer();
      if (!places.length || box.clientWidth < 300 || box.clientHeight < 300) return;
      const bounds = new lib.LngLatBounds();
      places.forEach((place) => bounds.extend([place.longitude!, place.latitude!]));
      instance.fitBounds(bounds, { padding: { top: 90, bottom: 150, left: 40, right: Math.min(170, box.clientWidth / 3) }, maxZoom: 15, duration: 0 });
    };
    const key = places.map((place) => place.id).join(",");
    if (fittedFor.current === key) return;
    fittedFor.current = key;
    fitAll.current();
  }, [lib, places, selectedId]);

  // The route line: a white casing under the brand colour.
  useEffect(() => {
    const instance = map.current;
    routing.current = !!route;
    if (!lib || !instance || !styleReady) return;
    const data = route ? { ...EMPTY_LINE, geometry: { type: "LineString" as const, coordinates: route.coordinates } } : EMPTY_LINE;
    const source = instance.getSource("route") as MapLibre.GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      instance.addSource("route", { type: "geojson", data });
      instance.addLayer({ id: "route-casing", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#FFFFFF", "line-width": 10 } });
      instance.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": palette.brand, "line-width": 5.5, ...(route?.mode === "foot" ? { "line-dasharray": [0.2, 1.6] } : {}) },
      });
    }
    if (instance.getLayer("route-line")) instance.setPaintProperty("route-line", "line-dasharray", route?.mode === "foot" ? [0.2, 1.6] : null);
    if (!route?.coordinates.length) return;
    const bounds = new lib.LngLatBounds();
    route.coordinates.forEach((point) => bounds.extend(point));
    const box = instance.getContainer();
    instance.fitBounds(bounds, { padding: { top: 80, bottom: Math.min(300, box.clientHeight * 0.45), left: 30, right: Math.min(200, box.clientWidth * 0.45) }, maxZoom: 16.5, duration: 600 });
  }, [lib, route, styleReady]);

  useEffect(() => {
    const instance = map.current;
    if (!lib || !instance) return;
    if (!user) {
      userMarker.current?.remove();
      userMarker.current = null;
      return;
    }
    if (!userMarker.current) userMarker.current = new lib.Marker({ element: userElement() }).setLngLat([user.longitude, user.latitude]).addTo(instance);
    else userMarker.current.setLngLat([user.longitude, user.latitude]);
  }, [lib, user]);

  return (
    <View style={{ flex: 1 }}>
      <div ref={holder} style={{ position: "absolute", inset: 0, background: palette.bg }} />
    </View>
  );
}
