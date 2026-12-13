-- Run once in the Supabase SQL editor of each project (test first, then
-- main), after 020_evaluate_anyone.sql.
-- Fixes found during a security review. Each "drop policy" names a policy
-- the earlier scripts created: if one is missing, the whole script stops,
-- rather than leave a weaker policy next to the new one.

begin;

-- ========== PROFILES ==========
-- The app only changes the avatar. The update right on every column (from
-- schema.sql) let anyone rewrite their profile through the API, for example
-- take another member's name once approved (the administrator approves an
-- account on its name). Role, approval and level stay guarded by the trigger.
revoke update on public.profiles from authenticated;
grant update (avatar_photo_at, avatar_emoji) on public.profiles to authenticated;

-- The name sent at signup is shown to everyone and put in the administrator's
-- email. "not valid": existing rows are not checked, new ones are.
alter table public.profiles
  add constraint profiles_full_name_length check (char_length(full_name) <= 100) not valid;

-- ========== FORMER COACHES ==========
-- 013 shut a demoted coach out of the attendance and program of the sessions
-- they led. They could still edit those sessions' location and notes, and
-- delete the ratings and goals they had written: each now also requires
-- being a coach today.

drop policy "sessions_update_own" on public.sessions;
create policy "sessions_update_own" on public.sessions
  for update to authenticated
  using (coach_id = auth.uid() and private.is_coach())
  with check (coach_id = auth.uid() and private.is_coach());

drop policy "skill_ratings_coach_crud" on public.skill_ratings;
create policy "skill_ratings_coach_crud" on public.skill_ratings
  for all to authenticated
  using (coach_id = auth.uid() and private.is_coach())
  with check (coach_id = auth.uid() and private.is_my_player(player_id));

drop policy "goals_coach_crud" on public.goals;
create policy "goals_coach_crud" on public.goals
  for all to authenticated
  using (coach_id = auth.uid() and private.is_coach())
  with check (coach_id = auth.uid() and private.is_my_player(player_id));

-- ========== PUBLISHED EVALUATIONS ==========
-- Once published, the player sees an evaluation and its scores are in their
-- history. A coach could still rewrite it, or set it back to draft and
-- publish again (the scores were then recorded twice). The app never edits a
-- published evaluation; deleting one stays possible.

create or replace function private.video_evaluations_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and tg_op = 'UPDATE' and old.status = 'published' then
    raise exception 'Une evaluation publiee ne peut plus etre modifiee' using errcode = '42501';
  end if;
  if current_user = 'authenticated' and new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    raise exception 'Utiliser Publier pour envoyer l''evaluation au joueur' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create function private.is_unpublished_evaluation(p_evaluation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.video_evaluations e
    where e.id = p_evaluation_id and e.status <> 'published'
  );
$$;
revoke all on function private.is_unpublished_evaluation(uuid) from public;
grant execute on function private.is_unpublished_evaluation(uuid) to authenticated;

-- Restrictive, on top of the coaches' policies. Reading is not concerned.
-- Deleting a published evaluation still removes its scores and items: a
-- cascade is not subject to row-level security.
create policy "evaluation_scores_unpublished_insert" on public.evaluation_scores as restrictive
  for insert to authenticated with check (private.is_unpublished_evaluation(evaluation_id));
create policy "evaluation_scores_unpublished_update" on public.evaluation_scores as restrictive
  for update to authenticated
  using (private.is_unpublished_evaluation(evaluation_id))
  with check (private.is_unpublished_evaluation(evaluation_id));
create policy "evaluation_scores_unpublished_delete" on public.evaluation_scores as restrictive
  for delete to authenticated using (private.is_unpublished_evaluation(evaluation_id));

create policy "evaluation_items_unpublished_insert" on public.evaluation_items as restrictive
  for insert to authenticated with check (private.is_unpublished_evaluation(evaluation_id));
create policy "evaluation_items_unpublished_update" on public.evaluation_items as restrictive
  for update to authenticated
  using (private.is_unpublished_evaluation(evaluation_id))
  with check (private.is_unpublished_evaluation(evaluation_id));
create policy "evaluation_items_unpublished_delete" on public.evaluation_items as restrictive
  for delete to authenticated using (private.is_unpublished_evaluation(evaluation_id));

-- ========== API ACCESS ==========
-- 003 removed the logged-out visitors' rights on the tables of that time;
-- the evaluation tables came later. TRUNCATE ignores row-level security, so
-- nobody using the API gets it, whatever the project's default grants were.
revoke all on public.video_evaluations, public.evaluation_scores, public.evaluation_items from anon;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

commit;
