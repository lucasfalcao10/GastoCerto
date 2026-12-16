import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { palette } from "@/components/places-ui";
import { CITY, type Place } from "@/lib/places-store";

type Props = { places: Place[]; selectedId: string | null; onSelect: (id: string | null) => void };

/** Browser map drawn with Leaflet and OpenStreetMap tiles. */
export function PlacesMap({ places, selectedId, onSelect }: Props) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  // Leaflet reads `window` on import, so it loads only in the browser, never during static rendering.
  const [L, setL] = useState<typeof Leaflet | null>(null);
  useEffect(() => {
    let active = true;
    import("leaflet").then((module) => {
      if (active) setL((module as unknown as { default?: typeof Leaflet }).default ?? module);
    });
    return () => {
      active = false;
    };
  }, []);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!L || !holder.current || map.current) return;
    map.current = L.map(holder.current, { zoomControl: false, attributionControl: true }).setView([CITY.latitude, CITY.longitude], 13);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 19,
      subdomains: "abcd",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map.current);
    L.control.zoom({ position: "topright" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("click", () => select.current(null));
    // The tab can mount while hidden; recompute the size once it is visible.
    const timer = setTimeout(() => map.current?.invalidateSize(), 250);
    return () => {
      clearTimeout(timer);
      map.current?.remove();
      map.current = null;
    };
  }, [L]);

  useEffect(() => {
    if (!L || !layer.current) return;
    layer.current.clearLayers();
    for (const place of places) {
      const color = place.status === "been" ? palette.been : palette.want;
      const selected = place.id === selectedId;
      L.circleMarker([place.latitude!, place.longitude!], { radius: selected ? 12 : 9, color: selected ? "#FFFFFF" : palette.bg, weight: selected ? 3 : 2, fillColor: color, fillOpacity: 1 })
        .bindTooltip(place.name, { direction: "top", offset: [0, -8] })
        .on("click", (event) => {
          L.DomEvent.stopPropagation(event);
          select.current(place.id);
        })
        .addTo(layer.current);
    }
    const selected = places.find((place) => place.id === selectedId);
    if (selected) map.current?.panTo([selected.latitude!, selected.longitude!]);
  }, [L, places, selectedId]);

  return (
    <View style={{ flex: 1 }}>
      <div ref={holder} style={{ position: "absolute", inset: 0, background: palette.bg }} />
    </View>
  );
}
