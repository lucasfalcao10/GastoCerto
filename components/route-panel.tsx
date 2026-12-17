import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Icon, palette, shadow } from "@/components/places-ui";
import { directionsUrl } from "@/lib/discover";
import {
  TRAVEL_MODES,
  currentPosition,
  formatDistance,
  formatDuration,
  getRoute,
  watchPosition,
  type Point,
  type Route,
  type TravelMode,
} from "@/lib/routing";

export type RouteTarget = Point & { name: string };
type Status = "idle" | "locating" | "routing" | "ready" | "error";

const ERRORS: Record<string, string> = {
  DENIED:
    "O navegador não liberou sua localização. Permita o acesso à localização para este site e tente de novo.",
  UNAVAILABLE: "Não consegui achar onde você está agora. Tente de novo.",
  NO_GEOLOCATION: "Este navegador não informa a localização.",
  NO_ROUTE: "Não achei um caminho até lá com esse meio de transporte.",
};

/** Finds where the person is and the way from there to a place. */
export function useRouting() {
  const [target, setTarget] = useState<RouteTarget | null>(null);
  const [mode, setMode] = useState<TravelMode>("car");
  const [user, setUser] = useState<Point | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const userRef = useRef<Point | null>(null);
  const request = useRef(0);

  const compute = useCallback(async (to: RouteTarget, how: TravelMode) => {
    const id = ++request.current;
    setError(null);
    setRoute(null);
    try {
      let from = userRef.current;
      if (!from) {
        setStatus("locating");
        from = await currentPosition();
        userRef.current = from;
        if (id === request.current) setUser(from);
      }
      if (id !== request.current) return;
      setStatus("routing");
      const found = await getRoute(from, to, how);
      if (id !== request.current) return;
      setRoute(found);
      setStatus("ready");
    } catch (reason) {
      if (id !== request.current) return;
      const code = reason instanceof Error ? reason.message : "";
      setError(
        ERRORS[code] ??
          "Não deu pra calcular a rota agora. Confira a internet e tente de novo.",
      );
      setStatus("error");
    }
  }, []);

  // Keep the blue dot moving while a route is open.
  useEffect(() => {
    if (!target) return;
    return watchPosition((point) => {
      userRef.current = point;
      setUser(point);
    });
  }, [target]);

  return {
    target,
    mode,
    user,
    route,
    status,
    error,
    start: (to: RouteTarget) => {
      setTarget(to);
      compute(to, mode);
    },
    changeMode: (how: TravelMode) => {
      setMode(how);
      if (target) compute(target, how);
    },
    retry: () => target && compute(target, mode),
    stop: () => {
      request.current++;
      setTarget(null);
      setRoute(null);
      setStatus("idle");
      setError(null);
    },
  };
}

function open(url: string) {
  Linking.openURL(url).catch(() => undefined);
}

