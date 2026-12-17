import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Image, Linking, Pressable, Text, View } from "react-native";
import {
  Icon,
  PrimaryButton,
  SecondaryButton,
  Sheet,
  TagLine,
  categoryColor,
  palette,
  shadow,
} from "@/components/places-ui";
import {
  directionsUrl,
  findSuggestion,
  reverseGeocode,
  googleMapsUrl,
  openingHoursLines,
  type Suggestion,
} from "@/lib/discover";
import { loadWikiInfo, type WikiInfo } from "@/lib/wiki";
import { MemberRatings, PlaceFormSheet } from "@/components/place-sheets";
import { VisitDiary } from "@/components/visit-diary";
import {
  CATEGORY_ICONS,
  formatDay,
  formatPrice,
  usePlaces,
  type Place,
} from "@/lib/places-store";

type Props = {
  /** A saved place, or a suggestion from Descobrir that is not saved yet. */
  place?: Place | null;
  suggestion?: Suggestion | null;
  onClose: () => void;
  onEdit?: (place: Place) => void;
  onVisit?: (place: Place) => void;
  onAdd?: (suggestion: Suggestion) => void;
};

/** "@perfil", "perfil" or a full link, as a link to the profile. */
function instagramUrl(text: string | undefined) {
  const value = text?.trim();
  if (!value) return null;
  if (/^https?:\/\//.test(value)) return value;
  return `https://www.instagram.com/${value.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//, "")}`;
}
function instagramHandle(url: string) {
  return url
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, "")
    .replace(/\/.*$/, "");
}

function open(url: string) {
  Linking.openURL(url).catch(() => undefined);
}

