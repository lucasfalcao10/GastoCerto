import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { PlaceDetailsSheet } from "@/components/place-details";
import { DiaryPhoto, PhotoViewer } from "@/components/visit-diary";
import {
  CategoryBadge,
  EmptyState,
  Icon,
  Surface,
  categoryColor,
  palette,
  shadow,
} from "@/components/places-ui";
import {
  averageRating,
  formatDay,
  formatPrice,
  formatRating,
  usePlaces,
  visitTotal,
  type Place,
  type Visit,
} from "@/lib/places-store";

type Entry = { place: Place; visit: Visit; rating: number | null };

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function monthKey(date: string) {
  return date.slice(0, 7);
}
function shiftMonth(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  const name = MONTHS[month - 1];
  return `${name[0].toUpperCase()}${name.slice(1)} de ${year}`;
}

/** Every visit in the diary, plus places marked as visited before the diary existed. */
function allEntries(places: Place[]): Entry[] {
  return places
    .flatMap((place) => {
      const visits: Visit[] = place.visits.length
        ? place.visits
        : place.status === "been" && place.visitedOn
          ? [
              {
                id: `${place.id}-legacy`,
                date: place.visitedOn,
                comment: "",
                spent: place.avgPrice,
                ratings: place.ratings,
                photoIds: [],
                createdBy: "",
              },
            ]
          : [];
      return visits.map((visit) => ({
        place,
        visit,
        rating: averageRating(visit.ratings),
      }));
    })
    .sort((a, b) => b.visit.date.localeCompare(a.visit.date));
}

function Stat({
  icon,
  label,
  value,
  color,
}: {
  icon: string;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <Surface style={{ flexBasis: "47%", flexGrow: 1, padding: 14, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name={icon} size={15} color={color} />
        <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "600" }}>
          {label}
        </Text>
      </View>
      <Text
        style={{
          color: palette.text,
          fontSize: 24,
          fontWeight: "800",
          letterSpacing: -0.5,
        }}
      >
        {value}
      </Text>
    </Surface>
  );
}

