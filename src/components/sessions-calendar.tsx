import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";

import { AdminCoachPicker } from "@/components/admin-coach-picker";
import { Avatar } from "@/components/avatar";
import { ProgramReadOnly, SessionProgram } from "@/components/session-program";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Card, Section } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { IconButton } from "@/components/ui/icon-button";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Notice } from "@/components/ui/notice";
import { Screen, ScreenError, ScreenLoading } from "@/components/ui/screen";
import { Palette } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import {
  formatLongDate,
  formatSessionLabel,
  formatShortDate,
  isSessionDay,
  monthGrid,
  monthLabel,
  nextSessionDate,
  parseISODate,
  slotsOn,
  toISODate,
  type Slot,
} from "@/lib/dates";
import {
  participationSummary,
  personName,
  sessionFor,
  useCalendar,
  useClaimSession,
  useReleaseSession,
  useSetPresence,
  type CalendarData,
} from "@/lib/queries/sessions";

const WEEKDAY_HEADERS = ["L", "M", "M", "J", "V", "S", "D"];
const WEEKDAY_NAMES = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function SessionsCalendar() {
  const { profile } = useAuth();
  const today = toISODate(new Date());
  const { data, isPending, isError, error, refetch, isRefetching } = useCalendar();

  const [selected, setSelected] = useState(() => nextSessionDate(today));
  const [view, setView] = useState(() => {
    const d = parseISODate(nextSessionDate(today));
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // Opened on a given day (e.g. from the dashboard). Applied whenever the
  // parameter changes, not only as initial state: a tab screen stays mounted
  // between two visits.
  const { date: requestedDate } = useLocalSearchParams<{ date?: string }>();
  const [appliedDate, setAppliedDate] = useState<string | undefined>();
  if (requestedDate !== appliedDate) {
    setAppliedDate(requestedDate);
    if (requestedDate && isSessionDay(requestedDate)) {
      setSelected(requestedDate);
      const d = parseISODate(requestedDate);
      setView({ year: d.getFullYear(), month: d.getMonth() });
    }
  }

  function changeMonth(delta: number) {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  if (isPending) return <ScreenLoading />;
  if (isError) {
    return <ScreenError message={`Impossible de charger le calendrier : ${error.message}`} onRetry={refetch} />;
  }

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <Card style={styles.calendar}>
        <View style={styles.monthHeader}>
          <IconButton icon="chevronLeft" label="Mois précédent" onPress={() => changeMonth(-1)} />
          <AppText variant="section" accessibilityRole="header">
            {monthLabel(view.year, view.month)}
          </AppText>
          <IconButton icon="chevronRight" label="Mois suivant" onPress={() => changeMonth(1)} />
        </View>

        <View>
          <View style={styles.week}>
            {WEEKDAY_HEADERS.map((label, index) => (
              <AppText
                key={index}
                variant="caption"
                tone="secondary"
                style={styles.weekday}
                accessibilityLabel={WEEKDAY_NAMES[index]}>
                {label}
              </AppText>
            ))}
          </View>
          {monthGrid(view.year, view.month).map((week, index) => (
            <View key={index} style={styles.week}>
              {week.map((date, dayIndex) => (
                <DayCell
                  key={dayIndex}
                  date={date}
                  today={today}
                  data={data}
                  selected={date === selected}
                  onSelect={setSelected}
                />
              ))}
            </View>
          ))}
        </View>

        <View style={styles.legend}>
          <LegendItem style={styles.covered} label="Coach prévu" />
          <LegendItem style={styles.open} label="Sans coach" />
          <LegendItem style={styles.past} label="Passée" />
        </View>
      </Card>

      <DayDetail
        key={selected}
        date={selected}
        today={today}
        data={data}
        myId={profile?.id}
        isCoach={profile?.role === "coach"}
      />
    </Screen>
  );
}

function DayCell({
  date,
  today,
  data,
  selected,
  onSelect,
}: {
  date: string | null;
  today: string;
  data: CalendarData;
  selected: boolean;
  onSelect: (date: string) => void;
}) {
  if (!date) return <View style={styles.day} />;

  const dayNumber = parseISODate(date).getDate();
  if (!isSessionDay(date)) {
    return (
      <View style={styles.day} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <AppText variant="secondary" style={styles.dayOff} numeric>
          {dayNumber}
        </AppText>
      </View>
    );
  }

  // Green only when every slot of the day has its coach.
  const hasCoach = slotsOn(date).every((slot) => !!sessionFor(data, date, slot.key)?.coach_id);
  const isPast = date < today;
  const status = isPast ? "passée" : hasCoach ? "coach prévu" : "sans coach";

  return (
    <Pressable
      style={styles.day}
      onPress={() => onSelect(date)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${formatLongDate(date)}, ${status}`}>
      {/* The selected day gets a dark ring around its colored bubble, so its status stays visible. */}
      <View style={[styles.ring, selected && styles.ringSelected]}>
        <View style={[styles.bubble, isPast ? styles.past : hasCoach ? styles.covered : styles.open]}>
          <AppText
            variant="bodyStrong"
            numeric
            style={{ color: !isPast && hasCoach ? Palette.onAccent : Palette.ink }}>
            {dayNumber}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

function LegendItem({ style, label }: { style: ViewStyle; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, style]} />
      <AppText variant="caption" tone="secondary">
        {label}
      </AppText>
    </View>
  );
}

function DayDetail({
  date,
  today,
  data,
  myId,
  isCoach,
}: {
  date: string;
  today: string;
  data: CalendarData;
  myId: string | undefined;
  isCoach: boolean;
}) {
  const slots = slotsOn(date);

  return (
    <>
      <Section title={capitalize(formatLongDate(date))}>
        {slots.map((slot) => (
          <SlotDetail
            key={slot.key}
            date={date}
            slot={slot}
            showLabel={slots.length > 1}
            today={today}
            data={data}
            myId={myId}
            isCoach={isCoach}
          />
        ))}
      </Section>
      {date >= today && <PreviousParticipants data={data} today={today} />}
    </>
  );
}

/** One session: its coach, its program and its attendance. */
function SlotDetail({
  date,
  slot,
  showLabel,
  today,
  data,
  myId,
  isCoach,
}: {
  date: string;
  slot: Slot;
  showLabel: boolean;
  today: string;
  data: CalendarData;
  myId: string | undefined;
  isCoach: boolean;
}) {
  const claim = useClaimSession();
  const release = useReleaseSession();
  const setPresence = useSetPresence();

  const session = sessionFor(data, date, slot.key);
  const coach = data.people.find((p) => p.id === session?.coach_id);
  const isUpcoming = date >= today;
  const isMine = !!myId && session?.coach_id === myId;
  const canMark = isMine && date <= today;
  const ref = { date, slot: slot.key };

  const players = data.people
    .filter((p) => p.role === "player")
    .sort((a, b) => personName(a).localeCompare(personName(b), "fr"));
  const presentIds = new Set(
    data.presences.filter((p) => p.session_id === session?.id).map((p) => p.player_id),
  );
  const presentPlayers = players.filter((p) => presentIds.has(p.id));
  const mutationError = claim.error ?? release.error ?? setPresence.error;

  return (
    <Card>
      {showLabel && slot.label && (
        <AppText variant="bodyStrong" tone="accent">
          {slot.label}
        </AppText>
      )}

      <View style={styles.coachRow}>
        {coach ? <Avatar owner={coach} size={40} /> : <View style={styles.noCoach} />}
        <View style={styles.flex}>
          <AppText variant="caption" tone="secondary">
            Coach
          </AppText>
          <AppText variant="bodyStrong">
            {session?.coach_id ? `${personName(coach)}${isMine ? " (vous)" : ""}` : "Aucun pour l’instant"}
          </AppText>
        </View>
      </View>

      {isCoach && isUpcoming && !session?.coach_id && (
        <Button
          label={showLabel ? `Me positionner sur ${slot.label}` : "Me positionner comme coach"}
          loading={claim.isPending}
          onPress={() => claim.mutate(ref)}
        />
      )}

      {isUpcoming && isMine && (
        <Button
          label={showLabel ? "Me retirer de ce créneau" : "Me retirer de cette séance"}
          variant="secondary"
          loading={release.isPending}
          onPress={() => release.mutate(ref)}
        />
      )}

      {isCoach && isUpcoming && <AdminCoachPicker data={data} date={date} slot={slot.key} />}

      {mutationError && <Notice tone="danger">{mutationError.message}</Notice>}

      {isMine && session && (
        <SessionProgram sessionId={session.id} dateLabel={formatSessionLabel(date, slot.key)} />
      )}

      {/* Sessions held by another coach: every coach can see what was done. */}
      {isCoach && !isMine && !isUpcoming && session && <ProgramReadOnly sessionId={session.id} />}

      {canMark && session && (
        <View style={styles.part}>
          <AppText variant="bodyStrong">
            Présents : {presentPlayers.length} sur {players.length}
          </AppText>
          {players.length === 0 && (
            <AppText variant="secondary" tone="secondary">
              Aucun joueur inscrit pour l’instant.
            </AppText>
          )}
          <View style={styles.chips}>
            {players.map((player) => {
              const present = presentIds.has(player.id);
              return (
                <Chip
                  key={player.id}
                  role="checkbox"
                  label={personName(player)}
                  leading={<Avatar owner={player} size={32} />}
                  selected={present}
                  onPress={() =>
                    setPresence.mutate({ sessionId: session.id, playerId: player.id, present: !present })
                  }
                />
              );
            })}
          </View>
        </View>
      )}

      {!canMark && date < today && (
        <View style={styles.part}>
          <AppText variant="bodyStrong">Présents</AppText>
          {presentPlayers.length === 0 ? (
            <AppText variant="secondary" tone="secondary">
              Aucune présence enregistrée.
            </AppText>
          ) : (
            presentPlayers.map((player) => (
              <ListRow key={player.id} compact title={personName(player)} leading={<Avatar owner={player} size={32} />} />
            ))
          )}
        </View>
      )}
    </Card>
  );
}

function PreviousParticipants({ data, today }: { data: CalendarData; today: string }) {
  const participants = participationSummary(data, today);

  if (participants.length === 0) {
    return (
      <Section title="Joueurs déjà venus">
        <AppText variant="secondary" tone="secondary">
          Aucune participation enregistrée.
        </AppText>
      </Section>
    );
  }

  return (
    <ListGroup title="Joueurs déjà venus">
      {participants.map(({ player, count, lastDate }) => (
        <ListRow
          key={player.id}
          title={personName(player)}
          subtitle={`${count} ${count > 1 ? "séances" : "séance"}, dernière le ${formatShortDate(lastDate)}`}
          leading={<Avatar owner={player} size={36} />}
        />
      ))}
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 8, paddingHorizontal: 8 },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", paddingVertical: 4 },
  day: { flex: 1, height: 48, alignItems: "center", justifyContent: "center" },
  dayOff: { color: Palette.inkTertiary },
  ring: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  ringSelected: { borderColor: Palette.ink },
  bubble: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  past: { backgroundColor: Palette.fill },
  covered: { backgroundColor: Palette.success },
  open: { backgroundColor: Palette.surface, borderWidth: 2, borderColor: Palette.warning },
  legend: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 16, paddingBottom: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  coachRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  noCoach: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: Palette.warning },
  flex: { flex: 1 },
  part: { gap: 8, paddingTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
