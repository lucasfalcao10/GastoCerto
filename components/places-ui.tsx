import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ViewStyle } from "react-native";
import { CATEGORY_ICONS, formatDay, formatPrice, type Place } from "@/lib/places-store";

export const palette = {
  bg: "#F4F4F6",
  surface: "#FFFFFF",
  surfaceAlt: "#F0F0F3",
  border: "#E4E4E9",
  text: "#15151A",
  muted: "#6E6E7A",
  faint: "#9A9AA5",
  brand: "#E5533D",
  brandSoft: "#FDECE8",
  want: "#D9822B",
  wantSoft: "#FCF1E4",
  been: "#1E9E6A",
  beenSoft: "#E3F5EC",
  star: "#F2B01E",
  danger: "#D93B3B",
  white: "#FFFFFF",
};
export const statusColor = { want: palette.want, been: palette.been } as const;

/** Each category gets its own tint so lists and pins are easy to scan. */
export const CATEGORY_COLORS: Record<string, string> = {
  Restaurante: "#E5533D",
  Bar: "#7B4FD6",
  Café: "#9A6533",
  Doces: "#D9468F",
  Lanche: "#E08A1E",
  Passeio: "#2E9D5B",
  Cultura: "#2F6FD6",
  Compras: "#0E9AA7",
  Outro: "#6E6E7A",
};
export function categoryColor(category: string) {
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Outro;
}

export const shadow: ViewStyle = Platform.select({
  web: { boxShadow: "0 1px 2px rgba(20,20,30,0.04), 0 4px 14px rgba(20,20,30,0.06)" } as ViewStyle,
  default: { shadowColor: "#14141E", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
})!;

type IconName = keyof typeof Ionicons.glyphMap;
export function Icon({ name, size = 20, color = palette.muted }: { name: IconName | string; size?: number; color?: string }) {
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

export function BrandMark() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: palette.brand, alignItems: "center", justifyContent: "center" }}>
        <Icon name="location" size={17} color={palette.white} />
      </View>
      <Text style={{ color: palette.text, fontSize: 16, fontWeight: "800", letterSpacing: -0.3 }}>Nossos Rolês</Text>
    </View>
  );
}

export function ScreenTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontSize: 30, fontWeight: "800", letterSpacing: -0.9 }}>{title}</Text>
        {!!subtitle && <Text style={{ color: palette.muted, fontSize: 14, marginTop: 4 }}>{subtitle}</Text>}
      </View>
      {right}
    </View>
  );
}

export function Surface({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border, padding: 16 }, shadow, style]}>{children}</View>;
}

export function Chip({ label, icon, active, onPress, color = palette.text, count }: { label: string; icon?: string; active: boolean; onPress: () => void; color?: string; count?: number }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, height: 36, borderRadius: 99, borderWidth: 1, borderColor: active ? color : palette.border, backgroundColor: active ? color : palette.surface, opacity: pressed ? 0.75 : 1 })}
    >
      {icon && <Icon name={icon} size={15} color={active ? palette.white : palette.muted} />}
      <Text style={{ color: active ? palette.white : palette.text, fontSize: 13, fontWeight: "600" }}>{label}</Text>
      {count !== undefined && <Text style={{ color: active ? "rgba(255,255,255,0.8)" : palette.faint, fontSize: 12, fontWeight: "600" }}>{count}</Text>}
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: palette.surfaceAlt, borderRadius: 12, padding: 3 }}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable key={option.value} onPress={() => onChange(option.value)} style={[{ flex: 1, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" }, active && { backgroundColor: palette.surface, ...shadow }]}>
            <Text style={{ color: active ? palette.text : palette.muted, fontSize: 13, fontWeight: active ? "700" : "500" }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PrimaryButton({ label, icon, onPress, disabled = false, color = palette.brand }: { label: string; icon?: string; onPress?: () => void; disabled?: boolean; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({ backgroundColor: disabled ? palette.border : color, borderRadius: 12, height: 50, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.85 : 1 })}
    >
      {icon && <Icon name={icon} size={18} color={disabled ? palette.faint : palette.white} />}
      <Text style={{ color: disabled ? palette.faint : palette.white, fontSize: 15, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, icon, onPress, color = palette.text }: { label: string; icon?: string; onPress?: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 12, height: 48, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}
    >
      {icon && <Icon name={icon} size={17} color={color} />}
      <Text style={{ color, fontSize: 14, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color = palette.text, label }: { icon: string; onPress: () => void; color?: string; label: string }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 }, shadow]}>
      <Icon name={icon} size={19} color={color} />
    </Pressable>
  );
}

/** Round floating button for the main action of a screen. */
export function Fab({ icon = "add", label, onPress }: { icon?: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        { position: "absolute", right: 18, bottom: 18, height: 54, paddingHorizontal: 20, borderRadius: 27, backgroundColor: palette.brand, flexDirection: "row", alignItems: "center", gap: 8, opacity: pressed ? 0.9 : 1 },
        Platform.select({ web: { boxShadow: "0 8px 24px rgba(229,83,61,0.35)" } as ViewStyle, default: { shadowColor: palette.brand, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 } }),
      ]}
    >
      <Icon name={icon} size={22} color={palette.white} />
      <Text style={{ color: palette.white, fontSize: 15, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export function Stars({ value, size = 14, onChange }: { value: number | null; size?: number; onChange?: (value: number) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: onChange ? 10 : 1 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = !!value && n <= value;
        return onChange ? (
          <Pressable key={n} accessibilityLabel={`Nota ${n}`} hitSlop={4} onPress={() => onChange(n)}>
            <Icon name={on ? "star" : "star-outline"} size={size} color={on ? palette.star : palette.faint} />
          </Pressable>
        ) : (
          <Icon key={n} name={on ? "star" : "star-outline"} size={size} color={on ? palette.star : palette.border} />
        );
      })}
    </View>
  );
}

export function CategoryBadge({ category, size = 46 }: { category: string; size?: number }) {
  const color = categoryColor(category);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3.2, backgroundColor: `${color}1A`, alignItems: "center", justifyContent: "center" }}>
      <Icon name={CATEGORY_ICONS[category] || "location-outline"} size={size * 0.46} color={color} />
    </View>
  );
}

