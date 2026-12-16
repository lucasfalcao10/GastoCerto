import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { Chip, Field, Icon, PrimaryButton, SecondaryButton, Sheet, Stars, palette } from "@/components/places-ui";
import { getLoginUrl, startOAuthLogin } from "@/constants/oauth";
import { geocode } from "@/lib/discover";
import { CATEGORIES, CATEGORY_ICONS, emptyDraft, parsePrice, todayKey, usePlaces, type Place, type PlaceDraft, type PlaceStatus } from "@/lib/places-store";

function priceText(value: number | null) {
  return value === null ? "" : String(value).replace(".", ",");
}

/** Add or edit a place. */
export function PlaceFormSheet({ place, initialStatus = "want", onClose }: { place?: Place | null; initialStatus?: PlaceStatus; onClose: () => void }) {
  const { addPlace, updatePlace, deletePlace } = usePlaces();
  const [draft, setDraft] = useState<PlaceDraft>(() => (place ? { ...place } : emptyDraft(initialStatus)));
  const [price, setPrice] = useState(priceText(place?.avgPrice ?? null));
  const [locating, setLocating] = useState(false);
  const [locateMessage, setLocateMessage] = useState<string | null>(place?.latitude ? "Já está no mapa." : null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (changes: Partial<PlaceDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const locate = async () => {
    const query = draft.address.trim() || draft.name.trim();
    if (!query) return setLocateMessage("Escreva o nome ou o endereço primeiro.");
    setLocating(true);
    setLocateMessage(null);
    try {
      const found = await geocode(query);
      if (found) {
        set({ latitude: found.latitude, longitude: found.longitude });
        setLocateMessage(`Achei: ${found.label.split(",").slice(0, 3).join(",")}`);
      } else setLocateMessage("Não achei esse endereço. Tente com rua e número.");
    } catch {
      setLocateMessage("Sem internet para buscar o endereço agora.");
    } finally {
      setLocating(false);
    }
  };

  const save = async () => {
    if (!draft.name.trim()) return;
    let final: PlaceDraft = { ...draft, name: draft.name.trim(), address: draft.address.trim(), notes: draft.notes.trim(), avgPrice: parsePrice(price) };
    if (final.status === "been" && !final.visitedOn) final = { ...final, visitedOn: todayKey() };
    if (final.status === "want") final = { ...final, visitedOn: null };
    // Try to put it on the map on save when nobody pressed "Localizar".
    if (final.latitude === null && (final.address || final.name)) {
      try {
        const found = await geocode(final.address || final.name);
        if (found) final = { ...final, latitude: found.latitude, longitude: found.longitude };
      } catch {
        // Saving works without coordinates.
      }
    }
    if (place) updatePlace(place.id, final);
    else addPlace(final);
    onClose();
  };

  return (
    <Sheet eyebrow={place ? "EDITAR" : "NOVO LUGAR"} title={place ? place.name : "Adicionar lugar"} onClose={onClose}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Quero ir" icon="bookmark-outline" active={draft.status === "want"} color={palette.want} onPress={() => set({ status: "want" })} />
        <Chip label="Já fomos" icon="checkmark-circle-outline" active={draft.status === "been"} color={palette.been} onPress={() => set({ status: "been" })} />
      </View>
      <Field label="Nome" value={draft.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Pizzaria do bairro" />
      <View style={{ gap: 7 }}>
        <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>CATEGORIA</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CATEGORIES.map((category) => (
            <Chip key={category} label={category} icon={CATEGORY_ICONS[category]} active={draft.category === category} onPress={() => set({ category })} />
          ))}
        </ScrollView>
      </View>
      <Field
        label="Endereço"
        value={draft.address}
        onChangeText={(address) => set({ address, latitude: null, longitude: null })}
        placeholder="Rua, número, bairro"
        right={
          <Pressable accessibilityLabel="Localizar no mapa" onPress={locate} style={{ height: 48, paddingHorizontal: 12, borderRadius: 14, backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 }}>
            {locating ? <ActivityIndicator color={palette.brand} /> : <Icon name={draft.latitude !== null ? "checkmark-circle" : "locate-outline"} size={18} color={draft.latitude !== null ? palette.been : palette.brand} />}
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>Localizar</Text>
          </Pressable>
        }
      />
      {locateMessage && <Text style={{ color: palette.muted, fontSize: 12, marginTop: -8 }}>{locateMessage}</Text>}
      <Field label="Valor médio por pessoa (R$)" value={price} onChangeText={setPrice} placeholder="Ex.: 60" keyboardType="decimal-pad" />
      {draft.status === "been" && (
        <View style={{ gap: 9 }}>
          <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>NOSSA NOTA</Text>
          <Stars value={draft.rating} size={30} onChange={(rating) => set({ rating })} />
        </View>
      )}
      <Field label="Observações" value={draft.notes} onChangeText={(notes) => set({ notes })} placeholder="O que pedir, melhor horário, quem indicou..." multiline />
      <PrimaryButton label={place ? "Salvar alterações" : "Adicionar"} icon="checkmark" onPress={save} disabled={!draft.name.trim()} />
      {place && (
        <SecondaryButton
          label={confirmDelete ? "Toque de novo para excluir" : "Excluir lugar"}
          icon="trash-outline"
          color={palette.danger}
          onPress={() => {
            if (!confirmDelete) return setConfirmDelete(true);
            deletePlace(place.id);
            onClose();
          }}
        />
      )}
    </Sheet>
  );
}

/** Moves a place from "Quero ir" to "Já fomos" and asks for the rating. */
export function VisitSheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const { updatePlace } = usePlaces();
  const [rating, setRating] = useState<number | null>(place.rating);
  const [price, setPrice] = useState(priceText(place.avgPrice));
  const [notes, setNotes] = useState(place.notes);
  const [visitedToday, setVisitedToday] = useState(true);
  const save = () => {
    updatePlace(place.id, { status: "been", rating, avgPrice: parsePrice(price), notes: notes.trim(), visitedOn: visitedToday ? todayKey() : place.visitedOn ?? null });
    onClose();
  };
  return (
    <Sheet eyebrow="FOMOS!" title={`Como foi no ${place.name}?`} onClose={onClose}>
      <View style={{ gap: 9 }}>
        <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>NOSSA NOTA</Text>
        <Stars value={rating} size={34} onChange={setRating} />
      </View>
      <Field label="Quanto deu por pessoa (R$)" value={price} onChangeText={setPrice} placeholder="Ex.: 75" keyboardType="decimal-pad" />
      <Field label="Observações" value={notes} onChangeText={setNotes} placeholder="Voltaríamos? O que valeu a pena?" multiline />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Fomos hoje" active={visitedToday} onPress={() => setVisitedToday(true)} color={palette.been} />
        <Chip label="Sem data" active={!visitedToday} onPress={() => setVisitedToday(false)} color={palette.been} />
      </View>
      <PrimaryButton label="Mover para Já fomos" icon="checkmark-circle" color={palette.been} onPress={save} />
    </Sheet>
  );
}

function loginAvailable() {
  try {
    getLoginUrl();
    return true;
  } catch {
    return false;
  }
}

/** Explains and manages the shared list between the couple. */
export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { user, online, sharing, joinWithCode } = usePlaces();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const join = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await joinWithCode(code);
      setMessage("Pronto! Agora vocês veem a mesma lista.");
      setCode("");
    } catch (error) {
      setMessage(error instanceof Error && error.message.includes("INVITE_NOT_FOUND") ? "Código não encontrado. Confira as letras." : "Não deu pra entrar agora. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet eyebrow="A DOIS" title="Lista compartilhada" onClose={onClose}>
      {!user || !online ? (
        <>
          <Text style={{ color: palette.text, fontSize: 15, lineHeight: 22 }}>
            Por enquanto os lugares ficam salvos só neste aparelho. Entre com sua conta para salvar na nuvem e dividir a lista com sua namorada.
          </Text>
          {loginAvailable() ? (
            <PrimaryButton label="Entrar" icon="log-in-outline" onPress={() => startOAuthLogin().catch(() => setMessage("Não foi possível abrir o login agora."))} />
          ) : (
            <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>O login ainda não está ligado nesta versão do app. Até lá, cada aparelho guarda a sua própria lista.</Text>
          )}
        </>
      ) : (
        <>
          <View style={{ backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border, padding: 18, alignItems: "center", gap: 6 }}>
            <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.2 }}>CÓDIGO DA NOSSA LISTA</Text>
            <Text selectable style={{ color: palette.brand, fontSize: 34, fontWeight: "900", letterSpacing: 6 }}>{sharing?.inviteCode ?? "..."}</Text>
            <Text style={{ color: palette.muted, fontSize: 13 }}>{sharing && sharing.memberCount > 1 ? "Vocês dois já estão nesta lista." : "Só você está nesta lista por enquanto."}</Text>
          </View>
          <Text style={{ color: palette.text, fontSize: 14, lineHeight: 21 }}>
            Mande esse código para ela. No app dela, ela abre esta tela e digita o código abaixo. Os lugares que ela já tinha salvo vêm junto.
          </Text>
          <Field label="Entrar na lista de outra pessoa" value={code} onChangeText={(text) => setCode(text.toUpperCase())} placeholder="Código de 6 letras" />
          <PrimaryButton label={busy ? "Entrando..." : "Entrar na lista"} icon="people-outline" onPress={join} disabled={busy || code.trim().length < 6} />
        </>
      )}
      {message && <Text style={{ color: palette.muted, fontSize: 13 }}>{message}</Text>}
    </Sheet>
  );
}
