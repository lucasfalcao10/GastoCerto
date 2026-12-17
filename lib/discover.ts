import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import overpassQuery from "@/lib/overpass-query.json";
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
  instagram: string | null;
  phone: string | null;
  /** Raw OpenStreetMap opening_hours, e.g. "Mo-Fr 11:00-15:00". */
  openingHours: string | null;
  description: string | null;
  /** Short labels such as "Delivery" or "Mesas ao ar livre". */
  features: string[];
  /** Links to free photos and text: "pt:Title", "Q123", a Commons file or an image URL. */
  wikipedia?: string | null;
  wikidata?: string | null;
  image?: string | null;
};

// The main Overpass server is often busy; these community mirrors are tried next.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
/** Snapshot of the same query, saved at each publish by scripts/fetch-overpass.mjs. */
const SNAPSHOT_URL = `${Constants.expoConfig?.experiments?.baseUrl ?? ""}/overpass-prudente.json`;
const TRY_MS = 20000;
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const CACHE_KEY = "nossosroles.suggestions.v3";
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

const QUERY = overpassQuery.query;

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

function instagramUrl(raw: string | undefined) {
  if (!raw) return null;
  const value = raw.trim();
  if (/^https?:\/\//.test(value)) return value;
  return `https://www.instagram.com/${value.replace(/^@/, "")}`;
}

const FEATURES: [string, (tags: Record<string, string>) => boolean][] = [
  ["Delivery", (tags) => tags.delivery === "yes"],
  [
    "Para viagem",
    (tags) => tags.takeaway === "yes" || tags.takeaway === "only",
  ],
  ["Mesas ao ar livre", (tags) => tags.outdoor_seating === "yes"],
  ["Acessível", (tags) => tags.wheelchair === "yes"],
  [
    "Wi-Fi",
    (tags) => tags.internet_access === "wlan" || tags.internet_access === "yes",
  ],
  ["Estacionamento", (tags) => !!tags.parking || tags["parking:fee"] === "no"],
  ["Ar-condicionado", (tags) => tags.air_conditioning === "yes"],
  [
    "Opção vegetariana",
    (tags) =>
      tags["diet:vegetarian"] === "yes" || tags["diet:vegetarian"] === "only",
  ],
  [
    "Opção vegana",
    (tags) => tags["diet:vegan"] === "yes" || tags["diet:vegan"] === "only",
  ],
  [
    "Aceita cartão",
    (tags) =>
      tags["payment:cards"] === "yes" || tags["payment:credit_cards"] === "yes",
  ],
  ["Pix", (tags) => tags["payment:pix"] === "yes"],
  ["Pet friendly", (tags) => tags.dog === "yes"],
];
function featuresForTags(tags: Record<string, string>) {
  return FEATURES.filter(([, test]) => test(tags)).map(([label]) => label);
}

const DAYS: Record<string, string> = {
  Mo: "Seg",
  Tu: "Ter",
  We: "Qua",
  Th: "Qui",
  Fr: "Sex",
  Sa: "Sáb",
  Su: "Dom",
  PH: "Feriados",
};
/** Turns "Mo-Fr 11:00-15:00; Sa off" into readable Portuguese lines. */
export function openingHoursLines(raw: string | null) {
  if (!raw) return [];
  if (raw.trim() === "24/7") return ["Aberto 24 horas"];
  return raw
    .split(";")
    .map((part) =>
      part
        .trim()
        .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (day) => DAYS[day])
        .replace(/-(?=(Seg|Ter|Qua|Qui|Sex|Sáb|Dom))/g, " a ")
        .replace(/\boff\b|\bclosed\b/g, "fechado")
        .replace(/,(?=\S)/g, ", "),
    )
    .filter(Boolean);
}

/** Finds the saved OpenStreetMap info for a place added from Descobrir. */
export async function findSuggestion(osmId: string | null) {
  if (!osmId) return null;
  try {
    const items = await loadSuggestions();
    return items.find((item) => item.osmId === osmId) ?? null;
  } catch {
    return null;
  }
}

