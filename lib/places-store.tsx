import AsyncStorage from "@react-native-async-storage/async-storage";
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as firebaseSignOut } from "firebase/auth";
import { arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch, type Firestore } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { authOnSameSite, cloudConfigured, getFirebase } from "@/lib/firebase";

export type PlaceStatus = "want" | "been";
/** One outing to a place, kept in the couple's diary. */
export type Visit = {
  id: string;
  date: string;
  comment: string;
  /** Spent per person, in reais. */
  spent: number | null;
  /** What the two spent together, in reais. Older visits only have `spent`. */
  total?: number | null;
  /** Rating from 1 to 5 by member id. */
  ratings: Record<string, number>;
  photoIds: string[];
  createdBy: string;
};
export type Place = {
  id: string;
  name: string;
  address: string;
  category: string;
  status: PlaceStatus;
  /** Average price per person, in reais. */
  avgPrice: number | null;
  /** Couple average from `ratings`, 1 to 5 with one decimal. */
  rating: number | null;
  /** Latest rating from each person, by member id. */
  ratings: Record<string, number>;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  visitedOn: string | null;
  osmId: string | null;
  visits: Visit[];
  /** The couple's own labels, such as "date" or "barato". */
  tags: string[];
  /** Details the couple filled in themselves; they win over OpenStreetMap's. */
  phone?: string;
  instagram?: string;
  website?: string;
  /** Free text, e.g. "Ter a dom, 18h às 23h". */
  hours?: string;
  /** A photo they chose for the place, kept like the diary photos. */
  coverPhotoId?: string | null;
  createdAt: string;
};
export type PlaceDraft = Omit<Place, "id" | "createdAt" | "rating" | "ratings" | "visits" | "tags"> & { ratings?: Record<string, number>; visits?: Visit[]; tags?: string[] };
export type Member = { id: string; name: string; photoURL: string | null };
export type VisitDraft = Omit<Visit, "id" | "photoIds" | "createdBy">;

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
// Prefixed so they sit apart from other apps' data in the same Firebase project.
const USERS = "roles_users";
const LISTS = "roles_lists";
const INVITES = "roles_invites";
const PHOTO_KEY = "nossosroles.photo.";
const UNDO_MS = 7000;
const LOCAL_MEMBER: Member = { id: "me", name: "Você", photoURL: null };

type PlacesContextValue = {
  places: Place[];
  hydrated: boolean;
  /** "cloud" when signed in and sharing through Firebase, "local" otherwise. */
  mode: "local" | "cloud";
  cloudAvailable: boolean;
  user: Member | null;
  members: Member[];
  me: string;
  inviteCode: string | null;
  signIn: () => Promise<void>;
  /** Came back from a Google sign-in page that failed. */
  loginFailed: boolean;
  clearLoginFailed: () => void;
  signOut: () => Promise<void>;
  joinWithCode: (code: string) => Promise<void>;
  addPlace: (draft: PlaceDraft) => string;
  updatePlace: (id: string, changes: Partial<PlaceDraft>) => void;
  deletePlace: (id: string) => void;
  /** The place removed in the last few seconds, which can still be brought back. */
  lastRemoved: Place | null;
  undoRemove: () => void;
  addVisit: (placeId: string, visit: VisitDraft, photos: string[]) => Promise<void>;
  /** Saves (or with null, removes) the place's own photo. */
  setCoverPhoto: (placeId: string, data: string | null) => Promise<void>;
  deleteVisit: (placeId: string, visitId: string) => void;
  getPhoto: (photoId: string) => Promise<string | null>;
};

