import { describe, expect, it } from "vitest";
import { toRowValues } from "../server/places";

describe("toRowValues", () => {
  it("converts the app payload into database columns", () => {
    expect(
      toRowValues({ name: "  Pizzaria  ", category: "Restaurante", status: "been", avgPrice: 54.9, rating: 4, latitude: -22.1256, longitude: -51.3889, visitedOn: "2026-12-16", notes: " boa " }),
    ).toEqual({ name: "Pizzaria", category: "Restaurante", status: "been", avgPriceCents: 5490, rating: 4, latitude: "-22.1256", longitude: "-51.3889", visitedOn: "2026-12-16", notes: "boa" });
  });

  it("keeps ratings between 1 and 5 and drops bad values", () => {
    expect(toRowValues({ rating: 9 }).rating).toBe(5);
    expect(toRowValues({ rating: 0 }).rating).toBe(1);
    expect(toRowValues({ rating: null }).rating).toBeNull();
    expect(toRowValues({ avgPrice: -3 }).avgPriceCents).toBeNull();
    expect(toRowValues({ latitude: 200 }).latitude).toBeNull();
    expect(toRowValues({ visitedOn: "ontem" }).visitedOn).toBeNull();
  });

  it("rejects an empty name and an unknown status", () => {
    expect(() => toRowValues({ name: "   " })).toThrow("NAME_REQUIRED");
    expect(() => toRowValues({ status: "maybe" as never })).toThrow("INVALID_STATUS");
  });

  it("only touches the fields that were sent", () => {
    expect(toRowValues({ status: "want" })).toEqual({ status: "want" });
  });
});