export function RoutePanel({
  routing,
}: {
  routing: ReturnType<typeof useRouting>;
}) {
  const { target, mode, route, status, error } = routing;
  const [showSteps, setShowSteps] = useState(false);
  if (!target) return null;
  const busy = status === "locating" || status === "routing";
  return (
    <View
      style={[
        {
          width: "100%",
          maxWidth: 520,
          backgroundColor: palette.surface,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 14,
          gap: 12,
        },
        shadow,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: palette.brandSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="navigate" size={18} color={palette.brand} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: palette.muted, fontSize: 12 }}>Rota até</Text>
          <Text
            numberOfLines={1}
            style={{ color: palette.text, fontSize: 16, fontWeight: "800" }}
          >
            {target.name}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Fechar rota"
          hitSlop={10}
          onPress={routing.stop}
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: palette.surfaceAlt,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="close" size={17} />
        </Pressable>
      </View>

      <View
        style={{
          flexDirection: "row",
          backgroundColor: palette.surfaceAlt,
          borderRadius: 12,
          padding: 3,
        }}
      >
        {TRAVEL_MODES.map((option) => {
          const active = option.value === mode;
          return (
            <Pressable
              key={option.value}
              accessibilityLabel={option.label}
              onPress={() => routing.changeMode(option.value)}
              style={[
                {
                  flex: 1,
                  height: 36,
                  borderRadius: 9,
                  flexDirection: "row",
                  gap: 6,
                  alignItems: "center",
                  justifyContent: "center",
                },
                active && { backgroundColor: palette.surface, ...shadow },
              ]}
            >
              <Icon
                name={option.icon}
                size={17}
                color={active ? palette.brand : palette.muted}
              />
              <Text
                style={{
                  color: active ? palette.text : palette.muted,
                  fontSize: 13,
                  fontWeight: active ? "700" : "500",
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {busy && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <ActivityIndicator color={palette.brand} />
          <Text style={{ color: palette.muted, fontSize: 14 }}>
            {status === "locating"
              ? "Buscando sua localização..."
              : "Calculando o caminho..."}
          </Text>
        </View>
      )}

      {status === "error" && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: palette.danger, fontSize: 14, lineHeight: 20 }}>
            {error}
          </Text>
          <Pressable onPress={routing.retry} hitSlop={6}>
            <Text
              style={{ color: palette.brand, fontSize: 14, fontWeight: "700" }}
            >
              Tentar de novo
            </Text>
          </Pressable>
        </View>
      )}

      {route && (
        <>
          <View
            style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}
          >
            <Text
              style={{
                color: palette.text,
                fontSize: 28,
                fontWeight: "800",
                letterSpacing: -0.6,
              }}
            >
              {formatDuration(route.duration)}
            </Text>
            <Text style={{ color: palette.muted, fontSize: 15 }}>
              {formatDistance(route.distance)}
            </Text>
          </View>
          {showSteps && (
            <ScrollView
              style={{ maxHeight: 210 }}
              contentContainerStyle={{ gap: 2 }}
            >
              {route.steps.map((step, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    paddingVertical: 7,
                    borderBottomWidth:
                      index === route.steps.length - 1 ? 0 : 1,
                    borderBottomColor: palette.surfaceAlt,
                  }}
                >
                  <Text
                    style={{
                      width: 22,
                      color: palette.faint,
                      fontSize: 13,
                      fontWeight: "700",
                    }}
                  >
                    {index + 1}
                  </Text>
                  <Text style={{ flex: 1, color: palette.text, fontSize: 14 }}>
                    {step.text}
                  </Text>
                  {step.distance > 0 && (
                    <Text style={{ color: palette.muted, fontSize: 12 }}>
                      {formatDistance(step.distance)}
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              onPress={() => setShowSteps(!showSteps)}
              style={({ pressed }) => ({
                flex: 1,
                height: 44,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: palette.border,
                flexDirection: "row",
                gap: 6,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Icon
                name={showSteps ? "chevron-down" : "list-outline"}
                size={16}
                color={palette.text}
              />
              <Text
                style={{ color: palette.text, fontSize: 14, fontWeight: "700" }}
              >
                {showSteps ? "Esconder" : "Passo a passo"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => open(directionsUrl(target))}
              accessibilityLabel="Abrir no Google Maps com voz"
              style={({ pressed }) => ({
                height: 44,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: palette.border,
                flexDirection: "row",
                gap: 6,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Icon name="logo-google" size={15} color={palette.text} />
              <Text
                style={{ color: palette.text, fontSize: 14, fontWeight: "600" }}
              >
                Navegar
              </Text>
            </Pressable>
          </View>
        </>
      )}

      <Text style={{ color: palette.faint, fontSize: 11 }}>
        Rotas: OSRM / FOSSGIS · Dados © OpenStreetMap ·{" "}
        <Text
          style={{ textDecorationLine: "underline" }}
          onPress={() => open("https://www.openstreetmap.org/fixthemap")}
        >
          Corrigir o mapa
        </Text>
      </Text>
    </View>
  );
}