/** Opens the place's Google Maps page, which has photos, reviews and often the menu. */
export function googleMapsUrl(place: {
  name: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}) {
  const query = [place.name, place.address, CITY.name]
    .filter(Boolean)
    .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function directionsUrl(place: {
  latitude: number | null;
  longitude: number | null;
  name: string;
}) {
  return place.latitude !== null && place.longitude !== null
    ? `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`
    : googleMapsUrl(place);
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
      website: tags.website || tags["contact:website"] || null,
      instagram: instagramUrl(tags["contact:instagram"] || tags.instagram),
      phone:
        tags.phone ||
        tags["contact:phone"] ||
        tags["contact:mobile"] ||
        tags["contact:whatsapp"] ||
        null,
      openingHours: tags.opening_hours || null,
      description: tags["description:pt"] || tags.description || null,
      features: featuresForTags(tags),
      wikipedia: tags.wikipedia || null,
      wikidata: tags.wikidata || null,
      image: tags.image || tags.wikimedia_commons || null,
    });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

async function fetchJson(url: string, init: RequestInit = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TRY_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as { elements?: OsmElement[] };
  } finally {
    clearTimeout(timer);
  }
}

/** Asks the Overpass servers one after the other, each with a time limit. */
async function fetchLive() {
  for (const url of OVERPASS_URLS) {
    try {
      const json = await fetchJson(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", ...NATIVE_HEADERS },
        body: `data=${encodeURIComponent(QUERY)}`,
      });
      if (json.elements?.length) return json.elements;
    } catch {
      // Busy or offline: try the next server.
    }
  }
  return null;
}

async function fetchSnapshot() {
  if (Platform.OS !== "web") return null;
  try {
    const json = await fetchJson(SNAPSHOT_URL);
    return json.elements?.length ? json.elements : null;
  } catch {
    return null;
  }
}

/**
 * Places to suggest: from this device's copy while it is recent, then from
 * the snapshot published with the app, and only then live from Overpass.
 * "Atualizar" (force) goes live first.
 */
export async function loadSuggestions(force = false): Promise<Suggestion[]> {
  let cached: { savedAt: number; items: Suggestion[] } | null = null;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) cached = JSON.parse(raw);
  } catch {
    // Ignore a broken cache and fetch again.
  }
  if (!force && cached?.items.length && Date.now() - cached.savedAt < CACHE_MS) return cached.items;
  const elements = force ? ((await fetchLive()) ?? (await fetchSnapshot())) : ((await fetchSnapshot()) ?? (await fetchLive()));
  if (!elements) {
    // Nothing reachable: an old copy is better than an empty screen.
    if (cached?.items.length) return cached.items;
    throw new Error("OVERPASS_UNAVAILABLE");
  }
  const items = parseOverpass(elements);
  AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), items })).catch(() => undefined);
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

const REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const ADDRESS_KEY = "nossosroles.address.";
// Nominatim allows one request per second; queue them so a quick scroll never breaks that.
let reverseQueue: Promise<unknown> = Promise.resolve();

type NominatimAddress = {
  road?: string;
  pedestrian?: string;
  house_number?: string;
  suburb?: string;
  neighbourhood?: string;
  city_district?: string;
  quarter?: string;
};

/** "Rua X, 123 - Bairro" from Nominatim's address parts. */
export function formatReverseAddress(address: NominatimAddress, displayName = "") {
  const street = address.road || address.pedestrian;
  const area = address.suburb || address.neighbourhood || address.quarter || address.city_district;
  if (street) return [street + (address.house_number ? `, ${address.house_number}` : ""), area].filter(Boolean).join(" - ");
  return displayName.split(",").slice(0, 2).join(",").trim();
}

/** The street and neighbourhood at a point on the map, kept on the device once found. */
export async function reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
  const key = `${ADDRESS_KEY}${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const saved = await AsyncStorage.getItem(key).catch(() => null);
  if (saved) return saved;
  const run = reverseQueue.then(async () => {
    const params = new URLSearchParams({
      lat: String(latitude),
      lon: String(longitude),
      format: "jsonv2",
      zoom: "18",
      addressdetails: "1",
      "accept-language": "pt-BR",
    });
    const response = await fetch(`${REVERSE_URL}?${params.toString()}`, { headers: NATIVE_HEADERS });
    if (!response.ok) return null;
    const data = (await response.json()) as { address?: NominatimAddress; display_name?: string };
    return data.address ? formatReverseAddress(data.address, data.display_name) || null : null;
  });
  reverseQueue = run.catch(() => null).then(() => new Promise((resolve) => setTimeout(resolve, 1100)));
  const found = await run.catch(() => null);
  if (found) AsyncStorage.setItem(key, found).catch(() => undefined);
  return found;
}
