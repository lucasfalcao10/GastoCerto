import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { CategoryBadge, Chip, EmptyState, Icon, ScreenTitle, SecondaryButton, Surface, palette } from "@/components/places-ui";
import { loadSuggestions, type Suggestion } from "@/lib/discover";
import { CATEGORIES, CATEGORY_ICONS, CITY, usePlaces } from "@/lib/places-store";

const PAGE = 30;

export default function DiscoverScreen() {
  const { places, addPlace } = usePlaces();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState<string>("Restaurante");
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

  const saved = useMemo(() => new Map(places.filter((place) => place.osmId).map((place) => [place.osmId!, place.status])), [places]);
  const counts = useMemo(() => items.reduce<Record<string, number>>((map, item) => ({ ...map, [item.category]: (map[item.category] || 0) + 1 }), {}), [items]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => (term ? `${item.name} ${item.cuisine ?? ""} ${item.address}`.toLowerCase().includes(term) : item.category === category));
  }, [items, category, search]);

  const add = (item: Suggestion) =>
    addPlace({ name: item.name, address: item.address, category: item.category, status: "want", avgPrice: null, rating: null, notes: item.cuisine ? `Cozinha: ${item.cuisine}` : "", latitude: item.latitude, longitude: item.longitude, visitedOn: null, osmId: item.osmId });

  return (
    <ScreenContainer edges={["top", "left", "right"]} containerClassName="bg-[#100F14]" safeAreaClassName="bg-[#100F14]">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 18, paddingBottom: 30, gap: 14 }} showsVerticalScrollIndicator={false}>
        <ScreenTitle kicker={`SUGESTÕES EM ${CITY.name.toUpperCase()}`} title="Descobrir" />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 15, paddingHorizontal: 14 }}>
          <Icon name="search" size={18} />
          <TextInput value={search} onChangeText={(text) => { setSearch(text); setShown(PAGE); }} placeholder="Buscar por nome, comida, rua..." placeholderTextColor={palette.muted} style={{ flex: 1, color: palette.text, fontSize: 15, minHeight: 48 }} />
          {!!search && (
            <Pressable accessibilityLabel="Limpar busca" onPress={() => setSearch("")} hitSlop={8}>
              <Icon name="close-circle" size={18} />
            </Pressable>
          )}
        </View>
        {!search && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.filter((name) => counts[name]).map((name) => (
              <Chip key={name} label={`${name} ${counts[name]}`} icon={CATEGORY_ICONS[name]} active={category === name} onPress={() => { setCategory(name); setShown(PAGE); }} />
            ))}
          </ScrollView>
        )}

        {loading && (
          <View style={{ padding: 40, alignItems: "center", gap: 12 }}>
            <ActivityIndicator color={palette.brand} />
            <Text style={{ color: palette.muted }}>Buscando lugares em Prudente...</Text>
          </View>
        )}
        {!loading && error && (
          <>
            <EmptyState icon="cloud-offline-outline" title="Não deu pra carregar as sugestões" body="Confira a internet e tente de novo. Você ainda pode adicionar lugares à mão." />
            <SecondaryButton label="Tentar de novo" icon="refresh" onPress={() => retry()} color={palette.brand} />
          </>
        )}
        {!loading && !error && visible.length === 0 && <EmptyState icon="search-outline" title="Nada encontrado" body="Tente outra palavra ou outra categoria." />}

        {!loading &&
          visible.slice(0, shown).map((item) => {
            const status = saved.get(item.osmId);
            return (
              <Surface key={item.osmId} style={{ padding: 14 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <CategoryBadge category={item.category} color={palette.brand} />
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text numberOfLines={1} style={{ color: palette.text, fontSize: 16, fontWeight: "800" }}>
                      {item.name}
                    </Text>
                    <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12 }}>
                      {[item.cuisine, item.address].filter(Boolean).join(" · ") || item.category}
                    </Text>
                    {item.website && (
                      <Pressable onPress={() => Linking.openURL(item.website!.startsWith("http") ? item.website! : `https://${item.website}`).catch(() => undefined)}>
                        <Text numberOfLines={1} style={{ color: palette.brand, fontSize: 12 }}>
                          {item.website.replace(/^https?:\/\/(www\.)?/, "")}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                  {status ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Icon name="checkmark-circle" size={16} color={status === "been" ? palette.been : palette.want} />
                      <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "700" }}>{status === "been" ? "Já fomos" : "Na lista"}</Text>
                    </View>
                  ) : (
                    <Pressable onPress={() => add(item)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: palette.wantSoft, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, opacity: pressed ? 0.7 : 1 })}>
                      <Icon name="add" size={15} color={palette.want} />
                      <Text style={{ color: palette.want, fontSize: 12, fontWeight: "800" }}>Quero ir</Text>
                    </Pressable>
                  )}
                </View>
              </Surface>
            );
          })}
        {!loading && visible.length > shown && <SecondaryButton label={`Ver mais (${visible.length - shown})`} icon="chevron-down" onPress={() => setShown(shown + PAGE)} />}
        {!loading && !error && (
          <Text style={{ color: palette.muted, fontSize: 11, textAlign: "center", lineHeight: 16 }}>
            Sugestões do OpenStreetMap (© colaboradores do OpenStreetMap). Algum lugar pode ter fechado ou faltar na lista.
          </Text>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}
