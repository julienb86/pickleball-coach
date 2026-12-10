import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";

import { Avatar } from "@/components/avatar";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Disclosure, ListGroup, ListRow } from "@/components/ui/list";
import { Notice } from "@/components/ui/notice";
import { Screen, ScreenError, ScreenLoading } from "@/components/ui/screen";
import { Palette } from "@/constants/theme";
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

export function CoachDashboard() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const today = toISODate(new Date());
  const { data, isPending, isError, error, refetch, isRefetching } = useCalendar();

  if (isPending) return <ScreenLoading />;
  if (isError) {
    return (
      <ScreenError message={`Impossible de charger le tableau de bord : ${error.message}`} onRetry={refetch} />
    );
  }

  const myId = profile?.id;

  return (
    <Screen
      title="Tableau de bord"
      refreshing={isRefetching}
      onRefresh={() => {
        refetch();
        queryClient.invalidateQueries({ queryKey: PROGRAM_TITLES_KEY });
      }}>
      <View style={styles.block}>
        <ListGroup title="Prochaines séances">
          {upcomingSlots(data, today, 3).map((item) => (
            <UpcomingRow key={`${item.date}-${item.slot.key}`} item={item} myId={myId} />
          ))}
        </ListGroup>
        <Button
          label="Voir le calendrier"
          variant="quiet"
          size="compact"
          icon="calendar"
          onPress={() => router.push("/(coach)/calendar")}
          style={styles.start}
        />
      </View>

      {/* Everything else stays one tap away, folded, to keep the screen light. */}
      <ListGroup>
        <Disclosure title="Créneaux à pourvoir" count={openSlots(data, today).length}>
          <OpenSlots data={data} today={today} />
        </Disclosure>
        <Disclosure title="Séances réalisées">
          <RecentSessions data={data} today={today} myId={myId} />
        </Disclosure>
        <Disclosure title="Chiffres du mois">
          <KeyFigures data={data} today={today} myId={myId} />
        </Disclosure>
        <Disclosure title="Joueurs réguliers">
          <RegularPlayers data={data} today={today} />
        </Disclosure>
        <Disclosure title="À relancer">
          <PlayersToContact data={data} today={today} />
        </Disclosure>
      </ListGroup>
    </Screen>
  );
}

type SectionProps = { data: CalendarData; today: string };

function openCalendarOn(date: string) {
  router.push({ pathname: "/(coach)/calendar", params: { date } });
}

/** "Mélanie (vous)" for the signed-in coach. */
function coachName(coach: Parameters<typeof personName>[0], isMine: boolean) {
  return `${personName(coach)}${isMine ? " (vous)" : ""}`;
}

function UpcomingRow({ item, myId }: { item: UpcomingSlot; myId: string | undefined }) {
  const { date, slot, session, coach } = item;
  const isMine = !!myId && session?.coach_id === myId;

  return (
    <ListRow
      title={formatSessionLabel(date, slot.key)}
      subtitle={session?.coach_id ? coachName(coach, isMine) : "Sans coach"}
      leading={coach ? <Avatar owner={coach} size={36} /> : <View style={styles.noCoach} />}
      onPress={() => openCalendarOn(date)}
    />
  );
}

/** Choosing another coach (administrator) is done from the calendar. */
function OpenSlots({ data, today }: SectionProps) {
  const claim = useClaimSession();
  const slots = openSlots(data, today);

  if (slots.length === 0) {
    return <Notice tone="success">Tous les créneaux des 4 prochaines semaines ont un coach.</Notice>;
  }

  return (
    <>
      <AppText variant="secondary" tone="secondary">
        Sans coach dans les 4 prochaines semaines
      </AppText>
      {slots.map(({ date, slot }) => {
        const label = formatSessionLabel(date, slot.key);
        const pending = claim.isPending && claim.variables?.date === date && claim.variables?.slot === slot.key;
        return (
          <ListRow
            key={`${date}-${slot.key}`}
            compact
            title={label}
            onPress={() => openCalendarOn(date)}
            trailing={
              <Button
                label="Me positionner"
                size="compact"
                accessibilityLabel={`Me positionner sur ${label}`}
                loading={pending}
                disabled={claim.isPending && !pending}
                onPress={() => claim.mutate({ date, slot: slot.key })}
              />
            }
          />
        );
      })}
      {claim.error && <Notice tone="danger">{claim.error.message}</Notice>}
    </>
  );
}