export function RatingBadge({ rating }: { rating: number | null }) {
  if (!rating) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#FFF6DD", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}>
      <Icon name="star" size={12} color={palette.star} />
      <Text style={{ color: "#8A6200", fontSize: 12, fontWeight: "700" }}>{rating.toFixed(1).replace(".", ",")}</Text>
    </View>
  );
}

function Meta({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0, flexShrink: 1 }}>
      <Icon name={icon} size={13} color={palette.faint} />
      <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 13, flexShrink: 1 }}>
        {text}
      </Text>
    </View>
  );
}

export function TagLine({ tags }: { tags: string[] }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
      {tags.map((tag) => (
        <View key={tag} style={{ backgroundColor: palette.brandSoft, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 }}>
          <Text style={{ color: palette.brand, fontSize: 11.5, fontWeight: "600" }}>#{tag}</Text>
        </View>
      ))}
    </View>
  );
}

export function PlaceCard({ place, onPress, action }: { place: Place; onPress?: () => void; action?: ReactNode }) {
  const price = formatPrice(place.avgPrice);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <Surface style={{ padding: 14 }}>
        <View style={{ flexDirection: "row", gap: 13, alignItems: "center" }}>
          <CategoryBadge category={place.category} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text numberOfLines={1} style={{ color: palette.text, fontSize: 16, fontWeight: "700", flexShrink: 1 }}>
                {place.name}
              </Text>
              {place.status === "been" && <RatingBadge rating={place.rating} />}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Text style={{ color: categoryColor(place.category), fontSize: 13, fontWeight: "600" }}>{place.category}</Text>
              {price && <Meta icon="pricetag-outline" text={price} />}
              {place.visits.length > 1 && <Meta icon="book-outline" text={`${place.visits.length} visitas`} />}
            </View>
            {place.status === "been" && place.visitedOn ? <Meta icon="calendar-outline" text={`Fomos em ${formatDay(place.visitedOn)}`} /> : place.address ? <Meta icon="location-outline" text={place.address} /> : null}
            {place.tags.length > 0 && <TagLine tags={place.tags} />}
          </View>
          {action}
        </View>
        {!!place.notes && (
          <Text numberOfLines={2} style={{ color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: 11, paddingTop: 11, borderTopWidth: 1, borderTopColor: palette.surfaceAlt }}>
            {place.notes}
          </Text>
        )}
      </Surface>
    </Pressable>
  );
}

export function EmptyState({ title, body, icon = "sparkles-outline" }: { title: string; body: string; icon?: string }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 24, gap: 10 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: palette.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
        <Icon name={icon} size={28} color={palette.brand} />
      </View>
      <Text style={{ color: palette.text, fontWeight: "700", fontSize: 17, textAlign: "center" }}>{title}</Text>
      <Text style={{ color: palette.muted, textAlign: "center", lineHeight: 21, fontSize: 14, maxWidth: 340 }}>{body}</Text>
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }: { value: string; onChangeText: (text: string) => void; placeholder: string }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 12, paddingHorizontal: 14 }, shadow]}>
      <Icon name="search" size={18} color={palette.faint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.faint}
        style={[{ flex: 1, minWidth: 0, color: palette.text, fontSize: 15, height: 46 }, Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
      />
      {!!value && (
        <Pressable accessibilityLabel="Limpar busca" onPress={() => onChangeText("")} hitSlop={8}>
          <Icon name="close-circle" size={18} color={palette.faint} />
        </Pressable>
      )}
    </View>
  );
}

export function FieldLabel({ children }: { children: string }) {
  return <Text style={{ color: palette.text, fontSize: 13, fontWeight: "600" }}>{children}</Text>;
}

export function Field({ label, value, onChangeText, placeholder, keyboardType = "default", multiline = false, right, onSubmit }: { label?: string; value: string; onChangeText: (value: string) => void; placeholder?: string; keyboardType?: "default" | "decimal-pad"; multiline?: boolean; right?: ReactNode; onSubmit?: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      {!!label && <FieldLabel>{label}</FieldLabel>}
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput
          value={value}
          onSubmitEditing={onSubmit}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.faint}
          keyboardType={keyboardType}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            { flex: 1, minWidth: 0, color: palette.text, fontSize: 15, backgroundColor: palette.surface, borderRadius: 12, borderWidth: 1, borderColor: focused ? palette.brand : palette.border, paddingHorizontal: 14, paddingVertical: 12, minHeight: multiline ? 88 : 48, textAlignVertical: multiline ? "top" : "center" },
            Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null,
          ]}
        />
        {right}
      </View>
    </View>
  );
}

export function Sheet({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal animationType="slide" transparent visible onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(15,15,25,0.45)", justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel="Fechar" style={{ flex: 1 }} onPress={onClose} />
        <View style={{ width: "100%", maxWidth: 600, alignSelf: "center", maxHeight: "92%", backgroundColor: palette.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 26 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: palette.border, alignSelf: "center", marginBottom: 14 }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 }}>{title}</Text>
              {!!subtitle && <Text style={{ color: palette.muted, fontSize: 14, marginTop: 3 }}>{subtitle}</Text>}
            </View>
            <Pressable accessibilityLabel="Fechar" hitSlop={10} onPress={onClose} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
              <Icon name="close" size={19} color={palette.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
