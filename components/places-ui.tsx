import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions, type ViewStyle } from "react-native";
import { CATEGORY_ICONS, formatDay, formatPrice, type Place } from "@/lib/places-store";

/**
 * Nossos Rolês colours: the coral of the app icon, a deep "night out" plum for
 * the headers, a warm off-white background, violet for "Quero ir" and green
 * for "Já fomos".
 */
export const palette = {
  bg: "#F7F4F1",
  surface: "#FFFFFF",
  surfaceAlt: "#F2EDE9",
  border: "#EAE3DD",
  text: "#211A25",
  muted: "#736A76",
  faint: "#A69DA8",
  brand: "#EE5A3B",
  brandSoft: "#FDECE7",
  brandInk: "#B83E25",
  want: "#7458DB",
  wantSoft: "#EFEAFD",
  been: "#1C9A6B",
  beenSoft: "#E2F4EC",
  star: "#F2A22A",
  danger: "#D93B3B",
  white: "#FFFFFF",
  night: "#27132F",
  nightRaised: "rgba(255,255,255,0.10)",
  nightLine: "rgba(255,255,255,0.16)",
  nightText: "#FFF6F1",
  nightMuted: "#CDB8C8",
  glow: "#FF7A4D",
  sun: "#FFB86B",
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

const webShadow = (value: string) => ({ boxShadow: value }) as ViewStyle;

export const shadow: ViewStyle = Platform.select({
  web: webShadow("0 1px 2px rgba(39,19,47,0.04), 0 6px 18px rgba(39,19,47,0.06)"),
  default: { shadowColor: "#27132F", shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
})!;

/** Body text and headings use Plus Jakarta Sans on the web (see app/+html.tsx). */
export const type = {
  display: { fontWeight: "800", letterSpacing: -0.9 },
  title: { fontWeight: "700", letterSpacing: -0.3 },
} as const;

type IconName = keyof typeof Ionicons.glyphMap;
export function Icon({ name, size = 20, color = palette.muted }: { name: IconName | string; size?: number; color?: string }) {
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

/** The app icon in small: a coral tile with the white pin and heart. */
export function LogoTile({ size = 30 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: palette.brand, alignItems: "center", justifyContent: "center" }}>
      <Icon name="location" size={size * 0.58} color={palette.white} />
      <View style={{ position: "absolute", top: size * 0.24, width: size * 0.2, height: size * 0.2, alignItems: "center", justifyContent: "center" }}>
        <Icon name="heart" size={size * 0.2} color={palette.brand} />
      </View>
    </View>
  );
}

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <LogoTile />
      <Text style={{ color: light ? palette.nightText : palette.text, fontSize: 16, fontWeight: "800", letterSpacing: -0.3 }}>Nossos Rolês</Text>
    </View>
  );
}

export function ScreenTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={[{ color: palette.text, fontSize: 30 }, type.display]}>{title}</Text>
        {!!subtitle && <Text style={{ color: palette.muted, fontSize: 14, marginTop: 4, lineHeight: 20 }}>{subtitle}</Text>}
      </View>
      {right}
    </View>
  );
}

/** Soft sunset glows in the corner of the dark headers. */
const blur = (px: number) => (Platform.OS === "web" ? ({ filter: `blur(${px}px)` } as ViewStyle) : null);
export function SunsetGlow() {
  return (
    <>
      <View pointerEvents="none" style={[{ position: "absolute", right: -80, top: -100, width: 260, height: 260, borderRadius: 130, backgroundColor: palette.glow, opacity: 0.32 }, blur(40)]} />
      <View pointerEvents="none" style={[{ position: "absolute", right: -10, top: -40, width: 130, height: 130, borderRadius: 65, backgroundColor: palette.sun, opacity: 0.3 }, blur(24)]} />
      <View pointerEvents="none" style={[{ position: "absolute", left: -90, bottom: -140, width: 260, height: 260, borderRadius: 130, backgroundColor: palette.want, opacity: 0.3 }, blur(50)]} />
    </>
  );
}

/**
 * The dark header at the top of the main screens: the name of the list,
 * a few numbers about it and its main actions.
 */
