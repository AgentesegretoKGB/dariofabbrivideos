-- Azioni sui video in stile Letterboxd: visto, mi piace, da vedere, diario (recensisci o registra) e liste.
-- Il voto a stelle usa la tabella ratings già esistente (recensioni-commenti-mappe.sql).
-- Da eseguire una volta in Supabase DOPO recensioni-commenti-mappe.sql:
-- SQL Editor → New query → incolla tutto → Run.

-- ---------- Visto / Mi piace / Da vedere (una riga per utente e video) ----------
create table if not exists public.video_marks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 100),
  watched boolean not null default false,
  liked boolean not null default false,
  watchlist boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create index if not exists video_marks_video_idx on public.video_marks (video_id);
alter table public.video_marks enable row level security;
drop policy if exists "Segni dei video visibili a tutti" on public.video_marks;
create policy "Segni dei video visibili a tutti" on public.video_marks for select using (true);
drop policy if exists "Gestisce i propri segni" on public.video_marks;
create policy "Gestisce i propri segni" on public.video_marks for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Diario: ogni visione registrata, con voto e recensione facoltativi ----------
create table if not exists public.video_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 100),
  watched_on date not null default current_date,
  stars smallint check (stars between 1 and 5),
  review text check (char_length(review) <= 4000),
  rewatch boolean not null default false,
  liked boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists video_logs_user_idx on public.video_logs (user_id, watched_on desc);
alter table public.video_logs enable row level security;
drop policy if exists "Diario personale" on public.video_logs;
create policy "Diario personale" on public.video_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Liste personali di video ----------
create table if not exists public.video_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);
alter table public.video_lists enable row level security;
drop policy if exists "Liste personali" on public.video_lists;
create policy "Liste personali" on public.video_lists for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.video_list_items (
  list_id uuid not null references public.video_lists (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 100),
  added_at timestamptz not null default now(),
  primary key (list_id, video_id)
);
alter table public.video_list_items enable row level security;
drop policy if exists "Video delle proprie liste" on public.video_list_items;
create policy "Video delle proprie liste" on public.video_list_items for all
  using (exists (select 1 from public.video_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.video_lists l where l.id = list_id and l.user_id = auth.uid()));

notify pgrst, 'reload schema';
