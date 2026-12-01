import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";

import { Avatar } from "@/components/avatar";
import { useAuth } from "@/hooks/use-auth";
import {
  inactivePlayers,
  keyStats,
  openSlots,
  recentSessions,
  regularPlayers,
  upcomingSlots,
  type PastSession,
  type UpcomingSlot,
} from "@/lib/dashboard";
import { formatSessionLabel, formatShortDate, toISODate } from "@/lib/dates";
import { PROGRAM_TITLES_KEY, useProgramTitles } from "@/lib/queries/program";
import { personName, useCalendar, useClaimSession, type CalendarData } from "@/lib/queries/sessions";
import { Club } from "@/constants/club";

export function CoachDashboard() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const today = toISODate(new Date());
  const { data, isPending, isError, error, refetch, isRefetching } = useCalendar();

  if (isPending) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>Impossible de charger le tableau de bord : {error.message}</Text>
        <Pressable style={styles.primaryButton} onPress={() => refetch()}>
          <Text style={styles.primaryButtonText}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  const openCount = openSlots(data, today).length;
  const myId = profile?.id;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: PROGRAM_TITLES_KEY });
          }}
        />
      }>
      <UpcomingSessions data={data} today={today} myId={myId} />

      {/* Everything else stays one tap away, folded, to keep the screen light. */}
      <View style={styles.foldList}>
        <Collapsible
          title="Créneaux à pourvoir"
          badge={openCount > 0 ? String(openCount) : undefined}>
          <OpenSlots data={data} today={today} />
        </Collapsible>
        <Collapsible title="Séances réalisées">
          <RecentSessions data={data} today={today} myId={myId} />
        </Collapsible>
        <Collapsible title="Chiffres du mois">
          <KeyFigures data={data} today={today} myId={myId} />
        </Collapsible>
        <Collapsible title="Joueurs réguliers">
          <RegularPlayers data={data} today={today} />
        </Collapsible>
        <Collapsible title="À relancer" last>
          <PlayersToContact data={data} today={today} />
        </Collapsible>
      </View>
    </ScrollView>
  );
}

type SectionProps = { data: CalendarData; today: string };

function openCalendarOn(date: string) {
  router.push({ pathname: "/(coach)/calendar", params: { date } });
}

/** A folded row; its content is mounted (and its data loaded) only once opened. */
function Collapsible({
  title,
  badge,
  last = false,
  children,
}: {
  title: string;
  badge?: string;
  last?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View style={[styles.fold, !last && styles.foldDivider]}>
      <Pressable
        style={styles.foldHeader}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}>
        <Text style={styles.foldTitle}>{title}</Text>
        {badge && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        )}
        <Text style={styles.chevron}>{open ? "⌄" : "›"}</Text>
      </Pressable>
      {open && <View style={styles.foldBody}>{children}</View>}
    </View>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function KeyFigures({ data, today, myId }: SectionProps & { myId: string | undefined }) {
  const stats = keyStats(data, today, myId);
  const average =
    stats.averageAttendance === null ? "–" : stats.averageAttendance.toFixed(1).replace(".", ",");

  return (
    <View style={styles.tiles}>
      <StatTile value={String(stats.sessionsThisMonth)} label="Séances ce mois" />
      <StatTile value={String(stats.mineThisMonth)} label="Mes séances ce mois" />
      <StatTile value={average} label="Joueurs / séance (3 mois)" />
      <StatTile value={`${stats.activePlayers} / ${stats.totalPlayers}`} label="Joueurs actifs (30 j)" />
    </View>
  );
}

