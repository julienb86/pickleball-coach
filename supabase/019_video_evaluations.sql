-- Run once in the Supabase SQL editor of each project (test first, then
-- main), after 018_coaches_read_programs.sql.
-- Video evaluations: a coach films a player (an exercise of ~5 min), the app
-- sends still frames to the analyze-drill Edge Function, Claude writes a
-- draft (scores 1-5, DUPR estimate, tips, exercises), the coach corrects it
-- and publishes it to the player. A coach can also write one by hand.

begin;

-- ========== PROFILE: CURRENT LEVEL ==========
-- Set by publish_evaluation() only (see the trigger below).

alter table public.profiles
  add column current_level text check (current_level in ('debutant', 'intermediaire', 'avance')),
  add column current_dupr numeric(2,1) check (current_dupr between 1.0 and 8.0);

grant select (current_level, current_dupr) on public.profiles to authenticated;

-- Same rule as the role and the approval: not changed by a plain update.
create or replace function private.profiles_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated'
     and (new.role is distinct from old.role or new.approved is distinct from old.approved) then
    raise exception 'Le role et la validation ne peuvent pas etre modifies' using errcode = '42501';
  end if;
  if current_user = 'authenticated'
     and (new.current_level is distinct from old.current_level
          or new.current_dupr is distinct from old.current_dupr) then
    raise exception 'Le niveau se modifie en publiant une evaluation' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ========== TABLES ==========

create table public.video_evaluations (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id) on delete cascade,
  coach_id uuid references public.profiles(id) on delete set null,
  session_id uuid references public.sessions(id) on delete set null,
  source text not null default 'drill' check (source in ('drill', 'pbvision', 'manual')),
  -- Principle filmed (key of PRINCIPLES in src/lib/exercise-library.ts).
  drill_type text,
  status text not null default 'uploading'
    check (status in ('uploading', 'analyzing', 'draft', 'published', 'failed')),
  -- Storage paths in evaluation-media: <player_id>/<evaluation_id>/frames/...
  frame_paths text[] not null default '{}',
  video_duration_s numeric(6,1),
  context_notes text,
  ai_model text,
  ai_raw jsonb,
  ai_cost_usd numeric(8,4),
  dupr_estimate numeric(2,1) check (dupr_estimate between 1.0 and 8.0),
  dupr_confidence text check (dupr_confidence in ('faible', 'moyenne', 'elevee')),
  global_level text check (global_level in ('debutant', 'intermediaire', 'avance')),
  summary text,
  strengths text[] not null default '{}',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create index video_evaluations_player_idx on public.video_evaluations (player_id, created_at desc);

-- One score per principle and evaluation.
create table public.evaluation_scores (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.video_evaluations(id) on delete cascade,
  skill text not null,
  score smallint not null check (score between 1 and 5),
  comment text,
  -- [{ "label": "Point d'impact", "score": 3, "comment": "..." }, ...]
  criteria jsonb not null default '[]',
  unique (evaluation_id, skill)
);

-- Tips and exercises. Copied (like session_exercises) so the player never
-- needs to read the exercise library.
create table public.evaluation_items (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.video_evaluations(id) on delete cascade,
  position smallint not null default 0,
  kind text not null check (kind in ('conseil', 'exercice')),
  title text not null,
  description text,
  category text,
  difficulty text,
  exercise_id uuid references public.exercises(id) on delete set null
);

create index evaluation_items_evaluation_idx on public.evaluation_items (evaluation_id, position);

grant select, insert, update, delete on public.video_evaluations to authenticated;
grant select, insert, update, delete on public.evaluation_scores to authenticated;
grant select, insert, update, delete on public.evaluation_items to authenticated;

-- Publishing goes through publish_evaluation(), which also records the
-- scores in skill_ratings and updates the player's level.
create function private.video_evaluations_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    raise exception 'Utiliser Publier pour envoyer l''evaluation au joueur' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger video_evaluations_before_write
  before insert or update on public.video_evaluations
  for each row execute function private.video_evaluations_before_write();

-- ========== RLS ==========

create function private.is_my_published_evaluation(p_evaluation_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.video_evaluations e
    where e.id::text = p_evaluation_id and e.player_id = auth.uid() and e.status = 'published'
  );
