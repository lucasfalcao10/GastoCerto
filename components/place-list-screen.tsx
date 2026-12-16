import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { PlaceFormSheet, ShareSheet, VisitSheet } from "@/components/place-sheets";
import { BrandMark, Chip, EmptyState, Icon, IconButton, PlaceCard, PrimaryButton, ScreenTitle, SecondaryButton, palette } from "@/components/places-ui";
import { CATEGORIES, CATEGORY_ICONS, formatPrice, usePlaces, type Place, type PlaceStatus } from "@/lib/places-store";

type Sort = "recent" | "rating" | "cheap";

export function PlaceListScreen({ status }: { status: PlaceStatus }) {
  const { places, online, sharing } = usePlaces();
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>(status === "been" ? "rating" : "recent");
  const [editing, setEditing] = useState<Place | null>(null);
  const [creating, setCreating] = useState(false);
  const [visiting, setVisiting] = useState<Place | null>(null);
  const [sharingOpen, setSharingOpen] = useState(false);

  const mine = useMemo(() => places.filter((place) => place.status === status), [places, status]);
  const usedCategories = CATEGORIES.filter((name) => mine.some((place) => place.category === name));
  const visible = useMemo(() => {
    const list = mine.filter((place) => !category || place.category === category);
    if (sort === "rating") return [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    if (sort === "cheap") return [...list].sort((a, b) => (a.avgPrice ?? Infinity) - (b.avgPrice ?? Infinity));
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [mine, category, sort]);

  const rated = mine.filter((place) => place.rating);
  const avgRating = rated.length ? rated.reduce((sum, place) => sum + (place.rating ?? 0), 0) / rated.length : null;
  const priced = mine.filter((place) => place.avgPrice !== null);
  const avgPrice = priced.length ? priced.reduce((sum, place) => sum + (place.avgPrice ?? 0), 0) / priced.length : null;

  const isWant = status === "want";
  const accent = isWant ? palette.want : palette.been;

  return (
    <ScreenContainer edges={["top", "left", "right"]} containerClassName="bg-[#100F14]" safeAreaClassName="bg-[#100F14]">
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 18, paddingBottom: 30, gap: 14 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 8 }}>
          <BrandMark />
          <Pressable onPress={() => setSharingOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, height: 34, borderRadius: 99, backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border }}>
            <Icon name={online && (sharing?.memberCount ?? 0) > 1 ? "people" : "people-outline"} size={16} color={online ? palette.been : palette.muted} />
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{online ? ((sharing?.memberCount ?? 0) > 1 ? "A dois" : "Convidar") : "Só neste aparelho"}</Text>
          </Pressable>
        </View>
        <ScreenTitle
          kicker={isWant ? "NOSSA LISTA DE DESEJOS" : "NOSSO HISTÓRICO"}
          title={isWant ? "Quero ir" : "Já fomos"}
          right={<IconButton label="Adicionar lugar" icon="add" color={accent} onPress={() => setCreating(true)} />}
        />

        <View style={{ flexDirection: "row", gap: 9 }}>
          <Stat label={isWant ? "na fila" : "lugares"} value={String(mine.length)} color={accent} />
          {isWant ? <Stat label="média por pessoa" value={avgPrice !== null ? formatPrice(Math.round(avgPrice))! : "—"} color={palette.text} /> : <Stat label="nota média" value={avgRating !== null ? `${avgRating.toFixed(1).replace(".", ",")} ★` : "—"} color={palette.star} />}
          {isWant ? <Stat label="sem endereço" value={String(mine.filter((place) => place.latitude === null).length)} color={palette.muted} /> : <Stat label="média por pessoa" value={avgPrice !== null ? formatPrice(Math.round(avgPrice))! : "—"} color={palette.text} />}
        </View>

        {usedCategories.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="Todos" active={!category} onPress={() => setCategory(null)} color={accent} />
            {usedCategories.map((name) => (
              <Chip key={name} label={name} icon={CATEGORY_ICONS[name]} active={category === name} onPress={() => setCategory(category === name ? null : name)} color={accent} />
            ))}
          </ScrollView>
        )}
        {mine.length > 1 && (
          <View style={{ flexDirection: "row", gap: 14 }}>
            {(isWant ? (["recent", "cheap"] as Sort[]) : (["rating", "recent", "cheap"] as Sort[])).map((option) => (
              <Pressable key={option} onPress={() => setSort(option)} hitSlop={6}>
                <Text style={{ color: sort === option ? palette.text : palette.muted, fontSize: 12, fontWeight: sort === option ? "800" : "600", textDecorationLine: sort === option ? "underline" : "none" }}>
                  {{ recent: "Mais recentes", rating: "Melhor nota", cheap: "Mais barato" }[option]}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {visible.map((place) => (
          <PlaceCard
            key={place.id}
            place={place}
            onPress={() => setEditing(place)}
            action={
              isWant ? (
                <Pressable onPress={() => setVisiting(place)} style={({ pressed }) => ({ backgroundColor: palette.beenSoft, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, opacity: pressed ? 0.7 : 1 })}>
                  <Text style={{ color: palette.been, fontSize: 12, fontWeight: "800" }}>Fomos!</Text>
                </Pressable>
              ) : undefined
            }
          />
        ))}

        {mine.length === 0 && (
          <>
            <EmptyState
              icon={isWant ? "bookmark-outline" : "heart-outline"}
              title={isWant ? "Nenhum lugar na lista ainda" : "Nenhum rolê registrado ainda"}
              body={isWant ? "Adicione um lugar que vocês querem conhecer ou veja sugestões de Presidente Prudente." : "Quando forem a um lugar da lista, toquem em “Fomos!” para dar a nota."}
            />
            <PrimaryButton label="Adicionar lugar" icon="add" color={accent} onPress={() => setCreating(true)} />
            {isWant && <SecondaryButton label="Ver sugestões em Prudente" icon="compass-outline" onPress={() => router.push("/discover")} color={palette.brand} />}
          </>
        )}
      </ScrollView>
      {creating && <PlaceFormSheet initialStatus={status} onClose={() => setCreating(false)} />}
      {editing && <PlaceFormSheet place={editing} onClose={() => setEditing(null)} />}
      {visiting && <VisitSheet place={visiting} onClose={() => setVisiting(null)} />}
      {sharingOpen && <ShareSheet onClose={() => setSharingOpen(false)} />}
    </ScreenContainer>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 16, padding: 12 }}>
      <Text style={{ color, fontSize: 19, fontWeight: "900" }}>{value}</Text>
      <Text style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>{label}</Text>
    </View>
  );
}