const PlacesContext = createContext<PlacesContextValue | null>(null);

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function averageRating(ratings: Record<string, number>) {
  const values = Object.values(ratings).filter((value) => value >= 1);
  if (!values.length) return null;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

/** Fills fields that older saved places don't have. */
export function normalizePlace(raw: Partial<Place> & { id: string }): Place {
  const ratings = raw.ratings && Object.keys(raw.ratings).length ? raw.ratings : raw.rating ? { me: Math.round(raw.rating) } : {};
  return {
    name: "",
    address: "",
    category: "Outro",
    status: "want",
    avgPrice: null,
    notes: "",
    latitude: null,
    longitude: null,
    visitedOn: null,
    osmId: null,
    createdAt: new Date().toISOString(),
    ...raw,
    ratings,
    rating: averageRating(ratings),
    visits: raw.visits ?? [],
    tags: raw.tags ?? [],
  };
}

/** Tags offered before the couple has made their own. */
export const SUGGESTED_TAGS = ["date", "barato", "aniversário", "com amigos", "especial", "fim de semana"];

/** Every tag in use, most used first, followed by the suggestions not used yet. */
export function allTags(places: Place[]) {
  const counts = new Map<string, number>();
  places.forEach((place) => place.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)));
  const used = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR")).map(([tag]) => tag);
  return [...used, ...SUGGESTED_TAGS.filter((tag) => !counts.has(tag))];
}
export function cleanTag(text: string) {
  return text.trim().replace(/^#/, "").replace(/\s+/g, " ").toLowerCase().slice(0, 24);
}

/** What the two spent on a visit; older visits saved only the amount per person. */
export function visitTotal(visit: Visit) {
  if (visit.total !== undefined && visit.total !== null) return visit.total;
  return visit.spent === null ? null : visit.spent * 2;
}

function toStored(place: Place) {
  // `rating` is derived; Firestore refuses `undefined`, so drop it and keep nulls.
  const { rating: _rating, id: _id, ...rest } = place;
  return JSON.parse(JSON.stringify(rest)) as Omit<Place, "id" | "rating">;
}

function makeInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

/** Applies a new visit to a place: its ratings, price, date and status. */
function withVisit(place: Place, visit: Visit): Place {
  const visits = [...place.visits.filter((item) => item.id !== visit.id), visit].sort((a, b) => b.date.localeCompare(a.date));
  return recompute({ ...place, visits, status: "been" });
}
function recompute(place: Place): Place {
  if (!place.visits.length) return { ...place, rating: averageRating(place.ratings) };
  // Each person's latest rating counts; the price is the average of what was spent.
  const ratings: Record<string, number> = { ...place.ratings };
  for (const visit of [...place.visits].reverse()) Object.assign(ratings, visit.ratings);
  const spent = place.visits.map((visit) => visit.spent).filter((value): value is number => value !== null);
  return {
    ...place,
    ratings,
    rating: averageRating(ratings),
    avgPrice: spent.length ? Math.round((spent.reduce((sum, value) => sum + value, 0) / spent.length) * 100) / 100 : place.avgPrice,
    visitedOn: place.visits[0].date,
  };
}

type Cloud = { db: Firestore; uid: string; listId: string };

export function PlacesProvider({ children }: { children: ReactNode }) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<Member | null>(null);
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [members, setMembers] = useState<Member[]>([LOCAL_MEMBER]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [loginFailed, setLoginFailed] = useState(false);
  const localPlaces = useRef<Place[]>([]);
  const photoCache = useRef(new Map<string, string>());
  const cloudRef = useRef<Cloud | null>(null);
  // Photos of a removed place wait a few seconds, so "Desfazer" can bring everything back.
  const [lastRemoved, setLastRemoved] = useState<Place | null>(null);
  const pendingRemoval = useRef<{ place: Place; timer: ReturnType<typeof setTimeout>; finish: () => void } | null>(null);
  useEffect(() => {
    cloudRef.current = cloud;
  }, [cloud]);

  // Local copy first, so the app opens instantly and works without an account.
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const saved = (JSON.parse(raw) as Place[]).map(normalizePlace);
        localPlaces.current = saved;
        setPlaces(saved);
      })
      .catch(() => undefined)
      .finally(() => active && setHydrated(true));
    return () => {
      active = false;
    };
  }, []);

  // Signed in: find or create the couple's list, then follow it live.
  useEffect(() => {
    const firebase = getFirebase();
    if (!firebase) return;
    const { auth, db } = firebase;
    getRedirectResult(auth).catch(() => setLoginFailed(true));
    let stopList: (() => void) | null = null;
    let stopPlaces: (() => void) | null = null;
    const stopAuth = onAuthStateChanged(auth, async (account) => {
      stopList?.();
      stopPlaces?.();
      if (!account) {
        setUser(null);
        setCloud(null);
        setMembers([LOCAL_MEMBER]);
        setInviteCode(null);
        setPlaces(localPlaces.current);
        return;
      }
      const me: Member = { id: account.uid, name: account.displayName?.split(" ")[0] || "Você", photoURL: account.photoURL };
      setUser(me);
      const listId = await ensureList(db, me, localPlaces.current);
      setCloud({ db, uid: me.id, listId });
      stopList = onSnapshot(doc(db, LISTS, listId), (snap) => {
        const data = snap.data();
        if (!data) return;
        setInviteCode(data.inviteCode ?? null);
        const info = (data.memberInfo ?? {}) as Record<string, { name: string; photoURL: string | null }>;
        setMembers((data.members as string[]).map((id) => ({ id, name: info[id]?.name ?? "Alguém", photoURL: info[id]?.photoURL ?? null })));
      });
      stopPlaces = onSnapshot(collection(db, LISTS, listId, "places"), (snap) => {
        setPlaces(snap.docs.map((item) => normalizePlace({ ...(item.data() as Partial<Place>), id: item.id })));
      });
    });
    return () => {
      stopAuth();
      stopList?.();
      stopPlaces?.();
    };
  }, []);

  useEffect(() => {
    if (!hydrated || cloud) return;
    localPlaces.current = places;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(places)).catch(() => undefined);
  }, [cloud, hydrated, places]);

  const writePlace = useCallback((place: Place) => {
    const current = cloudRef.current;
    if (current) setDoc(doc(current.db, LISTS, current.listId, "places", place.id), toStored(place)).catch(() => undefined);
  }, []);

  const savePhoto = useCallback(async (photoId: string, data: string, placeId: string) => {
    photoCache.current.set(photoId, data);
    const current = cloudRef.current;
    // Firestore keeps the write offline and sends it later, so don't wait for the server.
    if (current) setDoc(doc(current.db, LISTS, current.listId, "photos", photoId), { data, placeId, createdBy: current.uid, createdAt: new Date().toISOString() }).catch(() => undefined);
    else await AsyncStorage.setItem(PHOTO_KEY + photoId, data);
  }, []);

  const value = useMemo<PlacesContextValue>(() => {
    const me = cloud?.uid ?? LOCAL_MEMBER.id;
    const mutate = (id: string, change: (place: Place) => Place) => {
      setPlaces((current) =>
        current.map((place) => {
          if (place.id !== id) return place;
          const next = change(place);
          writePlace(next);
          return next;
        }),
      );
    };
    return {
      places,
      hydrated,
      mode: cloud ? "cloud" : "local",
      cloudAvailable: cloudConfigured && Platform.OS === "web",
      user,
      members,
      me,
      inviteCode,
      signIn: async () => {
        const firebase = getFirebase();
        if (!firebase) throw new Error("CLOUD_UNAVAILABLE");
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        // On the app's own domain a full-page redirect works everywhere, phones included.
        if (authOnSameSite) return signInWithRedirect(firebase.auth, provider);
        try {
          await signInWithPopup(firebase.auth, provider);
        } catch (error) {
          const code = (error as { code?: string }).code ?? "";
          if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") return signInWithRedirect(firebase.auth, provider);
          if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
          throw error;
        }
      },
      loginFailed,
      clearLoginFailed: () => setLoginFailed(false),
      signOut: async () => {
        const firebase = getFirebase();
        if (firebase) await firebaseSignOut(firebase.auth);
      },
      joinWithCode: async (rawCode) => {
        if (!cloud) throw new Error("NOT_SIGNED_IN");
        await joinList(cloud, rawCode, user!);
        // The auth listener picks the new list up on the next sign-in; switch now.
        const listId = (await getDoc(doc(cloud.db, USERS, cloud.uid))).data()?.listId as string;
        if (listId && listId !== cloud.listId) window.location.reload();
      },
      addPlace: (draft) => {
        const ratings = draft.ratings ?? {};
        const place = normalizePlace({ ...draft, ratings, id: makeId("p"), createdAt: new Date().toISOString() });
        setPlaces((current) => [place, ...current]);
        writePlace(place);
        return place.id;
      },
      updatePlace: (id, changes) => mutate(id, (place) => recompute({ ...place, ...changes, ratings: changes.ratings ?? place.ratings, visits: changes.visits ?? place.visits })),
      deletePlace: (id) => {
        const target = places.find((place) => place.id === id);
        if (!target) return;
        setPlaces((current) => current.filter((place) => place.id !== id));
        if (cloud) deleteDoc(doc(cloud.db, LISTS, cloud.listId, "places", id)).catch(() => undefined);
        const photoIds = [...target.visits.flatMap((visit) => visit.photoIds), ...(target.coverPhotoId ? [target.coverPhotoId] : [])];
        const dropPhotos = () => {
          if (cloud) photoIds.forEach((photoId) => deleteDoc(doc(cloud.db, LISTS, cloud.listId, "photos", photoId)).catch(() => undefined));
          else photoIds.forEach((photoId) => AsyncStorage.removeItem(PHOTO_KEY + photoId).catch(() => undefined));
        };
        // An earlier removal can no longer be undone: finish it now.
        if (pendingRemoval.current) {
          clearTimeout(pendingRemoval.current.timer);
          pendingRemoval.current.finish();
        }
        const finish = () => {
          dropPhotos();
          if (pendingRemoval.current?.place.id === id) pendingRemoval.current = null;
          setLastRemoved((current) => (current?.id === id ? null : current));
        };
        pendingRemoval.current = { place: target, timer: setTimeout(finish, UNDO_MS), finish };
        setLastRemoved(target);
      },
      lastRemoved,
      undoRemove: () => {
        const pending = pendingRemoval.current;
        if (!pending) return;
        clearTimeout(pending.timer);
        pendingRemoval.current = null;
        setLastRemoved(null);
        setPlaces((current) => (current.some((place) => place.id === pending.place.id) ? current : [pending.place, ...current]));
        writePlace(pending.place);
      },
      setCoverPhoto: async (placeId, data) => {
        const old = places.find((place) => place.id === placeId)?.coverPhotoId;
        let photoId: string | null = null;
        if (data) {
          photoId = makeId("ph");
          await savePhoto(photoId, data, placeId);
        }
        mutate(placeId, (place) => ({ ...place, coverPhotoId: photoId }));
        if (old) {
          photoCache.current.delete(old);
          if (cloud) deleteDoc(doc(cloud.db, LISTS, cloud.listId, "photos", old)).catch(() => undefined);
          else AsyncStorage.removeItem(PHOTO_KEY + old).catch(() => undefined);
        }
      },
      addVisit: async (placeId, draft, photos) => {
        const photoIds = photos.map(() => makeId("ph"));
        const visit: Visit = { ...draft, id: makeId("v"), photoIds, createdBy: me };
        // Photos first, so the diary never points at a photo that isn't saved.
        await Promise.all(photos.map((data, index) => savePhoto(photoIds[index], data, placeId)));
        mutate(placeId, (place) => withVisit(place, visit));
      },
      deleteVisit: (placeId, visitId) => {
        const target = places.find((place) => place.id === placeId)?.visits.find((visit) => visit.id === visitId);
        mutate(placeId, (place) => recompute({ ...place, visits: place.visits.filter((visit) => visit.id !== visitId) }));
        target?.photoIds.forEach((photoId) => {
          photoCache.current.delete(photoId);
          if (cloud) deleteDoc(doc(cloud.db, LISTS, cloud.listId, "photos", photoId)).catch(() => undefined);
          else AsyncStorage.removeItem(PHOTO_KEY + photoId).catch(() => undefined);
        });
      },
      getPhoto: async (photoId) => {
        const cached = photoCache.current.get(photoId);
        if (cached) return cached;
        let data: string | null = null;
        try {
          if (cloud) data = ((await getDoc(doc(cloud.db, LISTS, cloud.listId, "photos", photoId))).data()?.data as string) ?? null;
          else data = await AsyncStorage.getItem(PHOTO_KEY + photoId);
        } catch {
          data = null;
        }
        if (data) photoCache.current.set(photoId, data);
        return data;
      },
    };
  }, [cloud, hydrated, inviteCode, lastRemoved, loginFailed, members, places, savePhoto, user, writePlace]);
  return <PlacesContext.Provider value={value}>{children}</PlacesContext.Provider>;
}