$$;
revoke all on function private.is_my_published_evaluation(text) from public;
grant execute on function private.is_my_published_evaluation(text) to authenticated;

alter table public.video_evaluations enable row level security;
alter table public.evaluation_scores enable row level security;
alter table public.evaluation_items enable row level security;

-- Coaches: every evaluation of the club (the club is shared since 003).
create policy "video_evaluations_coaches_all" on public.video_evaluations
  for all to authenticated
  using (private.is_coach())
  with check (private.is_coach() and private.is_my_player(player_id));

-- Players: their own evaluations, once published.
create policy "video_evaluations_player_select" on public.video_evaluations
  for select to authenticated
  using (player_id = auth.uid() and status = 'published');

create policy "evaluation_scores_coaches_all" on public.evaluation_scores
  for all to authenticated using (private.is_coach()) with check (private.is_coach());
create policy "evaluation_scores_player_select" on public.evaluation_scores
  for select to authenticated using (private.is_my_published_evaluation(evaluation_id::text));

create policy "evaluation_items_coaches_all" on public.evaluation_items
  for all to authenticated using (private.is_coach()) with check (private.is_coach());
create policy "evaluation_items_player_select" on public.evaluation_items
  for select to authenticated using (private.is_my_published_evaluation(evaluation_id::text));

-- Pending accounts see nothing (same as 006).
create policy "video_evaluations_approved_only" on public.video_evaluations as restrictive
  for all to authenticated using (private.is_approved()) with check (private.is_approved());
create policy "evaluation_scores_approved_only" on public.evaluation_scores as restrictive
  for all to authenticated using (private.is_approved()) with check (private.is_approved());
create policy "evaluation_items_approved_only" on public.evaluation_items as restrictive
  for all to authenticated using (private.is_approved()) with check (private.is_approved());

-- ========== PUBLISH ==========

create function public.publish_evaluation(p_evaluation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.video_evaluations;
begin
  if not private.is_coach() or not private.is_approved() then
    raise exception 'Reserve aux coachs' using errcode = '42501';
  end if;

  select * into v from public.video_evaluations e where e.id = p_evaluation_id for update;
  if not found then
    raise exception 'Evaluation introuvable' using errcode = 'P0002';
  end if;
  if v.status <> 'draft' then
    raise exception 'Seul un brouillon peut etre publie' using errcode = '22023';
  end if;
  if not exists (select 1 from public.evaluation_scores s where s.evaluation_id = v.id)
     and v.dupr_estimate is null and v.global_level is null then
    raise exception 'Ajoutez au moins une note ou un niveau avant de publier' using errcode = '22023';
  end if;

  update public.video_evaluations e
  set status = 'published', published_at = now(), coach_id = coalesce(e.coach_id, auth.uid())
  where e.id = v.id;

  -- History of the player's skills (one new row per score, never updated).
  insert into public.skill_ratings (coach_id, player_id, skill, rating, session_id)
  select auth.uid(), v.player_id, s.skill, s.score, v.session_id
  from public.evaluation_scores s
  where s.evaluation_id = v.id;

  update public.profiles p
  set current_level = coalesce(v.global_level, p.current_level),
      current_dupr = coalesce(v.dupr_estimate, p.current_dupr)
  where p.id = v.player_id;
end;
$$;

revoke all on function public.publish_evaluation(uuid) from public, anon;
grant execute on function public.publish_evaluation(uuid) to authenticated;

-- ========== STORAGE ==========
-- Private bucket: frames are only reachable through short-lived signed links.
-- Path: <player_id>/<evaluation_id>/frames/b00_f0.jpg. A frame is ~100 KB;
-- the limit leaves room for an optional short video later.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evaluation-media', 'evaluation-media', false, 52428800,
        array['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime']);

create policy "evaluation_media_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'evaluation-media'
    and private.is_approved()
    and (
      private.is_coach()
      or ((storage.foldername(name))[1] = auth.uid()::text
          and private.is_my_published_evaluation((storage.foldername(name))[2]))
    )
  );

create policy "evaluation_media_coach_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'evaluation-media' and private.is_coach() and private.is_approved());

create policy "evaluation_media_coach_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'evaluation-media' and private.is_coach())
  with check (bucket_id = 'evaluation-media' and private.is_coach() and private.is_approved());

create policy "evaluation_media_coach_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'evaluation-media' and private.is_coach());

commit;
