import { useEffect, useState } from "react";
import { Image, Modal, Pressable, Text, View } from "react-native";
import { Avatar } from "@/components/place-sheets";
import { Icon, palette } from "@/components/places-ui";
import {
  formatDay,
  formatPrice,
  usePlaces,
  visitTotal,
  type Place,
  type Visit,
} from "@/lib/places-store";

/** Loads one diary photo, which may live in Firestore or on this device. */
export function DiaryPhoto({
  photoId,
  size = 72,
  onPress,
}: {
  photoId: string;
  size?: number;
  onPress?: (uri: string) => void;
}) {
  const { getPhoto } = usePlaces();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    getPhoto(photoId).then((data) => active && setUri(data));
    return () => {
      active = false;
    };
  }, [getPhoto, photoId]);
  return (
    <Pressable
      disabled={!uri || !onPress}
      onPress={() => uri && onPress?.(uri)}
      accessibilityLabel="Ver foto"
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: palette.surfaceAlt,
      }}
    >
      {uri && (
        <Image source={{ uri }} style={{ width: size, height: size }} />
      )}
    </Pressable>
  );
}

export function PhotoViewer({
  uri,
  onClose,
}: {
  uri: string;
  onClose: () => void;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        accessibilityLabel="Fechar foto"
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.88)",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{ width: "100%", height: "100%", maxWidth: 900 }}
        />
      </Pressable>
    </Modal>
  );
}

function VisitEntry({ place, visit }: { place: Place; visit: Visit }) {
  const { members, me, deleteVisit } = usePlaces();
  const [confirm, setConfirm] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const total = visitTotal(visit);
  const spent = total === null ? null : `${formatPrice(total)} no total`;
  const rated = members.filter((member) => visit.ratings[member.id]);
  return (
    <View
      style={{
        gap: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: palette.surfaceAlt,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="calendar-outline" size={15} color={palette.been} />
        <Text
          style={{
            flex: 1,
            color: palette.text,
            fontSize: 14,
            fontWeight: "700",
          }}
        >
          {formatDay(visit.date)}
        </Text>
        {spent && (
          <Text style={{ color: palette.muted, fontSize: 13 }}>
            {spent}
          </Text>
        )}
        <Pressable
          hitSlop={8}
          accessibilityLabel={confirm ? "Confirmar apagar visita" : "Apagar visita"}
          onPress={() => {
            if (!confirm) return setConfirm(true);
            deleteVisit(place.id, visit.id);
          }}
        >
          {confirm ? (
            <Text
              style={{ color: palette.danger, fontSize: 12, fontWeight: "700" }}
            >
              Apagar?
            </Text>
          ) : (
            <Icon name="trash-outline" size={16} color={palette.faint} />
          )}
        </Pressable>
      </View>
      {rated.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {rated.map((member) => (
            <View
              key={member.id}
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Avatar member={member} size={20} />
              <Text style={{ color: palette.text, fontSize: 13 }}>
                {member.id === me && members.length > 1 ? "Você" : member.name}{" "}
                <Text style={{ color: palette.star, fontWeight: "700" }}>
                  {"★".repeat(visit.ratings[member.id])}
                </Text>
              </Text>
            </View>
          ))}
        </View>
      )}
      {!!visit.comment && (
        <Text style={{ color: palette.text, fontSize: 14, lineHeight: 20 }}>
          {visit.comment}
        </Text>
      )}
      {visit.photoIds.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {visit.photoIds.map((photoId) => (
            <DiaryPhoto key={photoId} photoId={photoId} onPress={setViewing} />
          ))}
        </View>
      )}
      {viewing && (
        <PhotoViewer uri={viewing} onClose={() => setViewing(null)} />
      )}
    </View>
  );
}

/** The couple's visits to one place, newest first. */
export function VisitDiary({ place }: { place: Place }) {
  if (!place.visits.length) return null;
  return (
    <View style={{ gap: 0 }}>
      {place.visits.map((visit) => (
        <VisitEntry key={visit.id} place={place} visit={visit} />
      ))}
    </View>
  );
}
