import "maplibre-gl/dist/maplibre-gl.css";
import type * as MapLibre from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { palette } from "@/components/places-ui";
import { CITY, type Place } from "@/lib/places-store";

type Props = { places: Place[]; selectedId: string | null; onSelect: (id: string | null) => void };

/** Free vector map from OpenFreeMap (OpenStreetMap data), no API key needed. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

function pinElement(place: Place, selected: boolean) {
  const color = place.status === "been" ? palette.been : palette.want;
  const size = selected ? 34 : 26;
  // MapLibre positions the outer element with its own transform, so the rotation goes on an inner one.
  const holder = document.createElement("button");
  holder.type = "button";
  holder.title = place.name;
  holder.setAttribute("aria-label", place.name);
  holder.style.cssText = `background:none;border:0;padding:0;cursor:pointer;z-index:${selected ? 2 : 1};`;
  const pin = document.createElement("span");
  pin.style.cssText = `width:${size}px;height:${size}px;padding:0;border:3px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};box-shadow:0 3px 10px rgba(20,20,30,.3);cursor:pointer;display:flex;align-items:center;justify-content:center;`;
  const dot = document.createElement("span");
  dot.style.cssText = `width:${selected ? 10 : 8}px;height:${selected ? 10 : 8}px;border-radius:50%;background:#fff;`;
  pin.appendChild(dot);
  holder.appendChild(pin);
  return holder;
}

/** Browser map drawn with MapLibre. */
export function PlacesMap({ places, selectedId, onSelect }: Props) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<MapLibre.Map | null>(null);
  const markers = useRef<MapLibre.Marker[]>([]);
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
    instance.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
    instance.on("click", () => select.current(null));
    // A tile that fails to load leaves a gap; it is not worth an error screen.
    instance.on("error", () => undefined);
    map.current = instance;
    // The tab can mount while hidden; recompute the size once it is visible.
    const timer = setTimeout(() => instance.resize(), 250);
    return () => {
      clearTimeout(timer);
      instance.remove();
      map.current = null;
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
      return new lib.Marker({ element, anchor: "bottom", offset: [0, -4] }).setLngLat([place.longitude!, place.latitude!]).addTo(map.current!);
    });
    const selected = places.find((place) => place.id === selectedId);
    if (selected) map.current.easeTo({ center: [selected.longitude!, selected.latitude!], duration: 400 });
  }, [lib, places, selectedId]);

  return (
    <View style={{ flex: 1 }}>
      <div ref={holder} style={{ position: "absolute", inset: 0, background: palette.bg }} />
    </View>
  );
}