/** Choosing another coach (administrator) is done from the calendar. */
function OpenSlots({ data, today }: SectionProps) {
  const claim = useClaimSession();
  const slots = openSlots(data, today);

  if (slots.length === 0) {
    return <Text style={styles.muted}>Tous les créneaux des 4 prochaines semaines ont un coach ✅</Text>;
  }

  return (
    <>
      <Text style={styles.muted}>Sans coach dans les 4 prochaines semaines</Text>
      {slots.map(({ date, slot }) => {
        const pending =
          claim.isPending && claim.variables?.date === date && claim.variables?.slot === slot.key;
        return (
          <View key={`${date}-${slot.key}`} style={styles.openRow}>
            <Pressable style={styles.openLabel} onPress={() => openCalendarOn(date)}>
              <Text style={styles.listItem}>{formatSessionLabel(date, slot.key)}</Text>
            </Pressable>
            <Pressable
              style={styles.claimButton}
              disabled={claim.isPending}
              onPress={() => claim.mutate({ date, slot: slot.key })}>
              {pending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Me positionner</Text>
              )}
            </Pressable>
          </View>
        );
      })}
      {claim.error && <Text style={styles.error}>{claim.error.message}</Text>}
    </>
  );
}

function UpcomingSessions({ data, today, myId }: SectionProps & { myId: string | undefined }) {
  const slots = upcomingSlots(data, today, 3);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Prochaines séances</Text>
      {slots.map((item) => (
        <UpcomingRow key={`${item.date}-${item.slot.key}`} item={item} myId={myId} />
      ))}
      <Pressable style={styles.linkButton} onPress={() => router.push("/(coach)/calendar")}>
        <Text style={styles.linkText}>Voir le calendrier ›</Text>
      </Pressable>
    </View>
  );
}

