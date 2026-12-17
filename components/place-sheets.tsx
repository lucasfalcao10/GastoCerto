import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Chip, Field, FieldLabel, Icon, PrimaryButton, SecondaryButton, Segmented, Sheet, Stars, categoryColor, palette, shadow } from "@/components/places-ui";
import { geocode } from "@/lib/discover";
import { authOnSameSite } from "@/lib/firebase";
import { canPickPhotos, pickPhotos } from "@/lib/photos";
import { CATEGORIES, CATEGORY_ICONS, allTags, cleanTag, dayText, emptyDraft, formatPrice, formatRating, parseDay, parsePrice, todayKey, usePlaces, type Member, type Place, type PlaceDraft, type PlaceStatus } from "@/lib/places-store";

function priceText(value: number | null) {
  return value === null ? "" : String(value).replace(".", ",");
}

export function Avatar({ member, size = 28 }: { member: Member; size?: number }) {
  if (member.photoURL) return <Image source={{ uri: member.photoURL }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: palette.brandSoft, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: palette.brand, fontSize: size * 0.42, fontWeight: "700" }}>{member.name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

/** One row of stars for each person in the list, with the couple average. */
export function MemberRatings({ ratings, onChange, size = 26 }: { ratings: Record<string, number>; onChange?: (memberId: string, value: number) => void; size?: number }) {
  const { members, me } = usePlaces();
  const values = members.map((member) => ratings[member.id]).filter(Boolean);
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  return (
    <View style={{ gap: 12 }}>
      {members.map((member) => (
        <View key={member.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Avatar member={member} />
          <Text style={{ color: palette.text, fontSize: 14, fontWeight: "600", width: 78 }} numberOfLines={1}>
            {member.id === me && members.length > 1 ? "Você" : member.name}
          </Text>
          <Stars value={ratings[member.id] ?? null} size={size} onChange={onChange ? (value) => onChange(member.id, value) : undefined} />
        </View>
      ))}
      {members.length > 1 && (
        <Text style={{ color: palette.muted, fontSize: 13 }}>
          Média do casal: <Text style={{ color: palette.text, fontWeight: "700" }}>{average === null ? "—" : `${formatRating(Math.round(average * 10) / 10)} ★`}</Text>
        </Text>
      )}
    </View>
  );
}

/** Picks the couple's own tags for a place, or makes a new one. */
export function TagPicker({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const { places } = usePlaces();
  const [text, setText] = useState("");
  const options = [...new Set([...value, ...allTags(places)])];
  const toggle = (tag: string) => onChange(value.includes(tag) ? value.filter((item) => item !== tag) : [...value, tag]);
  const create = () => {
    const tag = cleanTag(text);
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setText("");
  };
  return (
    <View style={{ gap: 8 }}>
      <FieldLabel>Tags</FieldLabel>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((tag) => (
          <Chip key={tag} label={`#${tag}`} active={value.includes(tag)} color={palette.brand} onPress={() => toggle(tag)} />
        ))}
      </View>
      <Field
        value={text}
        onChangeText={setText}
        onSubmit={create}
        placeholder="Criar tag, ex.: rodízio"
        right={
          <Pressable accessibilityLabel="Criar tag" onPress={create} disabled={!cleanTag(text)} style={[{ height: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4, opacity: cleanTag(text) ? 1 : 0.5 }, shadow]}>
            <Icon name="add" size={18} color={palette.brand} />
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>Criar</Text>
          </Pressable>
        }
      />
    </View>
  );
}

/** Add or edit a place. */
export function PlaceFormSheet({ place, initialStatus = "want", onClose }: { place?: Place | null; initialStatus?: PlaceStatus; onClose: () => void }) {
  const { addPlace, updatePlace, deletePlace, setCoverPhoto, getPhoto } = usePlaces();
  // undefined: unchanged; null: removed; a data URL: a new photo.
  const [cover, setCover] = useState<string | null | undefined>(undefined);
  const [currentCover, setCurrentCover] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(!!place);
  useEffect(() => {
    if (!place?.coverPhotoId) return;
    let active = true;
    getPhoto(place.coverPhotoId).then((data) => active && setCurrentCover(data));
    return () => {
      active = false;
    };
  }, [getPhoto, place?.coverPhotoId]);
  const shownCover = cover === undefined ? currentCover : cover;
  const [draft, setDraft] = useState<PlaceDraft>(() => (place ? { ...place } : emptyDraft(initialStatus)));
  const [ratings, setRatings] = useState<Record<string, number>>(place?.ratings ?? {});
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
    let final: PlaceDraft = { ...draft, tags: draft.tags ?? [], name: draft.name.trim(), address: draft.address.trim(), notes: draft.notes.trim(), avgPrice: parsePrice(price), ratings: draft.status === "been" ? ratings : (place?.ratings ?? {}) };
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
    final = { ...final, phone: (final.phone ?? "").trim(), instagram: (final.instagram ?? "").trim(), website: (final.website ?? "").trim(), hours: (final.hours ?? "").trim() };
    const id = place ? place.id : addPlace(final);
    if (place) updatePlace(place.id, final);
    if (cover !== undefined) await setCoverPhoto(id, cover).catch(() => undefined);
    onClose();
  };

  return (
    <Sheet title={place ? "Editar lugar" : "Novo lugar"} subtitle={place ? place.name : "Um lugar que vocês querem conhecer ou já foram"} onClose={onClose}>
      <Segmented
        value={draft.status}
        onChange={(status) => set({ status })}
        options={[
          { value: "want", label: "Quero ir" },
          { value: "been", label: "Já fomos" },
        ]}
      />
      <Field label="Nome" value={draft.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Pizzaria do bairro" />
      <View style={{ gap: 7 }}>
        <FieldLabel>Categoria</FieldLabel>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CATEGORIES.map((category) => (
            <Chip key={category} label={category} icon={CATEGORY_ICONS[category]} active={draft.category === category} color={categoryColor(category)} onPress={() => set({ category })} />
          ))}
        </ScrollView>
      </View>
      <Field
        label="Endereço"
        value={draft.address}
        onChangeText={(address) => set({ address, latitude: null, longitude: null })}
        placeholder="Rua, número, bairro"
        right={
          <Pressable accessibilityLabel="Localizar no mapa" onPress={locate} style={[{ height: 48, paddingHorizontal: 12, borderRadius: 12, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 }, shadow]}>
            {locating ? <ActivityIndicator color={palette.brand} /> : <Icon name={draft.latitude !== null ? "checkmark-circle" : "locate-outline"} size={18} color={draft.latitude !== null ? palette.been : palette.brand} />}
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>Localizar</Text>
          </Pressable>
        }
      />
      {locateMessage && <Text style={{ color: draft.latitude !== null ? palette.been : palette.muted, fontSize: 12, marginTop: -10 }}>{locateMessage}</Text>}
      <Field label="Valor médio por pessoa (R$)" value={price} onChangeText={setPrice} placeholder="Ex.: 60" keyboardType="decimal-pad" />
      {draft.status === "been" && (
        <View style={{ gap: 10 }}>
          <FieldLabel>Notas</FieldLabel>
          <MemberRatings ratings={ratings} onChange={(id, value) => setRatings((current) => ({ ...current, [id]: value }))} />
        </View>
      )}
      <TagPicker value={draft.tags ?? []} onChange={(tags) => set({ tags })} />
      {moreOpen ? (
        <View style={{ gap: 14 }}>
          <FieldLabel>Informações do lugar</FieldLabel>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="Telefone" value={draft.phone ?? ""} onChangeText={(phone) => set({ phone })} placeholder="(18) 3222-0000" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Instagram" value={draft.instagram ?? ""} onChangeText={(instagram) => set({ instagram })} placeholder="@perfil" />
            </View>
          </View>
          <Field label="Horário" value={draft.hours ?? ""} onChangeText={(hours) => set({ hours })} placeholder="Ex.: ter a dom, 18h às 23h" />
          <Field label="Site ou cardápio" value={draft.website ?? ""} onChangeText={(website) => set({ website })} placeholder="Link do site ou do cardápio" />
          <View style={{ gap: 8 }}>
            <FieldLabel>Foto do lugar</FieldLabel>
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              {shownCover ? (
                <View>
                  <Image source={{ uri: shownCover }} style={{ width: 96, height: 72, borderRadius: 12 }} />
                  <Pressable accessibilityLabel="Tirar foto do lugar" onPress={() => setCover(null)} style={{ position: "absolute", top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: palette.text, alignItems: "center", justifyContent: "center" }}>
                    <Icon name="close" size={14} color={palette.white} />
                  </Pressable>
                </View>
              ) : null}
              {canPickPhotos ? (
                <Pressable
                  accessibilityLabel="Escolher foto do lugar"
                  onPress={async () => {
                    const [picked] = await pickPhotos(1);
                    if (picked) setCover(picked);
                  }}
                  style={{ width: 96, height: 72, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.faint, alignItems: "center", justifyContent: "center", gap: 2 }}
                >
                  <Icon name="camera-outline" size={20} color={palette.muted} />
                  <Text style={{ color: palette.muted, fontSize: 11 }}>{shownCover ? "Trocar" : "Escolher"}</Text>
                </Pressable>
              ) : (
                <Text style={{ color: palette.muted, fontSize: 12 }}>Para escolher uma foto, abra o app pelo navegador.</Text>
              )}
            </View>
          </View>
        </View>
      ) : (
        <Pressable onPress={() => setMoreOpen(true)} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="add-circle-outline" size={17} color={palette.brand} />
          <Text style={{ color: palette.brand, fontSize: 14, fontWeight: "700" }}>Telefone, Instagram, horário e foto</Text>
        </Pressable>
      )}
      <Field label="Observações" value={draft.notes} onChangeText={(notes) => set({ notes })} placeholder="O que pedir, melhor horário, quem indicou..." multiline />
      <PrimaryButton label={place ? "Salvar alterações" : "Salvar lugar"} icon="checkmark" onPress={save} disabled={!draft.name.trim()} />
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

const MAX_PHOTOS = 6;

/** Records a visit in the diary: date, each one's rating, what was spent, a comment and photos. */
export function VisitSheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const { addVisit } = usePlaces();
  const [date, setDate] = useState(dayText(todayKey()));
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [total, setTotal] = useState("");
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const day = parseDay(date);

  const save = async () => {
    if (!day) return setError("Use a data no formato dd/mm/aaaa.");
    setBusy(true);
    setError(null);
    try {
      const paid = parsePrice(total);
      await addVisit(place.id, { date: day, comment: comment.trim(), total: paid, spent: paid === null ? null : Math.round((paid / 2) * 100) / 100, ratings }, photos);
      onClose();
    } catch {
      setError("Não deu pra salvar agora. Confira a internet e tente de novo.");
      setBusy(false);
    }
  };

  return (
    <Sheet title={place.visits.length ? "Nova visita" : "Como foi?"} subtitle={place.name} onClose={onClose}>
      <View style={{ gap: 10 }}>
        <FieldLabel>Notas</FieldLabel>
        <MemberRatings ratings={ratings} onChange={(id, value) => setRatings((current) => ({ ...current, [id]: value }))} size={30} />
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="Data" value={date} onChangeText={setDate} placeholder="dd/mm/aaaa" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Gasto total (R$)" value={total} onChangeText={setTotal} placeholder={place.avgPrice ? `Ex.: ${Math.round(place.avgPrice * 2)}` : "Ex.: 150"} keyboardType="decimal-pad" />
        </View>
      </View>
      <Text style={{ color: palette.muted, fontSize: 12, marginTop: -8 }}>
        {parsePrice(total) !== null ? `Quanto vocês dois gastaram juntos. Dá ${formatPrice(Math.round((parsePrice(total)! / 2) * 100) / 100)} por pessoa.` : "Quanto vocês dois gastaram juntos, contando tudo."}
      </Text>
      <Field label="Comentário" value={comment} onChangeText={setComment} placeholder="O que pediram? Voltariam?" multiline />
      <View style={{ gap: 8 }}>
        <FieldLabel>Fotos</FieldLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {photos.map((photo, index) => (
            <View key={index}>
              <Image source={{ uri: photo }} style={{ width: 76, height: 76, borderRadius: 12 }} />
              <Pressable accessibilityLabel="Tirar foto" onPress={() => setPhotos(photos.filter((_, i) => i !== index))} style={{ position: "absolute", top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: palette.text, alignItems: "center", justifyContent: "center" }}>
                <Icon name="close" size={14} color={palette.white} />
              </Pressable>
            </View>
          ))}
          {canPickPhotos && photos.length < MAX_PHOTOS && (
            <Pressable
              accessibilityLabel="Adicionar fotos"
              onPress={async () => setPhotos([...photos, ...(await pickPhotos(MAX_PHOTOS - photos.length))])}
              style={{ width: 76, height: 76, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.faint, alignItems: "center", justifyContent: "center", gap: 2 }}
            >
              <Icon name="camera-outline" size={22} color={palette.muted} />
              <Text style={{ color: palette.muted, fontSize: 11 }}>Adicionar</Text>
            </Pressable>
          )}
        </View>
        {!canPickPhotos && <Text style={{ color: palette.muted, fontSize: 12 }}>Para anexar fotos, abra o app pelo navegador.</Text>}
      </View>
      {error && <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text>}
      <PrimaryButton label={busy ? "Salvando..." : "Salvar no diário"} icon="book-outline" color={palette.been} onPress={save} disabled={busy} />
    </Sheet>
  );
}

const LOGIN_HELP = authOnSameSite
  ? "Não deu pra entrar com o Google. Se abriu pelo WhatsApp ou Instagram, toque nos três pontinhos e escolha abrir no Safari ou no Chrome, e tente de novo."
  : "Não deu pra entrar com o Google por este link. Use o link nossos-roles.lucas-foguetinho1.workers.dev, aberto no Safari ou no Chrome.";

/** Sign-in and invite code for sharing one list between the couple. */
export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { user, mode, cloudAvailable, members, me, inviteCode, signIn, signOut, joinWithCode, loginFailed, clearLoginFailed } = usePlaces();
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
      setMessage(error instanceof Error && error.message.includes("INVITE_NOT_FOUND") ? "Código não encontrado. Confira as letras." : "Não deu pra entrar nessa lista. Confira o código.");
    } finally {
      setBusy(false);
    }
  };
  const login = async () => {
    setMessage(null);
    clearLoginFailed();
    try {
      await signIn();
    } catch {
      setMessage(LOGIN_HELP);
    }
  };
  // Coming back from a Google page that failed (for example inside WhatsApp).
  const shownMessage = message ?? (loginFailed ? LOGIN_HELP : null);

  return (
    <Sheet title="Lista a dois" subtitle="Vocês dois vendo e editando os mesmos lugares" onClose={onClose}>
      {!cloudAvailable ? (
        <Text style={{ color: palette.text, fontSize: 15, lineHeight: 23 }}>A lista compartilhada ainda não está ligada neste app. Por enquanto, cada aparelho guarda a sua própria lista.</Text>
      ) : mode === "local" || !user ? (
        <>
          <Text style={{ color: palette.text, fontSize: 15, lineHeight: 23 }}>Entre com sua conta Google para salvar a lista na nuvem e dividir com o seu amor. O que você já salvou neste aparelho vai junto.</Text>
          <PrimaryButton label="Entrar com Google" icon="logo-google" onPress={login} />
        </>
      ) : (
        <>
          <View style={[{ backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border, padding: 16, gap: 12 }, shadow]}>
            <Text style={{ color: palette.muted, fontSize: 13, fontWeight: "600" }}>Quem está na lista</Text>
            {members.map((member) => (
              <View key={member.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Avatar member={member} size={32} />
                <Text style={{ color: palette.text, fontSize: 15, fontWeight: "600" }}>{member.id === me ? `${member.name} (você)` : member.name}</Text>
              </View>
            ))}
          </View>
          {members.length < 2 && (
            <>
              <View style={[{ backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border, padding: 18, alignItems: "center", gap: 6 }, shadow]}>
                <Text style={{ color: palette.muted, fontSize: 13, fontWeight: "600" }}>Código da nossa lista</Text>
                <Text selectable style={{ color: palette.brand, fontSize: 34, fontWeight: "900", letterSpacing: 6 }}>
                  {inviteCode ?? "..."}
                </Text>
              </View>
              <Text style={{ color: palette.text, fontSize: 14, lineHeight: 21 }}>Mande esse código para ela. No celular dela, ela entra com o Google, abre esta tela e digita o código abaixo. Os lugares que ela já tinha salvo vêm junto.</Text>
              <Field label="Entrar na lista de outra pessoa" value={code} onChangeText={(text) => setCode(text.toUpperCase())} placeholder="Código de 6 letras" />
              <PrimaryButton label={busy ? "Entrando..." : "Entrar na lista"} icon="people-outline" onPress={join} disabled={busy || code.trim().length < 6} />
            </>
          )}
          <SecondaryButton label="Sair da conta" icon="log-out-outline" onPress={() => signOut()} />
        </>
      )}
      {shownMessage && <Text style={{ color: palette.muted, fontSize: 13, lineHeight: 19 }}>{shownMessage}</Text>}
    </Sheet>
  );
}
