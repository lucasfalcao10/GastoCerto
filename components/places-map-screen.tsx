import { useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { directionsUrl } from "@/lib/discover";
import { ScreenContainer } from "@/components/screen-container";
import { PlaceDetailsSheet } from "@/components/place-details";
import { PlaceFormSheet, VisitSheet } from "@/components/place-sheets";
import { PlacesMap } from "@/components/places-map";
import {
  Icon,
  PlaceCard,
  Segmented,
  palette,
  shadow,
} from "@/components/places-ui";
import { usePlaces, type Place, type PlaceStatus } from "@/lib/places-store";

export function PlacesMapScreen() {
  const { places } = usePlaces();
  const [filter, setFilter] = useState<PlaceStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Place | null>(null);
  const [visiting, setVisiting] = useState<Place | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const located = useMemo(
    () =>
      places.filter(
        (place) => place.latitude !== null && place.longitude !== null,
      ),
    [places],
  );
  const shown = useMemo(
    () =>
      located.filter((place) => filter === "all" || place.status === filter),
    [located, filter],
  );
  const selected = shown.find((place) => place.id === selectedId) ?? null;
  const missing = places.length - located.length;
  const count = (status: PlaceStatus) =>
    located.filter((place) => place.status === status).length;

  const openDirections = (place: Place) => {
    Linking.openURL(directionsUrl(place)).catch(() => undefined);
  };

  return (
    <ScreenContainer
      edges={["top", "left", "right"]}
      containerClassName="bg-[#F4F4F6]"
      safeAreaClassName="bg-[#F4F4F6]"
    >
      <View style={{ flex: 1 }}>
        <PlacesMap
          places={shown}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: 10,
            left: 0,
            right: 0,
            alignItems: "center",
            paddingHorizontal: 12,
          }}
        >
          <View
            style={[
              {
                width: "100%",
                maxWidth: 460,
                backgroundColor: palette.surface,
                borderRadius: 16,
                padding: 6,
                gap: 6,
              },
              shadow,
            ]}
          >
            <Segmented
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setSelectedId(null);
              }}
              options={[
                { value: "all", label: `Todos (${located.length})` },
                { value: "want", label: `Quero ir (${count("want")})` },
                { value: "been", label: `Já fomos (${count("been")})` },
              ]}
            />
            {missing > 0 && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 8,
                  paddingBottom: 2,
                }}
              >
                <Icon
                  name="information-circle-outline"
                  size={14}
                  color={palette.muted}
                />
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  {missing === 1
                    ? "1 lugar sem endereço não aparece no mapa"
                    : `${missing} lugares sem endereço não aparecem no mapa`}
                </Text>
              </View>
            )}
          </View>
        </View>
        {selected && (
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 14,
              alignItems: "center",
              paddingHorizontal: 12,
            }}
          >
            <View style={{ width: "100%", maxWidth: 520, gap: 8 }}>
              <PlaceCard
                place={selected}
                onPress={() => setDetailsId(selected.id)}
                action={
                  <Pressable
                    accessibilityLabel="Fechar detalhes"
                    hitSlop={10}
                    onPress={() => setSelectedId(null)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: palette.surfaceAlt,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="close" size={17} />
                  </Pressable>
                }
              />
              <Pressable
                onPress={() => openDirections(selected)}
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    gap: 8,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: palette.brand,
                    borderRadius: 12,
                    height: 48,
                    opacity: pressed ? 0.85 : 1,
                  },
                  shadow,
                ]}
              >
                <Icon name="navigate" size={17} color={palette.white} />
                <Text
                  style={{
                    color: palette.white,
                    fontSize: 15,
                    fontWeight: "700",
                  }}
                >
                  Como chegar
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
      {detailsId && places.some((place) => place.id === detailsId) && (
        <PlaceDetailsSheet
          place={places.find((place) => place.id === detailsId)}
          onClose={() => setDetailsId(null)}
          onEdit={(place) => {
            setDetailsId(null);
            setEditing(place);
          }}
          onVisit={(place) => {
            setDetailsId(null);
            setVisiting(place);
          }}
        />
      )}
      {editing && (
        <PlaceFormSheet place={editing} onClose={() => setEditing(null)} />
      )}
      {visiting && (
        <VisitSheet place={visiting} onClose={() => setVisiting(null)} />
      )}
    </ScreenContainer>
  );
}
