import { useEffect, useRef } from "react";
import MapView, { Marker, Polyline } from "react-native-maps";
import { categoryColor, palette } from "@/components/places-ui";
import { CITY, type Place } from "@/lib/places-store";
import type { Point, Route } from "@/lib/routing";

type Props = { places: Place[]; selectedId: string | null; onSelect: (id: string | null) => void; route?: Route | null; user?: Point | null };

/** Native map (Apple Maps on iPhone, Google Maps on Android). */
export function PlacesMap({ places, selectedId, onSelect, route = null, user = null }: Props) {
  const ref = useRef<MapView>(null);
  useEffect(() => {
    const selected = places.find((place) => place.id === selectedId);
    if (selected) ref.current?.animateToRegion({ latitude: selected.latitude!, longitude: selected.longitude!, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 300);
  }, [places, selectedId]);
  return (
    <MapView
      ref={ref}
      style={{ flex: 1 }}
      userInterfaceStyle="light"
      showsUserLocation={!!user}
      initialRegion={{ latitude: CITY.latitude, longitude: CITY.longitude, latitudeDelta: 0.09, longitudeDelta: 0.09 }}
      onPress={(event) => {
        if (event.nativeEvent.action !== "marker-press") onSelect(null);
      }}
    >
      {places.map((place) => (
        <Marker
          key={place.id}
          coordinate={{ latitude: place.latitude!, longitude: place.longitude! }}
          pinColor={categoryColor(place.category)}
          title={place.name}
          description={`${place.category} · ${place.status === "been" ? "Já fomos" : "Quero ir"}`}
          onPress={() => onSelect(place.id)}
        />
      ))}
      {route && <Polyline coordinates={route.coordinates.map(([longitude, latitude]) => ({ latitude, longitude }))} strokeColor={palette.brand} strokeWidth={5} />}
    </MapView>
  );
}
