import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { PlaceDetailsSheet } from "@/components/place-details";
import {
  Avatar,
  PlaceFormSheet,
  ShareSheet,
  VisitSheet,
} from "@/components/place-sheets";
import { RandomSheet } from "@/components/random-sheet";
import { useOnline } from "@/lib/online";
import { PRICE_RANGES, inPriceRange, type PriceRange } from "@/lib/filters";
import {
  BrandMark,
  Chip,
  EmptyState,
  Fab,
  Icon,
  PlaceCard,
  PrimaryButton,
  ScreenTitle,
  SearchBox,
  SecondaryButton,
  categoryColor,
  palette,
  shadow,
} from "@/components/places-ui";
import {
  CATEGORIES,
  CATEGORY_ICONS,
  formatPrice,
  formatRating,
  usePlaces,
  type Place,
  type PlaceStatus,
} from "@/lib/places-store";

type Sort = "recent" | "rating" | "cheap";
const MIN_RATINGS = [4.5, 4, 3];
const SORT_LABELS: Record<Sort, string> = {
  recent: "Mais recentes",
  rating: "Melhor nota",
  cheap: "Mais barato",
};

export function PlaceListScreen({ status }: { status: PlaceStatus }) {
  const { places, mode, members, loginFailed } = usePlaces();
  const online = useOnline();
  const [priceRange, setPriceRange] = useState<PriceRange | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [randomOpen, setRandomOpen] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>(
    status === "been" ? "rating" : "recent",
  );
  const [editing, setEditing] = useState<Place | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [visiting, setVisiting] = useState<Place | null>(null);
  const [sharingOpen, setSharingOpen] = useState(false);
  // A failed Google sign-in brings the person back here; show what to do.
  const [loginHelpSeen, setLoginHelpSeen] = useState(false);
  const showSharing =
    sharingOpen || (loginFailed && !loginHelpSeen && status === "want");

  const isWant = status === "want";
  const mine = useMemo(
    () => places.filter((place) => place.status === status),
    [places, status],
  );
  const counts = useMemo(
    () =>
      mine.reduce<Record<string, number>>(
        (map, place) => ({
          ...map,
          [place.category]: (map[place.category] || 0) + 1,
        }),
        {},
      ),
    [mine],
  );
  const usedCategories = CATEGORIES.filter((name) => counts[name]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = mine.filter(
      (place) =>
        (!category || place.category === category) &&
        inPriceRange(place.avgPrice, priceRange) &&
        (!tag || place.tags.includes(tag)) &&
        (minRating === null || (place.rating ?? 0) >= minRating) &&
        (!term ||
          `${place.name} ${place.address} ${place.notes} ${place.tags.join(" ")}`
            .toLowerCase()
            .includes(term)),
    );
    if (sort === "rating")
      return [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    if (sort === "cheap")
      return [...list].sort(
        (a, b) => (a.avgPrice ?? Infinity) - (b.avgPrice ?? Infinity),
      );
    return [...list].sort((a, b) =>
      (b.visitedOn ?? b.createdAt).localeCompare(a.visitedOn ?? a.createdAt),
    );
  }, [mine, category, search, sort, priceRange, minRating, tag]);
  const filterCount =
    (priceRange ? 1 : 0) + (minRating !== null ? 1 : 0) + (tag ? 1 : 0);
  const usedTags = [...new Set(mine.flatMap((place) => place.tags))].sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );

  const rated = mine.filter((place) => place.rating);
  const avgRating = rated.length
    ? rated.reduce((sum, place) => sum + (place.rating ?? 0), 0) / rated.length
    : null;
  const priced = mine.filter((place) => place.avgPrice !== null);
  const avgPrice = priced.length
    ? priced.reduce((sum, place) => sum + (place.avgPrice ?? 0), 0) /
      priced.length
    : null;
  const countLabel = `${mine.length} ${mine.length === 1 ? "lugar" : "lugares"}`;
  const summary = [
    countLabel,
    isWant
      ? null
      : avgRating !== null
        ? `nota média ${formatRating(Math.round(avgRating * 10) / 10)}`
        : null,
    avgPrice !== null
      ? `média de ${formatPrice(Math.round(avgPrice))} por pessoa`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const sortOptions: Sort[] = isWant
    ? ["recent", "cheap"]
    : ["rating", "recent", "cheap"];
  const nextSort = () =>
    setSort(sortOptions[(sortOptions.indexOf(sort) + 1) % sortOptions.length]);
  const paired = mode === "cloud" && members.length > 1;
  const shareLabel = paired
    ? "Lista a dois"
    : mode === "cloud"
      ? "Convidar"
      : "Entrar";

  return (
    <ScreenContainer
      edges={["top", "left", "right"]}
      containerClassName="bg-[#F4F4F6]"
      safeAreaClassName="bg-[#F4F4F6]"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 720,
          alignSelf: "center",
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: 110,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <BrandMark />
          <Pressable
            onPress={() => setSharingOpen(true)}
            style={({ pressed }) => [
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                height: 36,
                borderRadius: 18,
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
                opacity: pressed ? 0.7 : 1,
              },
              shadow,
            ]}
          >
            {paired ? (
              <View style={{ flexDirection: "row" }}>
                {members.slice(0, 2).map((member, index) => (
                  <View
                    key={member.id}
                    style={{
                      marginLeft: index ? -8 : 0,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: palette.surface,
                    }}
                  >
                    <Avatar member={member} size={22} />
                  </View>
                ))}
              </View>
            ) : (
              <Icon
                name={
                  mode === "cloud" ? "person-add-outline" : "log-in-outline"
                }
                size={16}
                color={palette.text}
              />
            )}
            <Text
              style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}
            >
              {shareLabel}
            </Text>
          </Pressable>
        </View>

        {!online && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: palette.surfaceAlt,
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 9,
            }}
          >
            <Icon
              name="cloud-offline-outline"
              size={16}
              color={palette.muted}
            />
            <Text style={{ flex: 1, color: palette.muted, fontSize: 13 }}>
              Sem internet. Dá pra ver e anotar tudo, e o que mudar
              {mode === "cloud"
                ? " sincroniza quando a conexão voltar."
                : " fica salvo neste aparelho."}
            </Text>
          </View>
        )}

        <ScreenTitle
          title={isWant ? "Quero ir" : "Já fomos"}
          subtitle={
            mine.length
              ? summary
              : isWant
                ? "Os lugares que vocês querem conhecer"
                : "Os lugares que vocês já conhecem"
          }
          right={
            isWant ? (
              mine.length > 1 ? (
                <TitleButton
                  icon="shuffle"
                  label="Sortear"
                  onPress={() => setRandomOpen(true)}
                />
              ) : undefined
            ) : mine.length > 0 ? (
              <TitleButton
                icon="calendar-outline"
                label="Retrospectiva"
                onPress={() => router.push("/retro")}
              />
            ) : undefined
          }
        />

        {mine.length > 3 && (
          <SearchBox
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar na lista"
          />
        )}

        {mine.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}
            style={{ marginHorizontal: -18 }}
          >
            <Chip
              label={filterCount ? `Filtros (${filterCount})` : "Filtros"}
              icon="options-outline"
              active={filtersOpen || filterCount > 0}
              onPress={() => setFiltersOpen(!filtersOpen)}
            />
            <Chip
              label="Todos"
              count={mine.length}
              active={!category}
              onPress={() => setCategory(null)}
            />
            {usedCategories.length > 1 &&
              usedCategories.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  icon={CATEGORY_ICONS[name]}
                  count={counts[name]}
                  active={category === name}
                  color={categoryColor(name)}
                  onPress={() => setCategory(category === name ? null : name)}
                />
              ))}
          </ScrollView>
        )}

        {filtersOpen && (
          <View
            style={[
              {
                backgroundColor: palette.surface,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 14,
                gap: 12,
              },
              shadow,
            ]}
          >
            <View style={{ gap: 8 }}>
              <Text
                style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}
              >
                Preço por pessoa
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {PRICE_RANGES.map((range) => (
                  <Chip
                    key={range.id}
                    label={range.label}
                    active={priceRange === range.id}
                    onPress={() =>
                      setPriceRange(priceRange === range.id ? null : range.id)
                    }
                  />
                ))}
              </View>
            </View>
            {usedTags.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  Tags
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {usedTags.map((name) => (
                    <Chip
                      key={name}
                      label={`#${name}`}
                      active={tag === name}
                      color={palette.brand}
                      onPress={() => setTag(tag === name ? null : name)}
                    />
                  ))}
                </View>
              </View>
            )}
            {!isWant && (
              <View style={{ gap: 8 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  Nota mínima do casal
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {MIN_RATINGS.map((value) => (
                    <Chip
                      key={value}
                      label={`${formatRating(value)}+`}
                      icon="star"
                      active={minRating === value}
                      onPress={() =>
                        setMinRating(minRating === value ? null : value)
                      }
                    />
                  ))}
                </View>
              </View>
            )}
            {filterCount > 0 && (
              <Pressable
                onPress={() => {
                  setPriceRange(null);
                  setMinRating(null);
                  setTag(null);
                }}
                hitSlop={8}
              >
                <Text
                  style={{
                    color: palette.brand,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  Limpar filtros
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {mine.length > 1 && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              {visible.length === mine.length
                ? countLabel
                : `${visible.length} de ${mine.length}`}
            </Text>
            <Pressable
              onPress={nextSort}
              hitSlop={8}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Icon name="swap-vertical" size={15} color={palette.text} />
              <Text
                style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}
              >
                {SORT_LABELS[sort]}
              </Text>
            </Pressable>
          </View>
        )}

        <View style={{ gap: 10 }}>
          {visible.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              onPress={() => setDetailsId(place.id)}
              action={
                isWant ? (
                  <Pressable
                    accessibilityLabel={`Marcar ${place.name} como visitado`}
                    onPress={() => setVisiting(place)}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      borderWidth: 1,
                      borderColor: palette.been,
                      borderRadius: 18,
                      paddingHorizontal: 11,
                      height: 34,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Icon name="checkmark" size={15} color={palette.been} />
                    <Text
                      style={{
                        color: palette.been,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      Fomos
                    </Text>
                  </Pressable>
                ) : (
                  <Icon
                    name="chevron-forward"
                    size={18}
                    color={palette.faint}
                  />
                )
              }
            />
          ))}
        </View>

        {mine.length > 0 && visible.length === 0 && (
          <EmptyState
            icon="search-outline"
            title="Nada encontrado"
            body="Tente outra palavra, outra categoria ou limpe os filtros."
          />
        )}

        {mine.length === 0 && (
          <View style={{ gap: 12 }}>
            <EmptyState
              icon={isWant ? "bookmark-outline" : "heart-outline"}
              title={isWant ? "Sua lista está vazia" : "Nenhum rolê registrado"}
              body={
                isWant
                  ? "Adicione um lugar que vocês querem conhecer ou veja sugestões de Presidente Prudente."
                  : "Quando forem a um lugar da lista “Quero ir”, toque em “Fomos” para registrar a visita no diário."
              }
            />
            {isWant ? (
              <PrimaryButton
                label="Ver sugestões em Prudente"
                icon="compass-outline"
                onPress={() => router.push("/discover")}
              />
            ) : (
              <SecondaryButton
                label="Ir para Quero ir"
                icon="bookmark-outline"
                onPress={() => router.push("/")}
              />
            )}
          </View>
        )}
      </ScrollView>
      <Fab label="Adicionar" onPress={() => setCreating(true)} />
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
      {creating && (
        <PlaceFormSheet
          initialStatus={status}
          onClose={() => setCreating(false)}
        />
      )}
      {editing && (
        <PlaceFormSheet place={editing} onClose={() => setEditing(null)} />
      )}
      {visiting && (
        <VisitSheet place={visiting} onClose={() => setVisiting(null)} />
      )}
      {showSharing && (
        <ShareSheet
          onClose={() => {
            setSharingOpen(false);
            setLoginHelpSeen(true);
          }}
        />
      )}
      {randomOpen && (
        <RandomSheet
          places={mine}
          onClose={() => setRandomOpen(false)}
          onOpen={(place) => {
            setRandomOpen(false);
            setDetailsId(place.id);
          }}
        />
      )}
    </ScreenContainer>
  );
}

function TitleButton({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 12,
        height: 34,
        borderRadius: 17,
        backgroundColor: palette.brandSoft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={15} color={palette.brand} />
      <Text style={{ color: palette.brand, fontSize: 13, fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}
