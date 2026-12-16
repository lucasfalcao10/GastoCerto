import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiCall, getMe } from "@/lib/_core/api";

export type PlaceStatus = "want" | "been";
export type Place = {
  id: string;
  name: string;
  address: string;
  category: string;
  status: PlaceStatus;
  /** Average price per person, in reais. */
  avgPrice: number | null;
  /** 1 to 5. */
  rating: number | null;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  visitedOn: string | null;
  osmId: string | null;
  createdAt: string;
};
export type PlaceDraft = Omit<Place, "id" | "createdAt">;
export type PlacesUser = { id: number; openId: string; name: string | null; email: string | null };

export const CATEGORIES = ["Restaurante", "Bar", "Café", "Doces", "Lanche", "Passeio", "Cultura", "Compras", "Outro"] as const;
export const CATEGORY_ICONS: Record<string, string> = {
  Restaurante: "restaurant-outline",
  Bar: "beer-outline",
  Café: "cafe-outline",
  Doces: "ice-cream-outline",
  Lanche: "fast-food-outline",
  Passeio: "leaf-outline",
  Cultura: "color-palette-outline",
  Compras: "bag-handle-outline",
  Outro: "location-outline",
};
/** Center of Presidente Prudente, SP. */
export const CITY = { name: "Presidente Prudente", latitude: -22.1256, longitude: -51.3889 };

const STORAGE_KEY = "nossosroles.places.v1";

type Sharing = { inviteCode: string; memberCount: number } | null;
type PlacesContextValue = {
  places: Place[];
  hydrated: boolean;
  user: PlacesUser | null;
  online: boolean;
  sharing: Sharing;
  addPlace: (draft: PlaceDraft) => void;
  updatePlace: (id: string, changes: Partial<PlaceDraft>) => void;
  deletePlace: (id: string) => void;
  joinWithCode: (code: string) => Promise<void>;
  refresh: () => Promise<void>;
};
type Snapshot = { inviteCode: string; memberCount: number; places: Place[] };

const PlacesContext = createContext<PlacesContextValue | null>(null);

function makeLocalId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
function toPayload(place: Partial<PlaceDraft>) {
  const { name, address, category, status, avgPrice, rating, notes, latitude, longitude, visitedOn, osmId } = place;
  return JSON.stringify({ name, address, category, status, avgPrice, rating, notes, latitude, longitude, visitedOn, osmId });
}

export function PlacesProvider({ children }: { children: ReactNode }) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<PlacesUser | null>(null);
  const [online, setOnline] = useState(false);
  const [sharing, setSharing] = useState<Sharing>(null);
  const onlineRef = useRef(false);

  const applySnapshot = useCallback((snapshot: Snapshot) => {
    setSharing({ inviteCode: snapshot.inviteCode, memberCount: snapshot.memberCount });
    setPlaces(snapshot.places);
  }, []);

  const refresh = useCallback(async () => {
    if (!onlineRef.current) return;
    applySnapshot(await apiCall<Snapshot>("/api/places"));
  }, [applySnapshot]);

  useEffect(() => {
    let active = true;
    (async () => {
      let local: Place[] = [];
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) local = JSON.parse(raw) as Place[];
        if (active) setPlaces(local);
      } catch {
        // The local copy is only a cache.
      }
      try {
        const me = await getMe();
        if (!active || !me) return;
        setUser(me as PlacesUser);
        // Places saved before signing in go up to the shared list once.
        const pending = local.filter((place) => place.id.startsWith("local-"));
        for (const place of pending) await apiCall("/api/places", { method: "POST", body: toPayload(place) });
        const snapshot = await apiCall<Snapshot>("/api/places");
        if (!active) return;
        applySnapshot(snapshot);
        onlineRef.current = true;
        setOnline(true);
      } catch {
        onlineRef.current = false;
        setOnline(false);
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [applySnapshot]);

  useEffect(() => {
    if (hydrated) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(places)).catch(() => undefined);
  }, [hydrated, places]);

  const value = useMemo<PlacesContextValue>(
    () => ({
      places,
      hydrated,
      user,
      online,
      sharing,
      refresh,
      addPlace: (draft) => {
        const temp: Place = { ...draft, id: makeLocalId(), createdAt: new Date().toISOString() };
        setPlaces((current) => [temp, ...current]);
        if (!onlineRef.current) return;
        apiCall<Place>("/api/places", { method: "POST", body: toPayload(draft) })
          .then((saved) => setPlaces((current) => current.map((place) => (place.id === temp.id ? saved : place))))
          .catch(() => undefined);
      },
      updatePlace: (id, changes) => {
        setPlaces((current) => current.map((place) => (place.id === id ? { ...place, ...changes } : place)));
        if (onlineRef.current && id.startsWith("server-")) apiCall(`/api/places/${id}`, { method: "PATCH", body: toPayload(changes) }).catch(() => undefined);
      },
      deletePlace: (id) => {
        setPlaces((current) => current.filter((place) => place.id !== id));
        if (onlineRef.current && id.startsWith("server-")) apiCall(`/api/places/${id}`, { method: "DELETE" }).catch(() => undefined);
      },
      joinWithCode: async (code) => {
        applySnapshot(await apiCall<Snapshot>("/api/places/join", { method: "POST", body: JSON.stringify({ code }) }));
      },
    }),
    [applySnapshot, hydrated, online, places, refresh, sharing, user],
  );
  return <PlacesContext.Provider value={value}>{children}</PlacesContext.Provider>;
}

export function usePlaces() {
  const value = useContext(PlacesContext);
  if (!value) throw new Error("usePlaces must be used inside PlacesProvider");
  return value;
}

export function emptyDraft(status: PlaceStatus = "want"): PlaceDraft {
  return { name: "", address: "", category: "Restaurante", status, avgPrice: null, rating: null, notes: "", latitude: null, longitude: null, visitedOn: null, osmId: null };
}
export function formatPrice(value: number | null) {
  if (value === null || value === undefined) return null;
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: value % 1 ? 2 : 0 });
}
export function formatDay(value: string | null) {
  if (!value) return null;
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(".", "");
}
export function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function parsePrice(text: string) {
  const clean = text.replace(/R\$\s?/g, "").replace(/\./g, "").replace(",", ".").trim();
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
