import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { CITY } from "@/lib/places-store";

/**
 * Suggestions and address lookup come from OpenStreetMap, which is free and
 * needs no key. Data © OpenStreetMap contributors (ODbL).
 */
export type Suggestion = {
  osmId: string;
  name: string;
  category: string;
  address: string;
  latitude: number;
  longitude: number;
  cuisine: string | null;
  website: string | null;
};

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const CACHE_KEY = "nossosroles.suggestions.v1";
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
// Box around the city, about 8 km each way from the center.
const BOX = {
  south: CITY.latitude - 0.075,
  west: CITY.longitude - 0.08,
  north: CITY.latitude + 0.075,
  east: CITY.longitude + 0.08,
};
const NATIVE_HEADERS: Record<string, string> =
  Platform.OS === "web"
    ? {}
    : { "User-Agent": "NossosRoles/1.0 (app pessoal)" };

const QUERY = `[out:json][timeout:40];
(
  nwr["amenity"~"^(restaurant|bar|pub|cafe|ice_cream|fast_food|theatre|cinema|arts_centre)$"]["name"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
  nwr["leisure"~"^(park|water_park)$"]["name"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
  nwr["tourism"~"^(attraction|museum|viewpoint|zoo|gallery)$"]["name"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
  nwr["shop"~"^(mall|bakery|confectionery|chocolate)$"]["name"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
);
out center tags;`;

const CUISINES: Record<string, string> = {
  italian: "italiana",
  japanese: "japonesa",
  sushi: "sushi",
  pizza: "pizza",
  burger: "hambúrguer",
  brazilian: "brasileira",
  regional: "regional",
  chinese: "chinesa",
  mexican: "mexicana",
  arab: "árabe",
  lebanese: "libanesa",
  steak_house: "churrascaria",
  barbecue: "churrasco",
  seafood: "frutos do mar",
  pasta: "massas",
  sandwich: "lanches",
  chicken: "frango",
  vegetarian: "vegetariana",
  vegan: "vegana",
  coffee_shop: "café",
  ice_cream: "sorvete",
  cake: "bolos",
  donut: "donuts",
  hot_dog: "cachorro-quente",
  kebab: "kebab",
  french: "francesa",
  portuguese: "portuguesa",
  korean: "coreana",
  thai: "tailandesa",
  indian: "indiana",
  peruvian: "peruana",
  argentinian: "argentina",
  international: "internacional",
  fish: "peixes",
  acai: "açaí",
  juice: "sucos",
};
export function cuisineLabel(raw: string | undefined) {
  if (!raw) return null;
  const first = raw.split(";")[0].trim().toLowerCase();
  return CUISINES[first] ?? first.replace(/_/g, " ");
}

type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export function categoryForTags(tags: Record<string, string>) {
  const amenity = tags.amenity;
  if (amenity === "restaurant") return "Restaurante";
  if (amenity === "bar" || amenity === "pub") return "Bar";
  if (amenity === "cafe") return "Café";
  if (
    amenity === "ice_cream" ||
    ["bakery", "confectionery", "chocolate"].includes(tags.shop)
  )
    return "Doces";
  if (amenity === "fast_food") return "Lanche";
  if (
    ["theatre", "cinema", "arts_centre"].includes(amenity) ||
    ["museum", "gallery"].includes(tags.tourism)
  )
    return "Cultura";
  if (tags.leisure || ["attraction", "viewpoint", "zoo"].includes(tags.tourism))
    return "Passeio";
  if (tags.shop === "mall") return "Compras";
  return "Outro";
}

export function addressForTags(tags: Record<string, string>) {
  const street = [tags["addr:street"], tags["addr:housenumber"]]
    .filter(Boolean)
    .join(", ");
  return [street, tags["addr:suburb"]].filter(Boolean).join(" - ");
}

export function parseOverpass(elements: OsmElement[]): Suggestion[] {
  const seen = new Set<string>();
  const result: Suggestion[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    if (!tags.name || latitude === undefined || longitude === undefined)
      continue;
    // Chains and duplicates mapped as both a node and a building show up once.
    const key = `${tags.name.toLowerCase()}|${latitude.toFixed(3)}|${longitude.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      osmId: `${element.type}/${element.id}`,
      name: tags.name,
      category: categoryForTags(tags),
      address: addressForTags(tags),
      latitude,
      longitude,
      cuisine: cuisineLabel(tags.cuisine),
      website:
        tags.website ||
        tags["contact:website"] ||
        tags["contact:instagram"] ||
        null,
    });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export async function loadSuggestions(force = false): Promise<Suggestion[]> {
  if (!force) {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as {
          savedAt: number;
          items: Suggestion[];
        };
        if (Date.now() - cached.savedAt < CACHE_MS && cached.items.length)
          return cached.items;
      }
    } catch {
      // Ignore a broken cache and fetch again.
    }
  }
  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...NATIVE_HEADERS,
    },
    body: `data=${encodeURIComponent(QUERY)}`,
  });
  if (!response.ok) throw new Error(`Overpass ${response.status}`);
  const json = (await response.json()) as { elements: OsmElement[] };
  const items = parseOverpass(json.elements ?? []);
  AsyncStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ savedAt: Date.now(), items }),
  ).catch(() => undefined);
  return items;
}

/** Finds coordinates for an address or place name, preferring results in the city. */
export async function geocode(
  query: string,
): Promise<{ latitude: number; longitude: number; label: string } | null> {
  const text = query.trim();
  if (!text) return null;
  const withCity = /prudente/i.test(text) ? text : `${text}, ${CITY.name}, SP`;
  const params = new URLSearchParams({
    q: withCity,
    format: "json",
    limit: "1",
    countrycodes: "br",
    viewbox: `${BOX.west},${BOX.north},${BOX.east},${BOX.south}`,
    "accept-language": "pt-BR",
  });
  const response = await fetch(`${NOMINATIM_URL}?${params.toString()}`, {
    headers: NATIVE_HEADERS,
  });
  if (!response.ok) return null;
  const results = (await response.json()) as {
    lat: string;
    lon: string;
    display_name: string;
  }[];
  const first = results[0];
  if (!first) return null;
  return {
    latitude: Number(first.lat),
    longitude: Number(first.lon),
    label: first.display_name,
  };
}

export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
