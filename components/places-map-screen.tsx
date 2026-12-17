import { useEffect, useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { RoutePanel, useRouting } from "@/components/route-panel";
import { ScreenContainer } from "@/components/screen-container";
import { PlaceDetailsSheet } from "@/components/place-details";
import { PlaceFormSheet, VisitSheet } from "@/components/place-sheets";
import { PlacesMap } from "@/components/places-map";
import {
  CategoryBadge,
  Icon,
  PlaceCard,
  Segmented,
  categoryColor,
  palette,
  shadow,
} from "@/components/places-ui";
import {
  formatPrice,
  formatRating,
  usePlaces,
  type Place,
  type PlaceStatus,
} from "@/lib/places-store";

const CARD_WIDTH = 264;

/** A small card for the list beside the map (PC) or the strip under it (phone). */
function MapPlaceCard({
  place,
  selected,
  onPress,
  width,
}: {
  place: Place;
  selected: boolean;
  onPress: () => void;
  width?: number;
}) {
  const price = formatPrice(place.avgPrice);
  const been = place.status === "been";
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`Ver ${place.name} no mapa`}
      style={({ pressed }) => [
        {
          width,
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          padding: 11,
          borderRadius: 14,
          backgroundColor: palette.surface,
          borderWidth: selected ? 2 : 1,
          borderColor: selected
            ? categoryColor(place.category)
            : palette.border,
          opacity: pressed ? 0.85 : 1,
        },
        shadow,
      ]}
    >
      <CategoryBadge category={place.category} size={42} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{ color: palette.text, fontSize: 15, fontWeight: "700" }}
        >
          {place.name}
        </Text>
        <Text
          numberOfLines={1}
          style={{ color: palette.muted, fontSize: 12.5 }}
        >
          {[place.category, price].filter(Boolean).join(" · ")}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Icon
            name={been ? "checkmark-circle" : "bookmark"}
            size={12}
            color={been ? palette.been : palette.want}
          />
          <Text
            style={{
              color: been ? palette.been : palette.want,
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            {been ? "Já fomos" : "Quero ir"}
          </Text>
          {been && place.rating !== null && (
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {" "}
              · <Text style={{ color: palette.star }}>★</Text>{" "}
              {formatRating(place.rating)}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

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

  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const sorted = useMemo(
    () => [...shown].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [shown],
  );
  const choose = (place: Place) =>
    selectedId === place.id ? setDetailsId(place.id) : setSelectedId(place.id);

  const routing = useRouting();
  const startRoute = (place: {
    name: string;
    latitude: number | null;
    longitude: number | null;
  }) => {
    if (place.latitude === null || place.longitude === null) return;
    routing.start({
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    });
  };
  // "Rota" in a place's details opens this tab with the destination in the address.
  const params = useLocalSearchParams<{
    lat?: string;
    lon?: string;
    nome?: string;
  }>();
  useEffect(() => {
    const latitude = Number(params.lat);
    const longitude = Number(params.lon);
    if (
      !params.lat ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    )
      return;
    const timer = setTimeout(() => {
      routing.start({ name: params.nome || "Destino", latitude, longitude });
      setSelectedId(
        located.find(
          (place) =>
            place.latitude === latitude && place.longitude === longitude,
        )?.id ?? null,
      );
      router.setParams({ lat: undefined, lon: undefined, nome: undefined });
    }, 0);
    return () => clearTimeout(timer);
    // Only a new destination in the address should start a route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.lat, params.lon, params.nome]);
  const routeOpen = !!routing.target;

  return (
    <ScreenContainer
      edges={["top", "left", "right"]}
      containerClassName="bg-[#F4F4F6]"
      safeAreaClassName="bg-[#F4F4F6]"
    >
      <View style={{ flex: 1, flexDirection: "row" }}>
        {wide && (
          <View
            style={{
              width: 360,
              borderRightWidth: 1,
              borderRightColor: palette.border,
              backgroundColor: palette.bg,
            }}
          >
            <View style={{ padding: 18, paddingBottom: 10, gap: 4 }}>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 26,
                  fontWeight: "800",
                  letterSpacing: -0.8,
                }}
              >
                Mapa
              </Text>
              <Text style={{ color: palette.muted, fontSize: 13 }}>
                {shown.length === 1
                  ? "1 lugar no mapa"
                  : `${shown.length} lugares no mapa`}
                . Toque num lugar para vê-lo no mapa e de novo para abrir os
                detalhes.
              </Text>
            </View>
            <ScrollView
              contentContainerStyle={{ padding: 18, paddingTop: 6, gap: 10 }}
            >
              {sorted.map((place) => (
                <MapPlaceCard
                  key={place.id}
                  place={place}
                  selected={place.id === selectedId}
                  onPress={() => choose(place)}
                />
              ))}
              {sorted.length === 0 && (
                <Text style={{ color: palette.muted, fontSize: 14 }}>
                  Nenhum lugar com endereço ainda. Adicione o endereço ao salvar
                  um lugar para ele aparecer aqui.
                </Text>
              )}
            </ScrollView>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <PlacesMap
            places={shown}
            selectedId={selectedId}
            onSelect={setSelectedId}
            route={routing.route}
            user={routing.user}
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
          {routeOpen && (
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
              <RoutePanel routing={routing} />
            </View>
          )}
          {selected && !routeOpen && (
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
                  onPress={() => startRoute(selected)}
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
          {!selected && !routeOpen && !wide && sorted.length > 0 && (
            <View
              style={{ position: "absolute", left: 0, right: 0, bottom: 14 }}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingHorizontal: 12 }}
              >
                {sorted.map((place) => (
                  <MapPlaceCard
                    key={place.id}
                    place={place}
                    width={CARD_WIDTH}
                    selected={false}
                    onPress={() => choose(place)}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>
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