/** Returns the user's list id, creating a list (with the places saved on this device) the first time. */
async function ensureList(db: Firestore, me: Member, local: Place[]) {
  const userRef = doc(db, USERS, me.id);
  const existing = (await getDoc(userRef)).data()?.listId as string | undefined;
  if (existing) {
    const list = await getDoc(doc(db, LISTS, existing)).catch(() => null);
    if (list?.exists()) {
      await updateDoc(doc(db, LISTS, existing), { [`memberInfo.${me.id}`]: { name: me.name, photoURL: me.photoURL } }).catch(() => undefined);
      return existing;
    }
  }
  const listRef = doc(collection(db, LISTS));
  const inviteCode = makeInviteCode();
  await setDoc(listRef, { members: [me.id], memberInfo: { [me.id]: { name: me.name, photoURL: me.photoURL } }, inviteCode, createdAt: new Date().toISOString() });
  await setDoc(doc(db, INVITES, inviteCode), { listId: listRef.id });
  await setDoc(userRef, { listId: listRef.id, name: me.name }, { merge: true });
  // Bring along what was saved before signing in. Ratings made as "me" become this person's.
  if (local.length) {
    const batch = writeBatch(db);
    for (const place of local) {
      const remap = (ratings: Record<string, number>) => Object.fromEntries(Object.entries(ratings).map(([key, value]) => [key === "me" ? me.id : key, value]));
      const moved = normalizePlace({ ...place, ratings: remap(place.ratings), visits: place.visits.map((visit) => ({ ...visit, ratings: remap(visit.ratings), createdBy: visit.createdBy === "me" ? me.id : visit.createdBy })) });
      batch.set(doc(db, LISTS, listRef.id, "places", place.id), toStored(moved));
    }
    await batch.commit();
    for (const place of local) {
      for (const photoId of [...place.visits.flatMap((visit) => visit.photoIds), ...(place.coverPhotoId ? [place.coverPhotoId] : [])]) {
        const data = await AsyncStorage.getItem(PHOTO_KEY + photoId);
        if (data) await setDoc(doc(db, LISTS, listRef.id, "photos", photoId), { data, placeId: place.id, createdBy: me.id, createdAt: new Date().toISOString() });
      }
    }
  }
  return listRef.id;
}

