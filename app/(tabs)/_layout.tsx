import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { Icon, palette } from "@/components/places-ui";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 8);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.brand,
        tabBarInactiveTintColor: palette.muted,
        tabBarButton: HapticTab,
        tabBarLabelStyle: { fontSize: 11.5, fontWeight: "700", marginTop: 2 },
        tabBarStyle: {
          paddingTop: 8,
          paddingBottom: bottomPadding,
          height: 66 + bottomPadding,
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          borderTopWidth: 1,
          ...(Platform.OS === "web" ? ({ boxShadow: "0 -6px 24px rgba(39,19,47,0.05)" } as object) : null),
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Quero ir", tabBarIcon: ({ color, focused }) => <Icon name={focused ? "bookmark" : "bookmark-outline"} size={21} color={String(color)} /> }} />
      <Tabs.Screen name="been" options={{ title: "Já fomos", tabBarIcon: ({ color, focused }) => <Icon name={focused ? "heart" : "heart-outline"} size={22} color={String(color)} /> }} />
      <Tabs.Screen name="map" options={{ title: "Mapa", tabBarIcon: ({ color, focused }) => <Icon name={focused ? "map" : "map-outline"} size={21} color={String(color)} /> }} />
      <Tabs.Screen name="discover" options={{ title: "Descobrir", tabBarIcon: ({ color, focused }) => <Icon name={focused ? "compass" : "compass-outline"} size={22} color={String(color)} /> }} />
    </Tabs>
  );
}
