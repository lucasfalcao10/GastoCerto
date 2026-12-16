import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ViewStyle } from "react-native";
import { CATEGORY_ICONS, formatDay, formatPrice, type Place } from "@/lib/places-store";

export const palette = {
  bg: "#100F14",
  surface: "#18171E",
  surfaceAlt: "#222029",
  border: "#2F2C38",
  text: "#F6F3EE",
  muted: "#A19DAA",
  brand: "#FF7A59",
  brandSoft: "#3A221C",
  want: "#FFB547",
  wantSoft: "#3A2D17",
  been: "#6FD3A0",
  beenSoft: "#1C3329",
  star: "#FFD166",
  danger: "#FF6B6B",
};
export const statusColor = { want: palette.want, been: palette.been } as const;

type IconName = keyof typeof Ionicons.glyphMap;
export function Icon({ name, size = 20, color = palette.muted }: { name: IconName | string; size?: number; color?: string }) {
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

export function BrandMark() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: palette.brand, alignItems: "center", justifyContent: "center" }}>
        <Icon name="heart" size={18} color={palette.bg} />
      </View>
      <Text style={{ color: palette.text, fontSize: 18, fontWeight: "800", letterSpacing: -0.5 }}>
        Nossos <Text style={{ color: palette.brand }}>Rolês</Text>
      </Text>
    </View>
  );
}

export function ScreenTitle({ kicker, title, right }: { kicker: string; title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingTop: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginBottom: 6 }}>{kicker}</Text>
        <Text style={{ color: palette.text, fontSize: 28, fontWeight: "900", letterSpacing: -0.8 }}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Surface({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border, padding: 16 }, style]}>{children}</View>;
}

export function Chip({ label, icon, active, onPress, color = palette.brand }: { label: string; icon?: string; active: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, minHeight: 36, borderRadius: 99, borderWidth: 1, borderColor: active ? color : palette.border, backgroundColor: active ? color : palette.surface }}
    >
      {icon && <Icon name={icon} size={15} color={active ? palette.bg : palette.muted} />}
      <Text style={{ color: active ? palette.bg : palette.text, fontSize: 13, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export function PrimaryButton({ label, icon, onPress, disabled = false, color = palette.brand }: { label: string; icon?: string; onPress?: () => void; disabled?: boolean; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({ backgroundColor: disabled ? palette.surfaceAlt : color, borderRadius: 15, minHeight: 50, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, opacity: pressed ? 0.8 : disabled ? 0.5 : 1 })}
    >
      {icon && <Icon name={icon} size={18} color={palette.bg} />}
      <Text style={{ color: palette.bg, fontSize: 14, fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, icon, onPress, color = palette.text }: { label: string; icon?: string; onPress?: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: palette.surfaceAlt, borderColor: palette.border, borderWidth: 1, borderRadius: 15, minHeight: 48, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}
    >
      {icon && <Icon name={icon} size={17} color={color} />}
      <Text style={{ color, fontSize: 13, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color = palette.text, label }: { icon: string; onPress: () => void; color?: string; label: string }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 14, backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Icon name={icon} size={19} color={color} />
    </Pressable>
  );
}

export function Stars({ value, size = 14, onChange }: { value: number | null; size?: number; onChange?: (value: number) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: onChange ? 8 : 2 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Icon name={value && n <= value ? "star" : "star-outline"} size={size} color={value && n <= value ? palette.star : palette.muted} />;
        return onChange ? (
          <Pressable key={n} accessibilityLabel={`Nota ${n}`} hitSlop={4} onPress={() => onChange(n)}>
            {icon}
          </Pressable>
        ) : (
          <View key={n}>{icon}</View>
        );
      })}
    </View>
  );
}

export function CategoryBadge({ category, color }: { category: string; color: string }) {
  return (
    <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
      <Icon name={CATEGORY_ICONS[category] || "location-outline"} size={21} color={color} />
    </View>
  );
}

export function PlaceCard({ place, onPress, action }: { place: Place; onPress?: () => void; action?: ReactNode }) {
  const price = formatPrice(place.avgPrice);
  const color = place.status === "been" ? palette.been : palette.want;
  const meta = [place.category, price ? `~${price} por pessoa` : null].filter(Boolean).join(" · ");
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Surface style={{ padding: 14 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <CategoryBadge category={place.category} color={color} />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text numberOfLines={1} style={{ color: palette.text, fontSize: 16, fontWeight: "800" }}>
              {place.name}
            </Text>
            <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12 }}>
              {meta}
            </Text>
            {place.status === "been" && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
                <Stars value={place.rating} />
                {place.visitedOn && <Text style={{ color: palette.muted, fontSize: 11 }}>{formatDay(place.visitedOn)}</Text>}
              </View>
            )}
            {!!place.address && place.status === "want" && (
              <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12 }}>
                {place.address}
              </Text>
            )}
          </View>
          {action}
        </View>
        {!!place.notes && (
          <Text numberOfLines={2} style={{ color: palette.text, opacity: 0.8, fontSize: 13, lineHeight: 18, marginTop: 10 }}>
            “{place.notes}”
          </Text>
        )}
      </Surface>
    </Pressable>
  );
}

export function EmptyState({ title, body, icon = "sparkles-outline" }: { title: string; body: string; icon?: string }) {
  return (
    <View style={{ alignItems: "center", padding: 30, gap: 10 }}>
      <Icon name={icon} size={30} color={palette.brand} />
      <Text style={{ color: palette.text, fontWeight: "800", fontSize: 16, textAlign: "center" }}>{title}</Text>
      <Text style={{ color: palette.muted, textAlign: "center", lineHeight: 20 }}>{body}</Text>
    </View>
  );
}

export function Field({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false, right }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; keyboardType?: "default" | "decimal-pad"; multiline?: boolean; right?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>{label.toUpperCase()}</Text>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.muted}
          keyboardType={keyboardType}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{ flex: 1, minWidth: 0, color: palette.text, fontSize: 15, backgroundColor: palette.surfaceAlt, borderRadius: 14, borderWidth: 1, borderColor: focused ? palette.brand : palette.border, paddingHorizontal: 14, paddingVertical: 12, minHeight: multiline ? 84 : 48, textAlignVertical: multiline ? "top" : "center" }}
        />
        {right}
      </View>
    </View>
  );
}

export function Sheet({ eyebrow, title, onClose, children }: { eyebrow: string; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ width: "100%", maxWidth: 640, alignSelf: "center", maxHeight: "92%", backgroundColor: palette.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: "hidden", borderWidth: 1, borderColor: palette.border, padding: 20, paddingBottom: 28 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.brand, fontSize: 11, fontWeight: "800", letterSpacing: 1.2 }}>{eyebrow}</Text>
              <Text style={{ color: palette.text, fontSize: 22, fontWeight: "900", marginTop: 4 }}>{title}</Text>
            </View>
            <Pressable accessibilityLabel="Fechar" hitSlop={10} onPress={onClose}>
              <Icon name="close" size={26} color={palette.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