export function Hero({ top, eyebrow, title, detail, stats, actions, wide }: { top?: ReactNode; eyebrow?: string; title: string; detail?: string; stats?: { value: string; label: string; icon?: string }[]; actions?: ReactNode; wide: boolean }) {
  return (
    <View
      style={{
        backgroundColor: palette.night,
        marginHorizontal: wide ? 0 : -18,
        marginTop: wide ? 10 : -6,
        borderRadius: wide ? 28 : 0,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 22,
        overflow: "hidden",
        gap: 18,
      }}
    >
      <SunsetGlow />
      {top}
      <View style={{ gap: 4 }}>
        {!!eyebrow && <Text style={{ color: palette.sun, fontSize: 12, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase" }}>{eyebrow}</Text>}
        <Text style={[{ color: palette.nightText, fontSize: 36, lineHeight: 42 }, type.display]}>{title}</Text>
        {!!detail && <Text style={{ color: palette.nightMuted, fontSize: 14, lineHeight: 20 }}>{detail}</Text>}
      </View>
      {!!stats?.length && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {stats.map((stat) => (
            <View key={stat.label} style={{ flex: 1, minWidth: 0, backgroundColor: palette.nightRaised, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                {!!stat.icon && <Icon name={stat.icon} size={15} color={palette.sun} />}
                <Text numberOfLines={1} style={{ color: palette.nightText, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 }}>
                  {stat.value}
                </Text>
              </View>
              <Text numberOfLines={1} style={{ color: palette.nightMuted, fontSize: 12 }}>
                {stat.label}
              </Text>
            </View>
          ))}
        </View>
      )}
      {actions && <View style={{ flexDirection: "row", gap: 10 }}>{actions}</View>}
    </View>
  );
}

/** Buttons that sit on the dark header. */
export function HeroButton({ label, icon, onPress, primary = false }: { label: string; icon?: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        { flex: 1, height: 46, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.85 : 1 },
        primary ? { backgroundColor: palette.brand } : { backgroundColor: palette.nightRaised, borderWidth: 1, borderColor: palette.nightLine },
      ]}
    >
      {icon && <Icon name={icon} size={17} color={palette.white} />}
      <Text style={{ color: palette.white, fontSize: 14.5, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

/** Small round-cornered pill used on the dark header (account, back). */
export function HeroPill({ label, icon, onPress, children }: { label?: string; icon?: string; onPress: () => void; children?: ReactNode }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: label ? 12 : 0, width: label ? undefined : 36, justifyContent: "center", height: 36, borderRadius: 18, backgroundColor: palette.nightRaised, borderWidth: 1, borderColor: palette.nightLine, opacity: pressed ? 0.7 : 1 })}
    >
      {children}
      {icon && <Icon name={icon} size={label ? 16 : 19} color={palette.nightText} />}
      {!!label && <Text style={{ color: palette.nightText, fontSize: 13, fontWeight: "600" }}>{label}</Text>}
    </Pressable>
  );
}

export function Surface({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: palette.surface, borderRadius: 20, padding: 16 }, shadow, style]}>{children}</View>;
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <Text style={[{ color: palette.text, fontSize: 18 }, type.title]}>{title}</Text>
      {right}
    </View>
  );
}

