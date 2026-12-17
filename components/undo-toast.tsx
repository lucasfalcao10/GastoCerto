import { Pressable, Text, View } from "react-native";
import { Icon, palette, shadow } from "@/components/places-ui";
import { usePlaces } from "@/lib/places-store";

/** "Removido · Desfazer" for a few seconds after a place leaves the list. */
export function UndoToast() {
  const { lastRemoved, undoRemove } = usePlaces();
  if (!lastRemoved) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 156,
        alignItems: "center",
        paddingHorizontal: 16,
      }}
    >
      <View
        style={[
          {
            width: "100%",
            maxWidth: 460,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: palette.night,
            borderRadius: 14,
            paddingLeft: 14,
            paddingRight: 6,
            paddingVertical: 6,
          },
          shadow,
        ]}
      >
        <Icon name="trash-outline" size={17} color="#FFFFFFB3" />
        <Text
          numberOfLines={2}
          style={{ flex: 1, color: palette.white, fontSize: 14 }}
        >
          {lastRemoved.name} saiu da lista
        </Text>
        <Pressable
          accessibilityLabel="Desfazer"
          onPress={undoRemove}
          style={({ pressed }) => ({
            paddingHorizontal: 12,
            height: 36,
            borderRadius: 10,
            justifyContent: "center",
            backgroundColor: pressed ? "#FFFFFF22" : "transparent",
          })}
        >
          <Text style={{ color: palette.sun, fontSize: 14, fontWeight: "800" }}>
            Desfazer
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