/** Joins the list behind an invite code, bringing this person's places along if they were alone. */
async function joinList(cloud: Cloud, rawCode: string, me: Member) {
  const code = rawCode.trim().toUpperCase();
  const invite = await getDoc(doc(cloud.db, INVITES, code));
  const targetId = invite.data()?.listId as string | undefined;
  if (!targetId) throw new Error("INVITE_NOT_FOUND");
  if (targetId === cloud.listId) return;
  await updateDoc(doc(cloud.db, LISTS, targetId), { members: arrayUnion(cloud.uid), [`memberInfo.${cloud.uid}`]: { name: me.name, photoURL: me.photoURL }, joinCode: code });
  const oldPlaces = await getDocs(collection(cloud.db, LISTS, cloud.listId, "places"));
  const oldPhotos = await getDocs(collection(cloud.db, LISTS, cloud.listId, "photos"));
  for (const item of oldPlaces.docs) await setDoc(doc(cloud.db, LISTS, targetId, "places", item.id), item.data());
  for (const item of oldPhotos.docs) await setDoc(doc(cloud.db, LISTS, targetId, "photos", item.id), item.data());
  await setDoc(doc(cloud.db, USERS, cloud.uid), { listId: targetId }, { merge: true });
  // Clean up the old list, which only this person used.
  for (const item of [...oldPlaces.docs, ...oldPhotos.docs]) await deleteDoc(item.ref).catch(() => undefined);
  const old = (await getDoc(doc(cloud.db, LISTS, cloud.listId))).data();
  if (old?.inviteCode) await deleteDoc(doc(cloud.db, INVITES, old.inviteCode)).catch(() => undefined);
  await deleteDoc(doc(cloud.db, LISTS, cloud.listId)).catch(() => undefined);
}

export function usePlaces() {
  const value = useContext(PlacesContext);
  if (!value) throw new Error("usePlaces must be used inside PlacesProvider");
  return value;
}

export function emptyDraft(status: PlaceStatus = "want"): PlaceDraft {
  return { name: "", address: "", category: "Restaurante", status, avgPrice: null, notes: "", latitude: null, longitude: null, visitedOn: null, osmId: null };
}
export function formatPrice(value: number | null) {
  if (value === null || value === undefined) return null;
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: value % 1 ? 2 : 0 });
}
export function formatRating(value: number | null) {
  return value === null ? "—" : value.toFixed(1).replace(".", ",");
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
/** "dd/mm/aaaa" to "aaaa-mm-dd", or null when it isn't a real date. */
export function parseDay(text: string) {
  const match = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [, d, m, y] = match;
  const key = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const date = new Date(`${key}T12:00:00`);
  return Number.isNaN(date.getTime()) || date.getDate() !== Number(d) ? null : key;
}
export function dayText(key: string) {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}