function RecentSessions({ data, today, myId }: SectionProps & { myId: string | undefined }) {
  const sessions = recentSessions(data, today);
  const titles = useProgramTitles(sessions.map((s) => s.session.id));

  return (
    <>
      {sessions.length === 0 && (
        <AppText variant="secondary" tone="secondary">
          Aucune séance passée pour l’instant.
        </AppText>
      )}
      {titles.isError && <Notice tone="danger">{titles.error.message}</Notice>}
      {sessions.map((item) => (
        <RecentRow
          key={item.session.id}
          item={item}
          myId={myId}
          titles={titles.data?.filter((t) => t.session_id === item.session.id).map((t) => t.title)}
        />
      ))}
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

  return (
    <ListRow
      compact
      title={formatSessionLabel(session.date, session.slot)}
      subtitle={`${coachName(coach, session.coach_id === myId)}, ${presentCount} présent${presentCount > 1 ? "s" : ""}`}
      detail={
        titles && (
          <AppText variant="caption" tone="secondary" numberOfLines={2}>
            {titles.length > 0
              ? `${titles.length} exercice${titles.length > 1 ? "s" : ""} : ${titles.join(", ")}`
              : "Aucun exercice enregistré"}
          </AppText>
        )
      }
      leading={coach ? <Avatar owner={coach} size={36} /> : <View style={styles.unknownCoach} />}
      onPress={() => openCalendarOn(session.date)}
    />
  );
}

function KeyFigures({ data, today, myId }: SectionProps & { myId: string | undefined }) {
  const stats = keyStats(data, today, myId);
  const average = stats.averageAttendance === null ? "–" : stats.averageAttendance.toFixed(1).replace(".", ",");
  const figures = [
    ["Séances ce mois", String(stats.sessionsThisMonth)],
    ["Mes séances ce mois", String(stats.mineThisMonth)],
    ["Joueurs par séance, sur 3 mois", average],
    ["Joueurs actifs sur 30 jours", `${stats.activePlayers} sur ${stats.totalPlayers}`],
  ];

  return (
    <>
      {figures.map(([label, value]) => (
        <View key={label} style={styles.figure}>
          <AppText variant="secondary" tone="secondary" style={styles.figureLabel}>
            {label}
          </AppText>
          <AppText variant="bodyStrong" numeric>
            {value}
          </AppText>
        </View>
      ))}
    </>
  );
}

function RegularPlayers({ data, today }: SectionProps) {
  const players = regularPlayers(data, today);

  if (players.length === 0) {
    return (
      <AppText variant="secondary" tone="secondary">
        Aucune présence enregistrée.
      </AppText>
    );
  }

  return (
    <>
      {/* Ranked by attendance: the number is the rank. */}
      {players.map(({ player, count, lastDate }, index) => (
        <ListRow
          key={player.id}
          compact
          title={personName(player)}
          subtitle={`${count} ${count > 1 ? "séances" : "séance"}, dernière le ${formatShortDate(lastDate)}`}
          leading={
            <View style={styles.ranked}>
              <AppText variant="secondary" tone="secondary" numeric style={styles.rank}>
                {index + 1}
              </AppText>
              <Avatar owner={player} size={36} />
            </View>
          }
        />
      ))}
    </>
  );
}

function PlayersToContact({ data, today }: SectionProps) {
  const { lapsed, never } = inactivePlayers(data, today);

  return (
    <>
      <AppText variant="secondary" tone="secondary">
        Pas venus depuis plus de 3 semaines
      </AppText>
      {lapsed.length === 0 && (
        <Notice tone="success">Tous les joueurs sont venus ces 3 dernières semaines.</Notice>
      )}
      {lapsed.map(({ player, daysAgo, lastDate }) => (
        <ListRow
          key={player.id}
          compact
          title={personName(player)}
          subtitle={`Dernière venue il y a ${daysAgo} jours, le ${formatShortDate(lastDate)}`}
          leading={<Avatar owner={player} size={36} />}
        />
      ))}
      {never.length > 0 && (
        <AppText variant="secondary" tone="secondary">
          Jamais venus : {never.map(personName).join(", ")}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4 },
  start: { alignSelf: "flex-start" },
  // The calendar's "no coach" mark: an orange ring where the avatar would be.
  noCoach: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: Palette.warning },
  unknownCoach: { width: 36, height: 36, borderRadius: 18, backgroundColor: Palette.fill },
  figure: { flexDirection: "row", alignItems: "baseline", gap: 12, minHeight: 32 },
  figureLabel: { flex: 1 },
  ranked: { flexDirection: "row", alignItems: "center", gap: 10 },
  rank: { width: 18, textAlign: "center" },
});