export function Chip({ label, icon, active, onPress, color = palette.text, count }: { label: string; icon?: string; active: boolean; onPress: () => void; color?: string; count?: number }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 99, borderWidth: 1, borderColor: active ? color : palette.border, backgroundColor: active ? color : palette.surface, opacity: pressed ? 0.75 : 1 })}
    >
      {icon && <Icon name={icon} size={15} color={active ? palette.white : color === palette.text ? palette.muted : color} />}
      <Text style={{ color: active ? palette.white : palette.text, fontSize: 13.5, fontWeight: "600" }}>{label}</Text>
      {count !== undefined && <Text style={{ color: active ? "rgba(255,255,255,0.75)" : palette.faint, fontSize: 12, fontWeight: "700" }}>{count}</Text>}
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: palette.surfaceAlt, borderRadius: 14, padding: 4, gap: 4 }}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable key={option.value} onPress={() => onChange(option.value)} style={[{ flex: 1, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" }, active && { backgroundColor: palette.surface, ...shadow }]}>
            <Text style={{ color: active ? palette.text : palette.muted, fontSize: 13.5, fontWeight: active ? "700" : "600" }}>{option.label}</Text>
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
      style={({ pressed }) => ({ backgroundColor: disabled ? palette.surfaceAlt : color, borderRadius: 14, height: 52, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}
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
      style={({ pressed }) => ({ backgroundColor: palette.surfaceAlt, borderRadius: 14, height: 50, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}
    >
      {icon && <Icon name={icon} size={17} color={color} />}
      <Text style={{ color, fontSize: 14.5, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color = palette.text, label }: { icon: string; onPress: () => void; color?: string; label: string }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [{ width: 42, height: 42, borderRadius: 21, backgroundColor: palette.surface, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 }, shadow]}>
      <Icon name={icon} size={19} color={color} />
    </Pressable>
  );
}

/** Floating button for the main action of a screen. */
export function Fab({ icon = "add", label, onPress }: { icon?: string; label: string; onPress: () => void }) {
  // On a computer, keep it at the edge of the 720px content column rather than the window's.
  const right = Math.max(18, (useWindowDimensions().width - 720) / 2 + 18);
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        { position: "absolute", right, bottom: 18, height: 56, paddingLeft: 18, paddingRight: 22, borderRadius: 18, backgroundColor: palette.brand, flexDirection: "row", alignItems: "center", gap: 8, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        Platform.select({ web: webShadow("0 10px 28px rgba(238,90,59,0.38), 0 2px 6px rgba(238,90,59,0.25)"), default: { shadowColor: palette.brand, shadowOpacity: 0.38, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 } }),
      ]}
    >
      <Icon name={icon} size={24} color={palette.white} />
      <Text style={{ color: palette.white, fontSize: 15.5, fontWeight: "700" }}>{label}</Text>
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
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#FFF3DC", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}>
      <Icon name="star" size={12} color={palette.star} />
      <Text style={{ color: "#8A5A00", fontSize: 12, fontWeight: "800" }}>{rating.toFixed(1).replace(".", ",")}</Text>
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
          <Text style={{ color: palette.brandInk, fontSize: 11.5, fontWeight: "600" }}>#{tag}</Text>
        </View>
      ))}
    </View>
  );
}

export function PlaceCard({ place, onPress, action }: { place: Place; onPress?: () => void; action?: ReactNode }) {
  const price = formatPrice(place.avgPrice);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <Surface style={{ padding: 14, borderRadius: 20 }}>
        <View style={{ flexDirection: "row", gap: 13, alignItems: "center" }}>
          <CategoryBadge category={place.category} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text numberOfLines={1} style={{ color: palette.text, fontSize: 16, fontWeight: "700", letterSpacing: -0.2, flexShrink: 1 }}>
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
      <View style={{ width: 68, height: 68, borderRadius: 24, backgroundColor: palette.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
        <Icon name={icon} size={30} color={palette.brand} />
      </View>
      <Text style={[{ color: palette.text, fontSize: 18, textAlign: "center" }, type.title]}>{title}</Text>
      <Text style={{ color: palette.muted, textAlign: "center", lineHeight: 21, fontSize: 14, maxWidth: 340 }}>{body}</Text>
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }: { value: string; onChangeText: (text: string) => void; placeholder: string }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: palette.surface, borderRadius: 16, paddingHorizontal: 15 }, shadow]}>
      <Icon name="search" size={18} color={palette.faint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.faint}
        style={[{ flex: 1, minWidth: 0, color: palette.text, fontSize: 15, height: 50 }, Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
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
  return <Text style={{ color: palette.muted, fontSize: 13, fontWeight: "600" }}>{children}</Text>;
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
            { flex: 1, minWidth: 0, color: palette.text, fontSize: 15, backgroundColor: palette.surface, borderRadius: 14, borderWidth: 1.5, borderColor: focused ? palette.brand : palette.border, paddingHorizontal: 14, paddingVertical: 12, minHeight: multiline ? 88 : 50, textAlignVertical: multiline ? "top" : "center" },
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
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(28,12,34,0.5)", justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel="Fechar" style={{ flex: 1 }} onPress={onClose} />
        <View style={{ width: "100%", maxWidth: 600, alignSelf: "center", maxHeight: "92%", backgroundColor: palette.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 26 }}>
          <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: palette.border, alignSelf: "center", marginBottom: 14 }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={[{ color: palette.text, fontSize: 23 }, type.display, { letterSpacing: -0.6 }]}>{title}</Text>
              {!!subtitle && <Text style={{ color: palette.muted, fontSize: 14, marginTop: 3 }}>{subtitle}</Text>}
            </View>
            <Pressable accessibilityLabel="Fechar" hitSlop={10} onPress={onClose} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" }}>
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