function Action({
  icon,
  label,
  onPress,
  primary = false,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        alignItems: "center",
        gap: 6,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={[
          {
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: primary ? palette.brand : palette.surface,
            borderWidth: primary ? 0 : 1,
            borderColor: palette.border,
          },
          shadow,
        ]}
      >
        <Icon
          name={icon}
          size={20}
          color={primary ? palette.white : palette.text}
        />
      </View>
      <Text
        numberOfLines={1}
        style={{ color: palette.text, fontSize: 12, fontWeight: "600" }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 16,
          gap: 10,
        },
        shadow,
      ]}
    >
      <Text style={{ color: palette.text, fontSize: 15, fontWeight: "700" }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <View style={{ paddingTop: 1 }}>
        <Icon name={icon} size={17} color={palette.muted} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

export function PlaceDetailsSheet({
  place,
  suggestion,
  onClose,
  onEdit,
  onVisit,
  onAdd,
}: Props) {
  const { places, addPlace, updatePlace, deletePlace, getPhoto } = usePlaces();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [editing, setEditing] = useState(false);
  const [info, setInfo] = useState<Suggestion | null>(suggestion ?? null);
  const osmId = place?.osmId ?? null;
  useEffect(() => {
    if (suggestion || !osmId) return;
    let active = true;
    findSuggestion(osmId).then((found) => active && setInfo(found));
    return () => {
      active = false;
    };
  }, [osmId, suggestion]);

  const [wiki, setWiki] = useState<WikiInfo | null>(null);
  useEffect(() => {
    if (!info) return;
    let active = true;
    loadWikiInfo(info).then((found) => active && setWiki(found));
    return () => {
      active = false;
    };
  }, [info]);

  // A suggestion that is already on the list shows the saved place instead.
  const saved =
    place ??
    (suggestion
      ? (places.find((item) => item.osmId === suggestion.osmId) ?? null)
      : null);
  const name = saved?.name ?? info?.name ?? "";
  const category = saved?.category ?? info?.category ?? "Outro";
  const knownAddress = saved?.address || info?.address || "";
  const latitude = saved?.latitude ?? info?.latitude ?? null;
  const longitude = saved?.longitude ?? info?.longitude ?? null;
  const color = categoryColor(category);
  // What the couple filled in wins over OpenStreetMap.
  const hours = saved?.hours
    ? [saved.hours]
    : openingHoursLines(info?.openingHours ?? null);
  const phone = saved?.phone || info?.phone || null;
  const instagram = instagramUrl(saved?.instagram) || info?.instagram || null;
  const website = saved?.website || info?.website || null;

  // No address in OpenStreetMap: look up the street at the pin, for free.
  const [autoAddress, setAutoAddress] = useState<string | null>(null);
  const savedId = saved?.id ?? null;
  useEffect(() => {
    if (knownAddress || latitude === null || longitude === null) return;
    let active = true;
    reverseGeocode(latitude, longitude).then((found) => {
      if (!active || !found) return;
      setAutoAddress(found);
      if (savedId) updatePlace(savedId, { address: found });
    });
    return () => {
      active = false;
    };
  }, [knownAddress, latitude, longitude, savedId, updatePlace]);
  const address = knownAddress || autoAddress || "";

  const [cover, setCover] = useState<string | null>(null);
  const coverId = saved?.coverPhotoId ?? null;
  useEffect(() => {
    if (!coverId) return;
    let active = true;
    getPhoto(coverId).then((data) => active && setCover(data));
    return () => {
      active = false;
    };
  }, [coverId, getPhoto]);
  const photo = (coverId ? cover : null) ?? wiki?.photo ?? null;
  const ownPhoto = !!(coverId && cover);
  const price = formatPrice(saved?.avgPrice ?? null);
  const target = { name, address, latitude, longitude };
  const incomplete = !phone || !instagram || hours.length === 0;
  const complete = () => {
    if (!saved && info)
      addPlace({
        name: info.name,
        address: info.address || autoAddress || "",
        category: info.category,
        status: "want",
        avgPrice: null,
        notes: "",
        latitude: info.latitude,
        longitude: info.longitude,
        visitedOn: null,
        osmId: info.osmId,
      });
    setEditing(true);
  };

  if (editing && saved)
    return <PlaceFormSheet place={saved} onClose={() => setEditing(false)} />;

  return (
    <Sheet
      title={name}
      subtitle={[category, info?.cuisine].filter(Boolean).join(" · ")}
      onClose={onClose}
    >
      <View
        style={{
          height: photo ? 200 : 120,
          borderRadius: 16,
          backgroundColor: `${color}14`,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            position: "absolute",
            width: 220,
            height: 220,
            borderRadius: 110,
            backgroundColor: `${color}12`,
            right: -50,
            top: -70,
          }}
        />
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            backgroundColor: palette.surface,
            alignItems: "center",
            justifyContent: "center",
            ...shadow,
          }}
        >
          <Icon
            name={CATEGORY_ICONS[category] || "location-outline"}
            size={30}
            color={color}
          />
        </View>
        {photo && (
          <>
            <Image
              source={{ uri: photo }}
              accessibilityLabel={`Foto de ${name}`}
              resizeMode="cover"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
              }}
            />
            <Text
              style={{
                position: "absolute",
                right: 10,
                bottom: 8,
                color: palette.white,
                fontSize: 11,
                textShadowColor: "rgba(0,0,0,0.6)",
                textShadowRadius: 4,
              }}
            >
              {ownPhoto ? "Foto de vocês" : "Foto: Wikimedia Commons"}
            </Text>
          </>
        )}
        {saved && (
          <View
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: palette.surface,
              borderRadius: 99,
              paddingHorizontal: 10,
              paddingVertical: 5,
            }}
          >
            <Icon
              name={saved.status === "been" ? "checkmark-circle" : "bookmark"}
              size={13}
              color={saved.status === "been" ? palette.been : palette.want}
            />
            <Text
              style={{ color: palette.text, fontSize: 12, fontWeight: "600" }}
            >
              {saved.status === "been" ? "Já fomos" : "Na lista Quero ir"}
            </Text>
          </View>
        )}
      </View>

      <View
        style={{
          flexDirection: "row",
          gap: 4,
          justifyContent: "space-between",
        }}
      >
        <Action
          primary
          icon="navigate"
          label="Rota"
          onPress={() => {
            // Shows the way on the app's own map; without a point, Google finds it.
            if (latitude === null || longitude === null)
              return open(directionsUrl(target));
            onClose();
            router.push({
              pathname: "/map",
              params: {
                lat: String(latitude),
                lon: String(longitude),
                nome: name,
              },
            });
          }}
        />
        <Action
          icon="logo-google"
          label="Google"
          onPress={() => open(googleMapsUrl(target))}
        />
        {instagram && (
          <Action
            icon="logo-instagram"
            label="Instagram"
            onPress={() => open(instagram)}
          />
        )}
        {website && (
          <Action
            icon="globe-outline"
            label="Site"
            onPress={() =>
              open(website.startsWith("http") ? website : `https://${website}`)
            }
          />
        )}
        {phone && (
          <Action
            icon="call-outline"
            label="Ligar"
            onPress={() => open(`tel:${phone.replace(/[^\d+]/g, "")}`)}
          />
        )}
      </View>

      {saved && (
        <Section title="Nossas anotações">
          {saved.status === "been" && Object.keys(saved.ratings).length > 0 && (
            <MemberRatings ratings={saved.ratings} size={18} />
          )}
          {saved.tags.length > 0 && (
            <Row icon="pricetags-outline">
              <TagLine tags={saved.tags} />
            </Row>
          )}
          <Row icon="pricetag-outline">
            <Text style={{ color: palette.text, fontSize: 14 }}>
              {price ? `${price} por pessoa` : "Valor médio ainda não anotado"}
            </Text>
          </Row>
          {saved.visitedOn && (
            <Row icon="calendar-outline">
              <Text style={{ color: palette.text, fontSize: 14 }}>
                {saved.visits.length > 1
                  ? `${saved.visits.length} visitas · a última em ${formatDay(saved.visitedOn)}`
                  : `Fomos em ${formatDay(saved.visitedOn)}`}
              </Text>
            </Row>
          )}
          {!!saved.notes && (
            <Row icon="chatbubble-outline">
              <Text
                style={{ color: palette.text, fontSize: 14, lineHeight: 20 }}
              >
                {saved.notes}
              </Text>
            </Row>
          )}
          {(onEdit || onVisit) && (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
              {onEdit && (
                <View style={{ flex: 1 }}>
                  <SecondaryButton
                    label="Editar"
                    icon="create-outline"
                    onPress={() => onEdit(saved)}
                  />
                </View>
              )}
              {onVisit && (
                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    label={saved.status === "want" ? "Fomos!" : "Nova visita"}
                    icon={saved.status === "want" ? "checkmark" : "add"}
                    color={palette.been}
                    onPress={() => onVisit(saved)}
                  />
                </View>
              )}
            </View>
          )}
          <Pressable
            accessibilityLabel={
              saved.status === "want" ? "Remover de Quero ir" : "Excluir lugar"
            }
            onPress={() => {
              if (!confirmRemove) return setConfirmRemove(true);
              deletePlace(saved.id);
              onClose();
            }}
            hitSlop={6}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 6,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Icon name="trash-outline" size={16} color={palette.danger} />
            <Text
              style={{ color: palette.danger, fontSize: 14, fontWeight: "700" }}
            >
              {confirmRemove
                ? saved.visits.length
                  ? "Apaga o diário também. Toque de novo"
                  : "Toque de novo para remover"
                : saved.status === "want"
                  ? "Remover de Quero ir"
                  : "Excluir lugar"}
            </Text>
          </Pressable>
        </Section>
      )}

      {saved && saved.visits.length > 0 && (
        <Section title="Diário do casal">
          <VisitDiary place={saved} />
        </Section>
      )}

      {!saved && suggestion && onAdd && (
        <PrimaryButton
          label="Adicionar em Quero ir"
          icon="bookmark-outline"
          onPress={() => onAdd(suggestion)}
        />
      )}

      {!!(info?.description || wiki?.extract) && (
        <Section title="Sobre">
          <Text style={{ color: palette.text, fontSize: 14, lineHeight: 21 }}>
            {info?.description || wiki?.extract}
          </Text>
          {!info?.description && wiki?.url && (
            <Pressable onPress={() => open(wiki.url!)}>
              <Text
                style={{
                  color: palette.brand,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                Ler mais na Wikipédia
              </Text>
            </Pressable>
          )}
        </Section>
      )}

      <Section title="Informações">
        {!!address && (
          <Row icon="location-outline">
            <Text style={{ color: palette.text, fontSize: 14, lineHeight: 20 }}>
              {address}
            </Text>
          </Row>
        )}
        {hours.length > 0 && (
          <Row icon="time-outline">
            {hours.map((line) => (
              <Text
                key={line}
                style={{ color: palette.text, fontSize: 14, lineHeight: 21 }}
              >
                {line}
              </Text>
            ))}
          </Row>
        )}
        {phone && (
          <Row icon="call-outline">
            <Text selectable style={{ color: palette.text, fontSize: 14 }}>
              {phone}
            </Text>
          </Row>
        )}
        {instagram && (
          <Row icon="logo-instagram">
            <Text
              style={{ color: palette.text, fontSize: 14 }}
              onPress={() => open(instagram)}
            >
              @{instagramHandle(instagram)}
            </Text>
          </Row>
        )}
        {!!info?.features.length && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 6,
              marginTop: 2,
            }}
          >
            {info.features.map((feature) => (
              <View
                key={feature}
                style={{
                  backgroundColor: palette.surfaceAlt,
                  borderRadius: 99,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                }}
              >
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 12,
                    fontWeight: "500",
                  }}
                >
                  {feature}
                </Text>
              </View>
            ))}
          </View>
        )}
        {!address && hours.length === 0 && !phone && (
          <Text style={{ color: palette.muted, fontSize: 14 }}>
            Ainda não temos endereço, horário ou telefone deste lugar.
          </Text>
        )}
        {(saved || info) && (
          <Pressable
            onPress={complete}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              marginTop: 2,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Icon
              name={incomplete ? "add-circle-outline" : "create-outline"}
              size={17}
              color={palette.brand}
            />
            <Text
              style={{ color: palette.brand, fontSize: 14, fontWeight: "700" }}
            >
              {incomplete
                ? saved
                  ? "Completar informações"
                  : "Salvar e completar informações"
                : "Editar informações"}
            </Text>
          </Pressable>
        )}
      </Section>

      <Pressable
        onPress={() => open(googleMapsUrl(target))}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 14,
          borderRadius: 16,
          backgroundColor: palette.brandSoft,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Icon name="images-outline" size={22} color={palette.brand} />
        <View style={{ flex: 1 }}>
          <Text
            style={{ color: palette.text, fontSize: 14, fontWeight: "700" }}
          >
            Fotos, avaliações e cardápio
          </Text>
          <Text style={{ color: palette.muted, fontSize: 13, marginTop: 2 }}>
            Abrir a página do lugar no Google Maps
          </Text>
        </View>
        <Icon name="open-outline" size={18} color={palette.brand} />
      </Pressable>
    </Sheet>
  );
}
