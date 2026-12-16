import { randomBytes } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { placeListMembers, placeLists, places } from "../drizzle/schema";
import { getDb, getUserByOpenId } from "./db";

export const PLACE_STATUSES = ["want", "been"] as const;
export type PlaceStatus = (typeof PLACE_STATUSES)[number];

/** Shape the app sends and receives. Prices are in reais, coordinates are numbers. */
export type PlaceInput = {
  name: string;
  address?: string | null;
  category: string;
  status: PlaceStatus;
  avgPrice?: number | null;
  rating?: number | null;
  notes?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  visitedOn?: string | null;
  osmId?: string | null;
};

type PlaceRow = typeof places.$inferSelect;

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_UNAVAILABLE");
  return db;
}

async function getUserId(openId: string) {
  const user = await getUserByOpenId(openId);
  if (!user?.id) throw new Error("USER_NOT_FOUND");
  return user.id;
}

function makeInviteCode() {
  // No 0/O/1/I so the code is easy to read aloud.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(6), (byte) => alphabet[byte % alphabet.length]).join("");
}

/** Returns the list the user belongs to, creating a fresh one on first use. */
async function getOrCreateList(userId: number) {
  const db = await requireDb();
  const membership = await db.select().from(placeListMembers).where(eq(placeListMembers.userId, userId)).limit(1);
  if (membership[0]) {
    const list = await db.select().from(placeLists).where(eq(placeLists.id, membership[0].listId)).limit(1);
    if (list[0]) return list[0];
  }
  const inviteCode = makeInviteCode();
  const created = await db.insert(placeLists).values({ inviteCode }).$returningId();
  const listId = created[0]!.id;
  if (membership[0]) await db.update(placeListMembers).set({ listId }).where(eq(placeListMembers.id, membership[0].id));
  else await db.insert(placeListMembers).values({ listId, userId });
  return { id: listId, inviteCode, createdAt: new Date() };
}

function toNumberOrNull(value: string | null) {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toClientPlace(row: PlaceRow) {
  return {
    id: `server-${row.id}`,
    name: row.name,
    address: row.address ?? "",
    category: row.category,
    status: row.status,
    avgPrice: row.avgPriceCents === null ? null : row.avgPriceCents / 100,
    rating: row.rating,
    notes: row.notes ?? "",
    latitude: toNumberOrNull(row.latitude),
    longitude: toNumberOrNull(row.longitude),
    visitedOn: row.visitedOn,
    osmId: row.osmId,
    createdAt: row.createdAt.toISOString(),
  };
}

function clampRating(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const rating = Math.round(Number(value));
  if (!Number.isFinite(rating)) return null;
  return Math.min(5, Math.max(1, rating));
}

function optionalText(value: unknown, max: number) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text.slice(0, max) : null;
}

function optionalCoordinate(value: unknown, limit: number) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Math.abs(parsed) > limit) return null;
  return String(parsed);
}

/** Validates a full or partial payload into database columns. Unknown keys are ignored. */
export function toRowValues(input: Partial<PlaceInput>) {
  const values: Partial<typeof places.$inferInsert> = {};
  if (input.name !== undefined) {
    const name = String(input.name).trim().slice(0, 160);
    if (!name) throw new Error("NAME_REQUIRED");
    values.name = name;
  }
  if (input.address !== undefined) values.address = optionalText(input.address, 255);
  if (input.category !== undefined) values.category = String(input.category).trim().slice(0, 40) || "Outro";
  if (input.status !== undefined) {
    if (!PLACE_STATUSES.includes(input.status)) throw new Error("INVALID_STATUS");
    values.status = input.status;
  }
  if (input.avgPrice !== undefined) {
    const price = input.avgPrice === null ? null : Number(input.avgPrice);
    values.avgPriceCents = price === null || !Number.isFinite(price) || price < 0 ? null : Math.round(price * 100);
  }
  if (input.rating !== undefined) values.rating = clampRating(input.rating);
  if (input.notes !== undefined) values.notes = optionalText(input.notes, 2000);
  if (input.latitude !== undefined) values.latitude = optionalCoordinate(input.latitude, 90);
  if (input.longitude !== undefined) values.longitude = optionalCoordinate(input.longitude, 180);
  if (input.visitedOn !== undefined) values.visitedOn = input.visitedOn && /^\d{4}-\d{2}-\d{2}$/.test(input.visitedOn) ? input.visitedOn : null;
  if (input.osmId !== undefined) values.osmId = optionalText(input.osmId, 40);
  return values;
}

