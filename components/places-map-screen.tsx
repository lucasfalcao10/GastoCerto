import { useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { PlaceFormSheet } from "@/components/place-sheets";
import { PlacesMap } from "@/components/places-map";
import { Chip, Icon, PlaceCard, palette } from "@/components/places-ui";
import { usePlaces, type Place, type PlaceStatus } from "@/lib/places-store";

export function PlacesMapScreen() {
  const { places } = usePlaces();
  const [filter, setFilter] = useState<PlaceStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Place | null>(null);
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

  const openDirections = (place: Place) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <ScreenContainer
      edges={["top", "left", "right"]}
      containerClassName="bg-[#100F14]"
      safeAreaClassName="bg-[#100F14]"
    >
      <View style={{ flex: 1 }}>
        <PlacesMap
          places={shown}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: 10, left: 12, right: 12, gap: 8 }}
        >
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Chip
              label={`Todos ${located.length}`}
              active={filter === "all"}
              onPress={() => setFilter("all")}
            />
            <Chip
              label="Quero ir"
              icon="bookmark"
              active={filter === "want"}
              color={palette.want}
              onPress={() => setFilter("want")}
            />
            <Chip
              label="Já fomos"
              icon="heart"
              active={filter === "been"}
              color={palette.been}
              onPress={() => setFilter("been")}
            />
          </View>
          {missing > 0 && (
            <View
              style={{
                alignSelf: "flex-start",
                backgroundColor: "rgba(16,15,20,0.85)",
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {missing === 1
                  ? "1 lugar sem endereço não aparece no mapa"
                  : `${missing} lugares sem endereço não aparecem no mapa`}
              </Text>
            </View>
          )}
        </View>
        {selected && (
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 12,
              alignItems: "center",
              paddingHorizontal: 12,
            }}
          >
            <View style={{ width: "100%", maxWidth: 560, gap: 8 }}>
              <PlaceCard
                place={selected}
                onPress={() => setEditing(selected)}
                action={
                  <Pressable
                    accessibilityLabel="Fechar"
                    hitSlop={10}
                    onPress={() => setSelectedId(null)}
                  >
                    <Icon name="close" size={20} />
                  </Pressable>
                }
              />
              <Pressable
                onPress={() => openDirections(selected)}
                style={{
                  flexDirection: "row",
                  gap: 8,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: palette.brand,
                  borderRadius: 14,
                  minHeight: 46,
                }}
              >
                <Icon name="navigate" size={17} color={palette.bg} />
                <Text style={{ color: palette.bg, fontWeight: "800" }}>
                  Como chegar
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
      {editing && (
        <PlaceFormSheet place={editing} onClose={() => setEditing(null)} />
      )}
    </ScreenContainer>
  );
}
