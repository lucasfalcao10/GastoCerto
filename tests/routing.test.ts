import { describe, expect, it } from "vitest";
import { formatDistance, formatDuration, stepText } from "../lib/routing";

describe("routing text", () => {
  it("formats distance and time in Portuguese", () => {
    expect(formatDistance(430)).toBe("430 m");
    expect(formatDistance(2350)).toBe("2,4 km");
    expect(formatDistance(23500)).toBe("24 km");
    expect(formatDuration(420)).toBe("7 min");
    expect(formatDuration(5400)).toBe("1 h 30 min");
  });

  it("describes maneuvers", () => {
    expect(stepText({ distance: 10, name: "Rua A", maneuver: { type: "turn", modifier: "left" } })).toBe("Vire à esquerda na Rua A");
    expect(stepText({ distance: 10, name: "", maneuver: { type: "roundabout", exit: 2 } })).toBe("Na rotatória, pegue a 2ª saída");
    expect(stepText({ distance: 0, name: "", maneuver: { type: "arrive" } })).toBe("Chegada ao destino");
  });
});
