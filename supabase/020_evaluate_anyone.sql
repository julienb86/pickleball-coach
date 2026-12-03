-- Run once in the Supabase SQL editor of each project (test first, then
-- main), after 019_video_evaluations.sql.
-- A coach can evaluate any approved member of the club, coaches included
-- (019 allowed players only).

begin;

create function private.is_approved_member(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user_id and p.approved);
$$;
revoke all on function private.is_approved_member(uuid) from public;
grant execute on function private.is_approved_member(uuid) to authenticated;

drop policy "video_evaluations_coaches_all" on public.video_evaluations;
create policy "video_evaluations_coaches_all" on public.video_evaluations
  for all to authenticated
  using (private.is_coach())
  with check (private.is_coach() and private.is_approved_member(player_id));

commit;