export default function RetroScreen() {
  const { places } = usePlaces();
  const entries = useMemo(() => allEntries(places), [places]);
  const [month, setMonth] = useState(() =>
    monthKey(entries[0]?.visit.date ?? new Date().toISOString()),
  );
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  const inMonth = entries.filter(
    (entry) => monthKey(entry.visit.date) === month,
  );
  const firstVisit = new Map<string, string>();
  for (const entry of entries) {
    const current = firstVisit.get(entry.place.id);
    if (!current || entry.visit.date < current)
      firstVisit.set(entry.place.id, entry.visit.date);
  }
  const newPlaces = new Set(
    inMonth
      .filter((entry) => monthKey(firstVisit.get(entry.place.id)!) === month)
      .map((entry) => entry.place.id),
  );
  const addedToWant = places.filter(
    (place) => monthKey(place.createdAt) === month,
  ).length;
  const monthTotal = (key: string) =>
    entries
      .filter((entry) => monthKey(entry.visit.date) === key)
      .reduce((sum, entry) => sum + (visitTotal(entry.visit) ?? 0), 0);
  const paid = inMonth
    .map((entry) => visitTotal(entry.visit))
    .filter((value): value is number => value !== null);
  const totalSpent = paid.reduce((sum, value) => sum + value, 0);
  const avgPerOuting = paid.length ? totalSpent / paid.length : null;
  const previousTotal = monthTotal(shiftMonth(month, -1));
  const history = [5, 4, 3, 2, 1, 0].map((back) => {
    const key = shiftMonth(month, -back);
    return { key, total: monthTotal(key) };
  });
  const highest = Math.max(...history.map((item) => item.total), 1);
  const rated = inMonth.filter((entry) => entry.rating !== null);
  const avgRating = rated.length
    ? Math.round(
        (rated.reduce((sum, entry) => sum + (entry.rating ?? 0), 0) /
          rated.length) *
          10,
      ) / 10
    : null;
  const best = [...rated].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0];
  const categories = Object.entries(
    inMonth.reduce<Record<string, number>>(
      (map, entry) => ({
        ...map,
        [entry.place.category]: (map[entry.place.category] || 0) + 1,
      }),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);
  const photos = inMonth.flatMap((entry) => entry.visit.photoIds);
  const oldest = entries.length
    ? monthKey(entries[entries.length - 1].visit.date)
    : month;
  const thisMonth = monthKey(new Date().toISOString());
  const latest =
    entries[0] && monthKey(entries[0].visit.date) > thisMonth
      ? monthKey(entries[0].visit.date)
      : thisMonth;
  const details = detailsId
    ? places.find((place) => place.id === detailsId)
    : undefined;

  return (
    <ScreenContainer
      edges={["top", "left", "right", "bottom"]}
      containerClassName="bg-[#F4F4F6]"
      safeAreaClassName="bg-[#F4F4F6]"
    >
      <ScrollView
        contentContainerStyle={{
          width: "100%",
          maxWidth: 720,
          alignSelf: "center",
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: 40,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable
            accessibilityLabel="Voltar"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/been")
            }
            style={[
              {
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: palette.surface,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: palette.border,
              },
              shadow,
            ]}
          >
            <Icon name="chevron-back" size={20} color={palette.text} />
          </Pressable>
          <Text
            style={{
              color: palette.text,
              fontSize: 26,
              fontWeight: "800",
              letterSpacing: -0.8,
            }}
          >
            Retrospectiva
          </Text>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: palette.brand,
            borderRadius: 18,
            padding: 8,
          }}
        >
          <MonthArrow
            icon="chevron-back"
            label="Mês anterior"
            disabled={month <= oldest}
            onPress={() => setMonth(shiftMonth(month, -1))}
          />
          <Text
            style={{
              color: palette.white,
              fontSize: 18,
              fontWeight: "800",
            }}
          >
            {monthLabel(month)}
          </Text>
          <MonthArrow
            icon="chevron-forward"
            label="Próximo mês"
            disabled={month >= latest}
            onPress={() => setMonth(shiftMonth(month, 1))}
          />
        </View>

        {inMonth.length === 0 ? (
          <EmptyState
            icon="calendar-clear-outline"
            title="Nenhum rolê neste mês"
            body={
              addedToWant
                ? `Mas vocês colocaram ${addedToWant} ${addedToWant === 1 ? "lugar" : "lugares"} na lista. Que tal sortear um?`
                : "Registrem as visitas no diário para ver o resumo do mês aqui."
            }
          />
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <Stat
                icon="walk-outline"
                label="Rolês"
                value={String(inMonth.length)}
                color={palette.brand}
              />
              <Stat
                icon="sparkles-outline"
                label="Lugares novos"
                value={String(newPlaces.size)}
                color={palette.want}
              />
              <Stat
                icon="wallet-outline"
                label="Gasto no mês"
                value={paid.length ? formatPrice(Math.round(totalSpent))! : "—"}
                color={palette.been}
              />
              <Stat
                icon="star-outline"
                label="Nota média"
                value={
                  avgRating === null ? "—" : `${formatRating(avgRating)} ★`
                }
                color={palette.star}
              />
            </View>
            {addedToWant > 0 && (
              <Text style={{ color: palette.muted, fontSize: 13 }}>
                {addedToWant === 1
                  ? "1 lugar novo entrou na lista neste mês."
                  : `${addedToWant} lugares novos entraram na lista neste mês.`}
              </Text>
            )}

            {paid.length > 0 && (
              <Surface style={{ padding: 16, gap: 12 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 15,
                    fontWeight: "700",
                  }}
                >
                  Gastos dos rolês
                </Text>
                <Text
                  style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}
                >
                  {`Vocês gastaram ${formatPrice(Math.round(totalSpent))} juntos, em média ${formatPrice(Math.round(avgPerOuting!))} por rolê (${formatPrice(Math.round(avgPerOuting! / 2))} por pessoa).`}
                  {previousTotal > 0
                    ? totalSpent > previousTotal
                      ? ` ${formatPrice(Math.round(totalSpent - previousTotal))} a mais que no mês anterior.`
                      : totalSpent < previousTotal
                        ? ` ${formatPrice(Math.round(previousTotal - totalSpent))} a menos que no mês anterior.`
                        : " O mesmo que no mês anterior."
                    : ""}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 8,
                    height: 130,
                  }}
                >
                  {history.map((item) => (
                    <Pressable
                      key={item.key}
                      accessibilityLabel={`${monthLabel(item.key)}: ${formatPrice(Math.round(item.total))}`}
                      onPress={() =>
                        item.key >= oldest &&
                        item.key <= latest &&
                        setMonth(item.key)
                      }
                      style={{
                        flex: 1,
                        alignItems: "center",
                        gap: 4,
                        height: "100%",
                        justifyContent: "flex-end",
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          color: palette.muted,
                          fontSize: 10.5,
                          fontWeight: "600",
                        }}
                      >
                        {item.total ? formatPrice(Math.round(item.total)) : ""}
                      </Text>
                      <View
                        style={{
                          width: "100%",
                          maxWidth: 44,
                          height: Math.max(4, (item.total / highest) * 84),
                          borderRadius: 6,
                          backgroundColor:
                            item.key === month
                              ? palette.been
                              : palette.beenSoft,
                        }}
                      />
                      <Text
                        style={{
                          color:
                            item.key === month ? palette.text : palette.muted,
                          fontSize: 11,
                          fontWeight: item.key === month ? "700" : "500",
                        }}
                      >
                        {MONTHS[Number(item.key.slice(5)) - 1].slice(0, 3)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </Surface>
            )}

            {best && (
              <Pressable onPress={() => setDetailsId(best.place.id)}>
                <View
                  style={[
                    {
                      borderRadius: 18,
                      padding: 16,
                      gap: 10,
                      backgroundColor: palette.surface,
                      borderWidth: 1,
                      borderColor: palette.border,
                    },
                    shadow,
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Icon name="trophy" size={16} color={palette.star} />
                    <Text
                      style={{
                        color: palette.muted,
                        fontSize: 12,
                        fontWeight: "700",
                        textTransform: "uppercase",
                        letterSpacing: 0.6,
                      }}
                    >
                      Favorito do mês
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <CategoryBadge category={best.place.category} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: palette.text,
                          fontSize: 18,
                          fontWeight: "800",
                        }}
                      >
                        {best.place.name}
                      </Text>
                      <Text style={{ color: palette.muted, fontSize: 13 }}>
                        {formatRating(best.rating)} ★ ·{" "}
                        {formatDay(best.visit.date)}
                      </Text>
                    </View>
                  </View>
                  {!!best.visit.comment && (
                    <Text
                      style={{
                        color: palette.text,
                        fontSize: 14,
                        lineHeight: 20,
                        fontStyle: "italic",
                      }}
                    >
                      “{best.visit.comment}”
                    </Text>
                  )}
                </View>
              </Pressable>
            )}

            {categories.length > 0 && (
              <Surface style={{ padding: 16, gap: 10 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 15,
                    fontWeight: "700",
                  }}
                >
                  O que vocês mais fizeram
                </Text>
                {categories.map(([name, count]) => (
                  <View key={name} style={{ gap: 4 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text style={{ color: palette.text, fontSize: 13 }}>
                        {name}
                      </Text>
                      <Text style={{ color: palette.muted, fontSize: 13 }}>
                        {count}
                      </Text>
                    </View>
                    <View
                      style={{
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: palette.surfaceAlt,
                        overflow: "hidden",
                      }}
                    >
                      <View
                        style={{
                          width: `${(count / categories[0][1]) * 100}%`,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: categoryColor(name),
                        }}
                      />
                    </View>
                  </View>
                ))}
              </Surface>
            )}

            {photos.length > 0 && (
              <Surface style={{ padding: 16, gap: 10 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 15,
                    fontWeight: "700",
                  }}
                >
                  Fotos do mês
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {photos.map((photoId) => (
                    <DiaryPhoto
                      key={photoId}
                      photoId={photoId}
                      size={92}
                      onPress={setViewing}
                    />
                  ))}
                </View>
              </Surface>
            )}

            <Surface style={{ padding: 16, gap: 12 }}>
              <Text
                style={{ color: palette.text, fontSize: 15, fontWeight: "700" }}
              >
                Todos os rolês
              </Text>
              {inMonth.map((entry) => (
                <Pressable
                  key={entry.visit.id}
                  onPress={() => setDetailsId(entry.place.id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <CategoryBadge category={entry.place.category} size={38} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: palette.text,
                        fontSize: 15,
                        fontWeight: "700",
                      }}
                    >
                      {entry.place.name}
                    </Text>
                    <Text style={{ color: palette.muted, fontSize: 13 }}>
                      {[
                        formatDay(entry.visit.date),
                        visitTotal(entry.visit) === null
                          ? null
                          : `${formatPrice(visitTotal(entry.visit))} no total`,
                        newPlaces.has(entry.place.id) &&
                        firstVisit.get(entry.place.id) === entry.visit.date
                          ? "primeira vez"
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                  {entry.rating !== null && (
                    <Text
                      style={{
                        color: palette.text,
                        fontSize: 14,
                        fontWeight: "700",
                      }}
                    >
                      {formatRating(entry.rating)}{" "}
                      <Text style={{ color: palette.star }}>★</Text>
                    </Text>
                  )}
                </Pressable>
              ))}
            </Surface>
          </>
        )}
      </ScrollView>
      {details && (
        <PlaceDetailsSheet place={details} onClose={() => setDetailsId(null)} />
      )}
      {viewing && (
        <PhotoViewer uri={viewing} onClose={() => setViewing(null)} />
      )}
    </ScreenContainer>
  );
}

function MonthArrow({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(255,255,255,0.18)",
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Icon name={icon} size={20} color={palette.white} />
    </Pressable>
  );
}
