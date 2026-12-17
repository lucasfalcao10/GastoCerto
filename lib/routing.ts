/**
 * Routes from the free OSRM servers run by FOSSGIS on OpenStreetMap data
 * (routing.openstreetmap.de). Their policy asks for attribution, at most one
 * request per second and no heavy use, which fits a list used by two people.
 */
export type TravelMode = "car" | "foot" | "bike";
export type Point = { latitude: number; longitude: number };
export type RouteStep = { text: string; distance: number };
export type Route = {
  mode: TravelMode;
  /** [longitude, latitude] pairs, as GeoJSON wants them. */
  coordinates: [number, number][];
  /** Meters. */
  distance: number;
  /** Seconds. */
  duration: number;
  steps: RouteStep[];
};

export const TRAVEL_MODES: { value: TravelMode; label: string; icon: string }[] = [
  { value: "car", label: "Carro", icon: "car-outline" },
  { value: "foot", label: "A pé", icon: "walk-outline" },
  { value: "bike", label: "Bike", icon: "bicycle-outline" },
];

const SERVERS: Record<TravelMode, string> = {
  car: "https://routing.openstreetmap.de/routed-car/route/v1/driving",
  foot: "https://routing.openstreetmap.de/routed-foot/route/v1/foot",
  bike: "https://routing.openstreetmap.de/routed-bike/route/v1/bike",
};

type OsrmStep = {
  distance: number;
  name: string;
  ref?: string;
  maneuver: { type: string; modifier?: string; exit?: number };
};
type OsrmResponse = {
  code: string;
  routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { steps: OsrmStep[] }[] }[];
};

const SIDES: Record<string, string> = {
  left: "à esquerda",
  right: "à direita",
  "slight left": "levemente à esquerda",
  "slight right": "levemente à direita",
  "sharp left": "fechado à esquerda",
  "sharp right": "fechado à direita",
};

/** One OSRM maneuver in plain Portuguese. */
export function stepText(step: OsrmStep) {
  const { type, modifier, exit } = step.maneuver;
  const road = step.name || step.ref || "";
  const on = road ? ` na ${road}` : "";
  const side = modifier ? SIDES[modifier] : undefined;
  switch (type) {
    case "depart":
      return road ? `Saia pela ${road}` : "Comece o trajeto";
    case "arrive":
      return modifier === "left" ? "Chegada, o destino fica à esquerda" : modifier === "right" ? "Chegada, o destino fica à direita" : "Chegada ao destino";
    case "roundabout":
    case "rotary":
    case "exit roundabout":
    case "exit rotary":
      return exit ? `Na rotatória, pegue a ${exit}ª saída${road ? ` para a ${road}` : ""}` : `Pegue a rotatória${on}`;
    case "fork":
    case "merge":
    case "on ramp":
    case "off ramp":
      return side ? `Mantenha-se ${side.replace("levemente ", "").replace("fechado ", "")}${on}` : `Siga em frente${on}`;
    case "end of road":
      return side ? `No fim da via, vire ${side}${on}` : `No fim da via, siga${on}`;
    case "new name":
    case "continue":
      if (modifier === "uturn") return `Faça o retorno${on}`;
      return side ? `Continue ${side}${on}` : `Continue${on}`;
    default:
      if (modifier === "uturn") return `Faça o retorno${on}`;
      if (modifier === "straight" || !side) return `Siga em frente${on}`;
      return `Vire ${side}${on}`;
  }
}

export async function getRoute(from: Point, to: Point, mode: TravelMode): Promise<Route> {
  const url = `${SERVERS[mode]}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson&steps=true`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("ROUTE_FAILED");
  const data = (await response.json()) as OsrmResponse;
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route) throw new Error("NO_ROUTE");
  const steps = route.legs
    .flatMap((leg) => leg.steps)
    // A street that only changes name for a few meters is noise.
    .filter((step) => !(step.maneuver.type === "new name" && step.distance < 30))
    .map((step) => ({ text: stepText(step), distance: step.distance }));
  return { mode, coordinates: route.geometry.coordinates, distance: route.distance, duration: route.duration, steps };
}

export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0).replace(".", ",")} km`;
}

export function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Asks the browser for where the person is right now. */
export function currentPosition(): Promise<Point> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("NO_GEOLOCATION"));
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) => reject(new Error(error.code === error.PERMISSION_DENIED ? "DENIED" : "UNAVAILABLE")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  });
}

/** Follows the person's position; returns a function that stops it. */
export function watchPosition(onChange: (point: Point) => void) {
  if (typeof navigator === "undefined" || !navigator.geolocation) return () => undefined;
  const id = navigator.geolocation.watchPosition(
    (position) => onChange({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
    () => undefined,
    { enableHighAccuracy: true, maximumAge: 10000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}