function UpcomingRow({ item, myId }: { item: UpcomingSlot; myId: string | undefined }) {
  const { date, slot, session, coach } = item;
  const isMine = !!myId && session?.coach_id === myId;

  return (
    <Pressable
      style={styles.row}
      onPress={() => openCalendarOn(date)}
      accessibilityLabel={formatSessionLabel(date, slot.key)}>
      {coach ? <Avatar owner={coach} size={36} /> : <View style={styles.noCoachDot} />}
      <View style={styles.rowText}>
        <Text style={styles.listItem}>{formatSessionLabel(date, slot.key)}</Text>
        {session?.coach_id ? (
          <Text style={styles.muted}>
            {personName(coach)}
            {isMine && <Text style={styles.mine}> · vous</Text>}
          </Text>
        ) : (
          <Text style={styles.noCoach}>Sans coach</Text>
        )}
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function RecentSessions({ data, today, myId }: SectionProps & { myId: string | undefined }) {
  const sessions = recentSessions(data, today);
  const titles = useProgramTitles(sessions.map((s) => s.session.id));

  return (
    <>
      {sessions.length === 0 && <Text style={styles.muted}>Aucune séance passée pour l’instant.</Text>}
      {titles.isError && <Text style={styles.error}>{titles.error.message}</Text>}
      {sessions.map((item) => (
        <RecentRow
          key={item.session.id}
          item={item}
          myId={myId}
          titles={titles.data
            ?.filter((t) => t.session_id === item.session.id)
            .map((t) => t.title)}
        />
      ))}
      {sessions.length > 0 && (
        <Text style={styles.muted}>Touchez une séance pour voir le détail des exercices.</Text>
      )}
    </>
  );
}

function RecentRow({
  item,
  myId,
  titles,
}: {
  item: PastSession;
  myId: string | undefined;
  /** Undefined while loading. */
  titles: string[] | undefined;
}) {
  const { session, coach, presentCount } = item;
  const label = formatSessionLabel(session.date, session.slot);

  return (
    <Pressable style={styles.row} onPress={() => openCalendarOn(session.date)} accessibilityLabel={label}>
      {coach ? <Avatar owner={coach} size={36} /> : <View style={styles.unknownCoachDot} />}
      <View style={styles.rowText}>
        <Text style={styles.listItem}>{label}</Text>
        <Text style={styles.muted}>
          {personName(coach)}
          {session.coach_id === myId && <Text style={styles.mine}> · vous</Text>}
          {` · ${presentCount} présent${presentCount > 1 ? "s" : ""}`}
        </Text>
        {titles && (
          <Text style={titles.length > 0 ? styles.exercises : styles.muted} numberOfLines={2}>
            {titles.length > 0
              ? `${titles.length} exercice${titles.length > 1 ? "s" : ""} : ${titles.join(", ")}`
              : "Aucun exercice enregistré"}
          </Text>
        )}
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function RegularPlayers({ data, today }: SectionProps) {
  const players = regularPlayers(data, today);

  return (
    <>
      {players.length === 0 && <Text style={styles.muted}>Aucune présence enregistrée.</Text>}
      {players.map(({ player, count, lastDate }, index) => (
        <View key={player.id} style={styles.row}>
          <Text style={styles.rank}>{index + 1}</Text>
          <Avatar owner={player} size={36} />
          <View style={styles.rowText}>
            <Text style={styles.listItem}>{personName(player)}</Text>
            <Text style={styles.muted}>
              {count} {count > 1 ? "séances" : "séance"}, dernière le {formatShortDate(lastDate)}
            </Text>
          </View>
        </View>
      ))}
    </>
  );
}

function PlayersToContact({ data, today }: SectionProps) {
  const { lapsed, never } = inactivePlayers(data, today);

  return (
    <>
      <Text style={styles.muted}>Pas venus depuis plus de 3 semaines</Text>
      {lapsed.length === 0 && <Text style={styles.listItem}>Personne, bravo 👏</Text>}
      {lapsed.map(({ player, daysAgo, lastDate }) => (
        <View key={player.id} style={styles.row}>
          <Avatar owner={player} size={36} />
          <View style={styles.rowText}>
            <Text style={styles.listItem}>{personName(player)}</Text>
            <Text style={styles.muted}>
              Dernière venue il y a {daysAgo} jours ({formatShortDate(lastDate)})
            </Text>
          </View>
        </View>
      ))}
      {never.length > 0 && (
        <Text style={[styles.muted, styles.never]}>
          Jamais venus : {never.map(personName).join(", ")}
        </Text>
      )}
    </>
  );
}

const GREEN = "#1e8e5a";
const ORANGE = "#d97a00";
const BORDER = "#e2e5eb";

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  container: { padding: 16, gap: 16 },
  card: { borderWidth: 1, borderColor: BORDER, borderRadius: 12, padding: 14, gap: 10 },
  cardTitle: { fontSize: 18, fontWeight: "700" },
  foldList: { borderWidth: 1, borderColor: BORDER, borderRadius: 12, paddingHorizontal: 14 },
  fold: { paddingVertical: 2 },
  foldDivider: { borderBottomWidth: 1, borderBottomColor: BORDER },
  foldHeader: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 },
  foldTitle: { flex: 1, fontSize: 16, fontWeight: "600" },
  foldBody: { gap: 10, paddingBottom: 14 },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 7,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    flexBasis: "47%",
    flexGrow: 1,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  tileValue: { fontSize: 28, fontWeight: "700", color: Club.red },
  tileLabel: { fontSize: 13, color: "#556" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  rowText: { flex: 1 },
  rank: { width: 18, textAlign: "center", fontWeight: "700", color: "#667" },
  openRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  openLabel: { flex: 1, minHeight: 48, justifyContent: "center" },
  claimButton: {
    backgroundColor: GREEN,
    borderRadius: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  noCoachDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: ORANGE },
  unknownCoachDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#dfe3ea" },
  noCoach: { color: ORANGE, fontWeight: "600" },
  mine: { color: GREEN, fontWeight: "600" },
  chevron: { fontSize: 24, color: "#b5bac4", width: 18, textAlign: "center" },
  listItem: { fontSize: 16 },
  muted: { color: "#667" },
  exercises: { color: "#333", marginTop: 2 },
  never: { marginTop: 4 },
  linkButton: { minHeight: 44, justifyContent: "center", alignItems: "flex-end" },
  linkText: { color: Club.red, fontSize: 16, fontWeight: "600" },
  primaryButton: { backgroundColor: Club.red, borderRadius: 8, padding: 14, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  error: { color: "#c0392b" },
});
