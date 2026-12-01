-- Run once in the Supabase SQL editor of each project (test first, then
-- main), after 016_admin_assign_session.sql. Does not depend on 015 or 017.
-- Every coach can read the program of every session, to see what was done
-- in the sessions led by the other coaches. Only the session's coach still
-- edits it (session_exercises_coach_crud is unchanged), and the restrictive
-- session_exercises_approved_only still applies.

begin;

create policy "session_exercises_coaches_select" on public.session_exercises
  for select to authenticated
  using (private.is_coach());

commit;
