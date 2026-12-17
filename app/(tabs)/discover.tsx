import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { PlaceDetailsSheet } from "@/components/place-details";
import { ScreenContainer } from "@/components/screen-container";
import {
  CategoryBadge,
  Chip,
  EmptyState,
  Hero,
  Icon,
  SearchBox,
  SecondaryButton,
  Surface,
  categoryColor,
  palette,
} from "@/components/places-ui";
import { loadSuggestions, type Suggestion } from "@/lib/discover";
import {
  CATEGORIES,
  CATEGORY_ICONS,
  CITY,
  usePlaces,
} from "@/lib/places-store";

const PAGE = 30;

/** A few words on what we know about the place, e.g. "Horário · Instagram · Delivery". */
function highlights(item: Suggestion) {
  return [
    item.openingHours ? "Horário" : null,
    item.instagram ? "Instagram" : null,
    item.website ? "Site" : null,
    item.phone ? "Telefone" : null,
    ...item.features.slice(0, 2),
  ]
    .filter(Boolean)
    .join(" · ");
}

export default function DiscoverScreen() {
  const wide = useWindowDimensions().width >= 760;
  const { places, addPlace, deletePlace } = usePlaces();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState<string>("Restaurante");
  const [details, setDetails] = useState<Suggestion | null>(null);
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);

  const retry = useCallback(async (force = true) => {
    setLoading(true);
    setError(false);
    try {
      setItems(await loadSuggestions(force));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    loadSuggestions()
      .then((found) => active && setItems(found))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const saved = useMemo(
    () =>
      new Map(
        places
          .filter((place) => place.osmId)
          .map((place) => [place.osmId!, place.status]),
      ),
    [places],
  );
  const remove = (osmId: string) => {
    const place = places.find((item) => item.osmId === osmId);
    if (place) deletePlace(place.id);
  };
  const counts = useMemo(
    () =>
      items.reduce<Record<string, number>>(
        (map, item) => ({
          ...map,
          [item.category]: (map[item.category] || 0) + 1,
        }),
        {},
      ),
    [items],
  );
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) =>
      term
        ? `${item.name} ${item.cuisine ?? ""} ${item.address}`
            .toLowerCase()
            .includes(term)
        : item.category === category,
    );
  }, [items, category, search]);

  const add = (item: Suggestion) =>
    addPlace({
      name: item.name,
      address: item.address,
      category: item.category,
      status: "want",
      avgPrice: null,
      notes: "",
      latitude: item.latitude,
      longitude: item.longitude,
      visitedOn: null,
      osmId: item.osmId,
    });

  return (
    <ScreenContainer
      edges={["top", "left", "right"]}
      containerClassName="bg-[#F7F4F1]"
      safeAreaClassName="bg-[#F7F4F1]"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 720,
          alignSelf: "center",
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: 30,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Hero
          wide={wide}
          eyebrow={CITY.name}
          title="Descobrir"
          detail="Lugares da cidade pra colocar na lista de vocês"
        />
        <SearchBox
          value={search}
          onChangeText={(text) => {
            setSearch(text);
            setShown(PAGE);
          }}
          placeholder="Buscar por nome, comida ou rua"
        />
        {!search && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}
            style={{ marginHorizontal: -18 }}
          >
            {CATEGORIES.filter((name) => counts[name]).map((name) => (
              <Chip
                key={name}
                label={name}
                count={counts[name]}
                icon={CATEGORY_ICONS[name]}
                active={category === name}
                color={categoryColor(name)}
                onPress={() => {
                  setCategory(name);
                  setShown(PAGE);
                }}
              />
            ))}
          </ScrollView>
        )}

        {loading && (
          <View style={{ padding: 40, alignItems: "center", gap: 12 }}>
            <ActivityIndicator color={palette.brand} />
            <Text style={{ color: palette.muted }}>
              Buscando lugares em Prudente...
            </Text>
          </View>
        )}
        {!loading && error && (
          <>
            <EmptyState
              icon="cloud-offline-outline"
              title="Não deu pra carregar as sugestões"
              body="Confira a internet e tente de novo. Você ainda pode adicionar lugares à mão."
            />
            <SecondaryButton
              label="Tentar de novo"
              icon="refresh"
              onPress={() => retry()}
              color={palette.brand}
            />
          </>
        )}
        {!loading && !error && visible.length === 0 && (
          <EmptyState
            icon="search-outline"
            title="Nada encontrado"
            body="Tente outra palavra ou outra categoria."
          />
        )}

        {!loading &&
          visible.slice(0, shown).map((item) => {
            const status = saved.get(item.osmId);
            return (
              <Pressable
                key={item.osmId}
                onPress={() => setDetails(item)}
                style={({ pressed }) => ({
                  opacity: pressed ? 0.85 : 1,
                  marginBottom: -4,
                })}
              >
                <Surface style={{ padding: 14 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <CategoryBadge category={item.category} />
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: palette.text,
                          fontSize: 16,
                          fontWeight: "700",
                        }}
                      >
                        {item.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{ color: palette.muted, fontSize: 13 }}
                      >
                        {[item.cuisine, item.address]
                          .filter(Boolean)
                          .join(" · ") || item.category}
                      </Text>
                      {!!highlights(item) && (
                        <Text
                          numberOfLines={1}
                          style={{ color: palette.faint, fontSize: 12 }}
                        >
                          {highlights(item)}
                        </Text>
                      )}
                    </View>
                    {status === "want" ? (
                      <Pressable
                        accessibilityLabel={`Remover ${item.name} de Quero ir`}
                        onPress={() => remove(item.osmId)}
                        style={({ pressed }) => ({
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          backgroundColor: palette.wantSoft,
                          borderRadius: 18,
                          paddingHorizontal: 11,
                          height: 34,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Icon name="checkmark" size={15} color={palette.want} />
                        <Text
                          style={{
                            color: palette.want,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          Na lista
                        </Text>
                        <Icon name="close" size={14} color={palette.want} />
                      </Pressable>
                    ) : status ? (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Icon
                          name="checkmark-circle"
                          size={16}
                          color={
                            status === "been" ? palette.been : palette.want
                          }
                        />
                        <Text
                          style={{
                            color: palette.muted,
                            fontSize: 13,
                            fontWeight: "600",
                          }}
                        >
                          {status === "been" ? "Já fomos" : "Na lista"}
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        accessibilityLabel={`Adicionar ${item.name} em Quero ir`}
                        onPress={() => add(item)}
                        style={({ pressed }) => ({
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          borderWidth: 1,
                          borderColor: palette.brand,
                          borderRadius: 18,
                          paddingHorizontal: 11,
                          height: 34,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Icon name="add" size={16} color={palette.brand} />
                        <Text
                          style={{
                            color: palette.brand,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          Quero ir
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </Surface>
              </Pressable>
            );
          })}
        {!loading && visible.length > shown && (
          <SecondaryButton
            label={`Ver mais (${visible.length - shown})`}
            icon="chevron-down"
            onPress={() => setShown(shown + PAGE)}
          />
        )}
        {!loading && !error && (
          <Text
            style={{
              color: palette.faint,
              fontSize: 12,
              textAlign: "center",
              lineHeight: 17,
              marginTop: 6,
            }}
          >
            Sugestões do OpenStreetMap (© colaboradores do OpenStreetMap). Algum
            lugar pode ter fechado ou faltar na lista.
          </Text>
        )}
      </ScrollView>
      {details && (
        <PlaceDetailsSheet
          suggestion={details}
          onClose={() => setDetails(null)}
          onAdd={add}
        />
      )}
    </ScreenContainer>
  );
}
