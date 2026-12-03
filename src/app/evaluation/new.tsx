import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import { Avatar } from "@/components/avatar";
import { RoleGuard } from "@/components/role-guard";
import { Club } from "@/constants/club";
import { formatDupr, levelLabel } from "@/lib/dupr";
import { PRINCIPLES, type PrincipleKey } from "@/lib/exercise-library";
import {
  useCreateDrillEvaluation,
  useCreateManualEvaluation,
  usePlayers,
  type UploadProgress,
} from "@/lib/queries/evaluations";

type Mode = "drill" | "manual";
type PickedVideo = { uri: string; durationMs: number | null };

const MAX_VIDEO_S = 300;

function formatDuration(ms: number | null) {
  if (!ms) return "durée inconnue";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
}

export default function NewEvaluationScreen() {
  return (
    <RoleGuard role="coach">
      <NewEvaluation />
    </RoleGuard>
  );
}

function NewEvaluation() {
  const [mode, setMode] = useState<Mode>("drill");
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [drillType, setDrillType] = useState<PrincipleKey | null>(null);
  const [notes, setNotes] = useState("");
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  const players = usePlayers();
  const createDrill = useCreateDrillEvaluation();
  const createManual = useCreateManualEvaluation();
  const busy = createDrill.isPending || createManual.isPending;

  // "julien" finds "Julien", "éloïse" finds "Eloise".
  const simplify = (text: string) =>
    text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const filtered = (players.data ?? []).filter((p) =>
    simplify(p.full_name ?? "").includes(simplify(search)),
  );
  const selectedPlayer = players.data?.find((p) => p.id === playerId);

  async function pickVideo(source: "camera" | "library") {
    setPickError(null);
    try {
      const permission =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPickError(
          source === "camera"
            ? "Autorisez l’accès à la caméra dans les réglages du téléphone."
            : "Autorisez l’accès aux vidéos dans les réglages du téléphone.",
        );
        return;
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["videos"],
        videoMaxDuration: MAX_VIDEO_S,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.IFrame1280x720,
      };
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setVideo({ uri: asset.uri, durationMs: asset.duration ?? null });
    } catch (e) {
      setPickError(e instanceof Error ? e.message : String(e));
    }
  }

  async function submit() {
    if (!playerId) return;
    if (mode === "manual") {
      const id = await createManual.mutateAsync({ playerId, drillType });
      router.replace(`/evaluation/${id}`);
      return;
    }
    if (!drillType || !video) return;
    const result = await createDrill.mutateAsync({
      playerId,
      drillType,
      contextNotes: notes,
      videoUri: video.uri,
      durationMs: video.durationMs,
      onProgress: setProgress,
    });
    router.replace({
      pathname: "/evaluation/[id]",
      params: result.analysisError ? { id: result.id, startError: result.analysisError } : { id: result.id },
    });
  }

  const tooLong = !!video?.durationMs && video.durationMs > (MAX_VIDEO_S + 30) * 1000;
  const canSubmit =
    !!playerId && !busy && (mode === "manual" || (!!drillType && !!video && Platform.OS !== "web"));
  const error = createDrill.error ?? createManual.error;
  // Says why the button is greyed out.
  const missing = [
    !playerId && "la personne évaluée",
    mode === "drill" && !drillType && "un exercice",
    mode === "drill" && !video && "une vidéo",
  ].filter(Boolean);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* ===== MODE ===== */}
      <View style={styles.modes}>
        {(
          [
            ["drill", "🎥 Exercice filmé", "Analyse par Claude"],
            ["manual", "✍️ Saisie manuelle", "Sans vidéo"],
          ] as const
        ).map(([key, label, caption]) => (
          <Pressable
            key={key}
            style={[styles.mode, mode === key && styles.modeOn]}
            onPress={() => setMode(key)}
            disabled={busy}>
            <Text style={[styles.modeLabel, mode === key && styles.modeLabelOn]}>{label}</Text>
            <Text style={[styles.muted, mode === key && styles.modeLabelOn]}>{caption}</Text>
          </Pressable>
        ))}
      </View>

      {/* ===== PLAYER ===== */}
      <Text style={styles.sectionTitle}>1. Personne évaluée</Text>
      {selectedPlayer ? (
        <View style={[styles.playerRow, styles.playerRowOn]}>
          <Avatar owner={selectedPlayer} size={36} />
          <View style={styles.flex}>
            <Text style={styles.playerName}>{selectedPlayer.full_name?.trim() || "Sans nom"}</Text>
            {(selectedPlayer.current_dupr || selectedPlayer.current_level) && (
              <Text style={styles.muted}>
                {[
                  formatDupr(selectedPlayer.current_dupr) && `DUPR ${formatDupr(selectedPlayer.current_dupr)}`,
                  levelLabel(selectedPlayer.current_level),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            )}
          </View>
          <Pressable onPress={() => setPlayerId(null)} disabled={busy} hitSlop={8}>
            <Text style={styles.link}>Changer</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un joueur ou un coach"
            style={styles.input}
          />
          {players.isPending && <ActivityIndicator />}
          {players.isError && <Text style={styles.error}>{players.error.message}</Text>}
          {players.isSuccess && filtered.length > 0 && (
            <Text style={styles.muted}>Touchez un nom pour le sélectionner.</Text>
          )}
          {players.isSuccess && filtered.length === 0 && (
            <Text style={styles.missing}>
              Personne ne correspond. Seuls les comptes validés apparaissent ici.
            </Text>
          )}
          {filtered.slice(0, 30).map((p) => (
            <Pressable key={p.id} style={styles.playerRow} onPress={() => setPlayerId(p.id)}>
              <Avatar owner={p} size={32} />
              <Text style={[styles.playerName, styles.flex]}>{p.full_name?.trim() || "Sans nom"}</Text>
              {p.role === "coach" && <Text style={styles.roleTag}>Coach</Text>}
            </Pressable>
          ))}
        </>
      )}

      {/* ===== PRINCIPLE ===== */}
      <Text style={styles.sectionTitle}>2. Exercice {mode === "manual" ? "(facultatif)" : ""}</Text>
      <View style={styles.chips}>
        {PRINCIPLES.map((p) => (
          <Pressable
            key={p.key}
            style={[styles.chip, drillType === p.key && styles.chipOn]}
            onPress={() => setDrillType(drillType === p.key ? null : p.key)}
            disabled={busy}>
            <Text style={[styles.chipText, drillType === p.key && styles.chipTextOn]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {mode === "drill" && (
        <>
          {/* ===== CONTEXT ===== */}
          <Text style={styles.sectionTitle}>3. Qui regarder ?</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="ex. t-shirt rouge, côté gauche du terrain, droitier"
            multiline
            style={[styles.input, styles.multiline]}
            editable={!busy}
          />

          {/* ===== VIDEO ===== */}
          <Text style={styles.sectionTitle}>4. Vidéo (idéalement 2 à 5 minutes)</Text>
          <View style={styles.protocol}>
            <Text style={styles.protocolTitle}>Pour une bonne analyse</Text>
            <Text style={styles.protocolText}>• Téléphone fixe (trépied ou appui), à l’horizontale</Text>
            <Text style={styles.protocolText}>• Filmer de côté, à hauteur de hanche</Text>
            <Text style={styles.protocolText}>• Le joueur en entier et le filet dans le cadre</Text>
            <Text style={styles.protocolText}>• Un seul exercice par vidéo, bonne lumière</Text>
          </View>

          {Platform.OS === "web" ? (
            <Text style={styles.error}>L’analyse vidéo se fait depuis l’application sur téléphone.</Text>
          ) : (
            <View style={styles.videoButtons}>
              <Pressable style={styles.secondaryButton} onPress={() => pickVideo("camera")} disabled={busy}>
                <Text style={styles.secondaryButtonText}>🎥 Filmer</Text>
              </Pressable>
              <Pressable style={styles.secondaryButton} onPress={() => pickVideo("library")} disabled={busy}>
                <Text style={styles.secondaryButtonText}>📁 Choisir une vidéo</Text>
              </Pressable>
            </View>
          )}
          {pickError && <Text style={styles.error}>{pickError}</Text>}
          {video && (
            <Text style={styles.videoInfo}>
              ✅ Vidéo prête · {formatDuration(video.durationMs)}
              {tooLong ? " — seules les images de toute la vidéo seront échantillonnées" : ""}
            </Text>
          )}
        </>
      )}

      {/* ===== SUBMIT ===== */}
      {error && <Text style={styles.error}>{error.message}</Text>}
      {progress && createDrill.isPending && (
        <View style={styles.progress}>
          <Text style={styles.muted}>
            Préparation des images : {progress.done} / {progress.total}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(100 * progress.done) / progress.total}%` }]} />
          </View>
          <Text style={styles.muted}>Gardez l’application ouverte pendant l’envoi.</Text>
        </View>
      )}
      <Pressable
        style={[styles.primaryButton, !canSubmit && styles.disabled]}
        disabled={!canSubmit}
        onPress={() => submit().catch(() => {})}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>
            {mode === "manual" ? "Créer l’évaluation" : "Envoyer et analyser"}
          </Text>
        )}
      </Pressable>
      {!busy && missing.length > 0 && (
        <Text style={styles.missing}>À compléter : {missing.join(", ")}</Text>
      )}
      {mode === "drill" && (
        <Text style={styles.footnote}>
          Seules ~100 images extraites sont envoyées ; la vidéo reste sur le téléphone. Analyse : 1 à 3 minutes.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 48 },
  sectionTitle: { fontSize: 18, fontWeight: "700", marginTop: 8 },
  muted: { color: "#666" },
  error: { color: "#c0392b" },
  flex: { flex: 1 },
  modes: { flexDirection: "row", gap: 10 },
  mode: { flex: 1, borderWidth: 1, borderColor: "#d0d4db", borderRadius: 10, padding: 12, gap: 2 },
  modeOn: { backgroundColor: Club.red, borderColor: Club.red },
  modeLabel: { fontSize: 16, fontWeight: "700" },
  modeLabelOn: { color: "#fff" },
  input: {
    borderWidth: 1,
    borderColor: "#d0d4db",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    backgroundColor: "#fff",
  },
  multiline: { minHeight: 60, textAlignVertical: "top" },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#e2e5eb",
    borderRadius: 8,
  },
  playerRowOn: { borderColor: Club.red, backgroundColor: Club.redLight },
  playerName: { fontSize: 16, fontWeight: "600" },
  link: { color: Club.red, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: "#d0d4db", borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: Club.red, borderColor: Club.red },
  chipText: { fontWeight: "600", color: "#333" },
  chipTextOn: { color: "#fff" },
  protocol: { backgroundColor: "#f7f7f8", borderRadius: 10, padding: 12, gap: 3 },
  protocolTitle: { fontWeight: "700", marginBottom: 2 },
  protocolText: { color: "#444" },
  videoButtons: { flexDirection: "row", gap: 10 },
  videoInfo: { color: "#1e8e5a", fontWeight: "600" },
  progress: { gap: 6 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: "#eee", overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: Club.red },
  primaryButton: { backgroundColor: Club.red, borderRadius: 8, padding: 14, alignItems: "center", marginTop: 8 },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: Club.red,
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  secondaryButtonText: { color: Club.red, fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  footnote: { color: "#888", fontSize: 12, textAlign: "center" },
  missing: { color: "#d97a00", fontWeight: "600", textAlign: "center" },
  roleTag: {
    color: Club.redDark,
    backgroundColor: Club.redLight,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: "hidden",
  },
});
