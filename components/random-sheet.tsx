import { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Chip, EmptyState, Icon, PlaceCard, PrimaryButton, SecondaryButton, Sheet, categoryColor, palette } from "@/components/places-ui";
import { PRICE_RANGES, inPriceRange, type PriceRange } from "@/lib/filters";
import { CATEGORIES, CATEGORY_ICONS, type Place } from "@/lib/places-store";

/** Picks a random place from "Quero ir" for when nobody knows where to go. */
export function RandomSheet({ places, onClose, onOpen }: { places: Place[]; onClose: () => void; onOpen: (place: Place) => void }) {
  const [categories, setCategories] = useState<string[]>([]);
  const [price, setPrice] = useState<PriceRange | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [pick, setPick] = useState<Place | null>(null);
  const pool = useMemo(() => places.filter((place) => (!categories.length || categories.includes(place.category)) && inPriceRange(place.avgPrice, price) && (!tag || place.tags.includes(tag))), [places, categories, price, tag]);
  const tags = [...new Set(places.flatMap((place) => place.tags))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const used = CATEGORIES.filter((name) => places.some((place) => place.category === name));

  const draw = () => {
    if (!pool.length) return setPick(null);
    // Avoid drawing the same place twice in a row when there is a choice.
    const options = pool.length > 1 && pick ? pool.filter((place) => place.id !== pick.id) : pool;
    setPick(options[Math.floor(Math.random() * options.length)]);
  };
  const toggle = (name: string) => setCategories((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));

  return (
    <Sheet title="Sortear um rolê" subtitle="Escolham o que vale hoje e deixem a sorte decidir" onClose={onClose}>
      <View style={{ gap: 8 }}>
        <Text style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}>Tipo</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {used.map((name) => (
            <Chip key={name} label={name} icon={CATEGORY_ICONS[name]} active={categories.includes(name)} color={categoryColor(name)} onPress={() => toggle(name)} />
          ))}
        </ScrollView>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}>Quanto querem gastar por pessoa</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip label="Tanto faz" active={price === null} onPress={() => setPrice(null)} />
          {PRICE_RANGES.map((range) => (
            <Chip key={range.id} label={range.label} active={price === range.id} onPress={() => setPrice(range.id)} />
          ))}
        </View>
      </View>
      {tags.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}>Clima</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {tags.map((name) => (
              <Chip key={name} label={`#${name}`} active={tag === name} color={palette.brand} onPress={() => setTag(tag === name ? null : name)} />
            ))}
          </View>
        </View>
      )}
      <Text style={{ color: palette.muted, fontSize: 13 }}>{pool.length === 1 ? "1 lugar no sorteio" : `${pool.length} lugares no sorteio`}</Text>

      {pick ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon name="sparkles" size={18} color={palette.brand} />
            <Text style={{ color: palette.text, fontSize: 16, fontWeight: "700" }}>Hoje é dia de...</Text>
          </View>
          <PlaceCard place={pick} onPress={() => onOpen(pick)} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Sortear de novo" icon="shuffle" onPress={draw} />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton label="Bora!" icon="navigate" onPress={() => onOpen(pick)} />
            </View>
          </View>
        </View>
      ) : pool.length ? (
        <PrimaryButton label="Sortear" icon="shuffle" onPress={draw} />
      ) : (
        <EmptyState icon="funnel-outline" title="Nenhum lugar com esses filtros" body="Tire algum filtro ou adicione mais lugares em Quero ir." />
      )}
    </Sheet>
  );
}
