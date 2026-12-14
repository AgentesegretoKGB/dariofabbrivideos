-- Privacy: eliminazione del proprio account e iscrizione (facoltativa) agli aggiornamenti via email.
-- Da eseguire una volta in Supabase DOPO minigiochi.sql (serve is_admin):
-- SQL Editor → New query → incolla tutto → Run.

-- ---------- Elimina il proprio account ----------
-- Cancella l'utente da auth.users: a cascata spariscono profilo, commenti, voti, segni, diario, liste e iscrizione.
-- Le segnalazioni del calendario restano, ma senza più il collegamento all'utente.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Non hai effettuato l''accesso.'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- Visto / Mi piace / Guarda più tardi: visibili solo a chi li ha segnati ----------
drop policy if exists "Segni dei video visibili a tutti" on public.video_marks;

-- ---------- Iscritti agli aggiornamenti via email (solo chi lo sceglie) ----------
create table if not exists public.newsletter_subscribers (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),   -- per il link «disiscriviti» nelle email
  created_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
drop policy if exists "Vede la propria iscrizione" on public.newsletter_subscribers;
create policy "Vede la propria iscrizione" on public.newsletter_subscribers for select using (auth.uid() = user_id);
drop policy if exists "Si iscrive" on public.newsletter_subscribers;
create policy "Si iscrive" on public.newsletter_subscribers for insert with check (auth.uid() = user_id);
drop policy if exists "Si disiscrive" on public.newsletter_subscribers;
create policy "Si disiscrive" on public.newsletter_subscribers for delete using (auth.uid() = user_id);

-- Disiscrizione dal link nelle email, anche senza accesso.
create or replace function public.newsletter_unsubscribe(t uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.newsletter_subscribers where token = t;
  get diagnostics n = row_count;
  return n > 0;
end $$;
grant execute on function public.newsletter_unsubscribe(uuid) to anon, authenticated;

-- Solo amministratori: indirizzi degli iscritti (per l'invio).
create or replace function public.newsletter_recipients()
returns table (email text, username text, token uuid)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Solo gli amministratori.'; end if;
  return query
    select u.email::text, p.username, s.token
    from public.newsletter_subscribers s
    join auth.users u on u.id = s.user_id
    left join public.profiles p on p.id = s.user_id
    where u.email is not null;
end $$;
revoke all on function public.newsletter_recipients() from public, anon;
grant execute on function public.newsletter_recipients() to authenticated;

-- Solo amministratori: numero di iscritti (per la pagina di revisione).
create or replace function public.newsletter_count() returns int
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select count(*)::int from public.newsletter_subscribers) else null end;
$$;
grant execute on function public.newsletter_count() to authenticated;

-- Registro degli invii (solo amministratori).
create table if not exists public.newsletter_log (
  id bigint generated always as identity primary key,
  subject text not null,
  body text not null,
  recipients int not null default 0,
  sent_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.newsletter_log enable row level security;
drop policy if exists "Registro invii per amministratori" on public.newsletter_log;
create policy "Registro invii per amministratori" on public.newsletter_log for all
  using (public.is_admin()) with check (public.is_admin());

notify pgrst, 'reload schema';
