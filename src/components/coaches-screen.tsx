import { View } from "react-native";

import { Avatar } from "@/components/avatar";
import { AppText } from "@/components/ui/app-text";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Screen, ScreenError, ScreenLoading } from "@/components/ui/screen";
import { useAuth } from "@/hooks/use-auth";
import { formatSessionLabel, slotsOn, toISODate } from "@/lib/dates";
import { personName, useCalendar, type CalendarSession } from "@/lib/queries/sessions";

/** How many upcoming sessions are shown under each coach. */
const NEXT_SHOWN = 3;

/** Shared by the coach and player tabs: every coach, with their next sessions. */
export function CoachesScreen() {
  const myId = useAuth().profile?.id;
  const { data, isPending, isError, error, refetch, isRefetching } = useCalendar();
  const today = toISODate(new Date());

  if (isPending) return <ScreenLoading />;
  if (isError) {
    return <ScreenError message={`Impossible de charger les coachs : ${error.message}`} onRetry={refetch} />;
  }

  const coaches = data.people
    .filter((p) => p.role === "coach")
    .sort((a, b) => personName(a).localeCompare(personName(b), "fr"));

  return (
    <Screen
      title="Coachs"
      description={
        coaches.length === 0
          ? "Aucun coach pour l’instant."
          : `${coaches.length} coach${coaches.length > 1 ? "s" : ""} au club, avec leurs prochaines séances.`
      }
      refreshing={isRefetching}
      onRefresh={refetch}>
      <ListGroup>
        {coaches.map((coach) => {
          const next = upcoming(data.sessions, coach.id, today);
          return (
            <ListRow
              key={coach.id}
              title={`${personName(coach)}${coach.id === myId ? " (vous)" : ""}`}
              leading={<Avatar owner={coach} size={48} />}
              detail={
                next.length === 0 ? (
                  <AppText variant="secondary" tone="secondary">
                    Aucune séance prévue
                  </AppText>
                ) : (
                  <View>
                    {next.slice(0, NEXT_SHOWN).map((s) => (
                      <AppText key={s.id} variant="secondary" tone="secondary">
                        {formatSessionLabel(s.date, s.slot)}
                      </AppText>
                    ))}
                    {next.length > NEXT_SHOWN && (
                      <AppText variant="caption" tone="secondary">
                        et {next.length - NEXT_SHOWN} autre{next.length - NEXT_SHOWN > 1 ? "s" : ""}
                      </AppText>
                    )}
                  </View>
                )
              }
            />
          );
        })}
      </ListGroup>
    </Screen>
  );
}

/** The coach's sessions from today on, by date then by slot time. */
function upcoming(sessions: CalendarSession[], coachId: string, today: string): CalendarSession[] {
  const slotIndex = (s: CalendarSession) => slotsOn(s.date).findIndex((slot) => slot.key === s.slot);
  return sessions
    .filter((s) => s.coach_id === coachId && s.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || slotIndex(a) - slotIndex(b));
}
