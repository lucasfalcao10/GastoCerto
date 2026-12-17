export type PriceRange = "low" | "mid" | "high" | "top";

/** Price per person, in reais: above `min`, up to and including `max`. */
export const PRICE_RANGES: { id: PriceRange; label: string; min: number; max: number }[] = [
  { id: "low", label: "Até R$ 30", min: -Infinity, max: 30 },
  { id: "mid", label: "R$ 30 a 60", min: 30, max: 60 },
  { id: "high", label: "R$ 60 a 100", min: 60, max: 100 },
  { id: "top", label: "Mais de R$ 100", min: 100, max: Infinity },
];

/** A place without a price passes every range, so it never disappears for lack of data. */
export function inPriceRange(price: number | null, range: PriceRange | null) {
  if (!range || price === null) return true;
  const { min, max } = PRICE_RANGES.find((item) => item.id === range)!;
  return price > min && price <= max;
}