export async function getPlacesSnapshot(openId: string) {
  const db = await requireDb();
  const userId = await getUserId(openId);
  const list = await getOrCreateList(userId);
  const [rows, members] = await Promise.all([
    db.select().from(places).where(eq(places.listId, list.id)).orderBy(desc(places.createdAt)),
    db.select().from(placeListMembers).where(eq(placeListMembers.listId, list.id)),
  ]);
  return { inviteCode: list.inviteCode, memberCount: members.length, places: rows.map(toClientPlace) };
}

export async function createPlace(openId: string, input: PlaceInput) {
  const db = await requireDb();
  const userId = await getUserId(openId);
  const list = await getOrCreateList(userId);
  const values = toRowValues({ ...input, category: input.category ?? "Outro", status: input.status ?? "want" });
  if (!values.name) throw new Error("NAME_REQUIRED");
  const result = await db.insert(places).values({ ...values, name: values.name, category: values.category ?? "Outro", listId: list.id, createdByUserId: userId }).$returningId();
  const rows = await db.select().from(places).where(eq(places.id, result[0]!.id)).limit(1);
  if (!rows[0]) throw new Error("PLACE_CREATE_FAILED");
  return toClientPlace(rows[0]);
}

function parseServerId(id: string) {
  const parsed = Number(id.replace(/^server-/, ""));
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error("INVALID_PLACE_ID");
  return parsed;
}

export async function updatePlace(openId: string, id: string, input: Partial<PlaceInput>) {
  const db = await requireDb();
  const list = await getOrCreateList(await getUserId(openId));
  const where = and(eq(places.id, parseServerId(id)), eq(places.listId, list.id));
  const values = toRowValues(input);
  if (Object.keys(values).length) await db.update(places).set(values).where(where);
  const rows = await db.select().from(places).where(where).limit(1);
  return rows[0] ? toClientPlace(rows[0]) : null;
}

export async function deletePlace(openId: string, id: string) {
  const db = await requireDb();
  const list = await getOrCreateList(await getUserId(openId));
  await db.delete(places).where(and(eq(places.id, parseServerId(id)), eq(places.listId, list.id)));
  return { success: true };
}

/**
 * Moves the user into the list that owns the invite code. Places the user had
 * saved alone come along, so nothing is lost when the couple links up.
 */
export async function joinList(openId: string, rawCode: string) {
  const db = await requireDb();
  const userId = await getUserId(openId);
  const code = String(rawCode || "").trim().toUpperCase();
  const target = await db.select().from(placeLists).where(eq(placeLists.inviteCode, code)).limit(1);
  if (!target[0]) throw new Error("INVITE_NOT_FOUND");
  const current = await getOrCreateList(userId);
  if (current.id !== target[0].id) {
    const others = await db.select().from(placeListMembers).where(eq(placeListMembers.listId, current.id));
    const alone = others.every((member) => member.userId === userId);
    await db.update(placeListMembers).set({ listId: target[0].id }).where(eq(placeListMembers.userId, userId));
    // Someone else still uses the old list: leave its places with them.
    if (alone) {
      await db.update(places).set({ listId: target[0].id }).where(eq(places.listId, current.id));
      await db.delete(placeLists).where(eq(placeLists.id, current.id));
    }
  }
  return getPlacesSnapshot(openId);
}
