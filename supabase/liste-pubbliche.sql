-- Liste della community: le liste dei video diventano pubbliche (cercabili nel catalogo),
-- chi le crea può renderle private, e gli amministratori possono nasconderle al pubblico dalla Revisione.
-- Da eseguire una volta in Supabase DOPO video-azioni.sql e minigiochi.sql (serve is_admin):
-- SQL Editor → New query → incolla tutto → Run.

alter table public.video_lists add column if not exists is_public boolean not null default true;
alter table public.video_lists add column if not exists hidden boolean not null default false;
create index if not exists video_lists_public_idx on public.video_lists (created_at desc) where is_public and not hidden;

-- Collega le liste ai profili, così si può leggere lo username di chi le ha create.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'video_lists_user_profile_fk') then
    alter table public.video_lists add constraint video_lists_user_profile_fk
      foreign key (user_id) references public.profiles (id) on delete cascade not valid;
  end if;
end $$;

-- Solo gli amministratori possono cambiare «hidden».
create or replace function public.video_lists_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then new.hidden := false; else new.hidden := old.hidden; end if;
  end if;
  return new;
end $$;
drop trigger if exists video_lists_guard on public.video_lists;
create trigger video_lists_guard before insert or update on public.video_lists
  for each row execute function public.video_lists_guard();

-- Liste: le proprie sempre; quelle degli altri se pubbliche e non nascoste;
-- gli amministratori vedono anche le pubbliche nascoste (mai le private).
drop policy if exists "Liste personali" on public.video_lists;
drop policy if exists "Liste visibili" on public.video_lists;
create policy "Liste visibili" on public.video_lists for select
  using (auth.uid() = user_id or (is_public and (not hidden or public.is_admin())));
drop policy if exists "Crea le proprie liste" on public.video_lists;
create policy "Crea le proprie liste" on public.video_lists for insert with check (auth.uid() = user_id);
drop policy if exists "Modifica le proprie liste" on public.video_lists;
create policy "Modifica le proprie liste" on public.video_lists for update
  using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id or public.is_admin());
drop policy if exists "Cancella le proprie liste" on public.video_lists;
create policy "Cancella le proprie liste" on public.video_lists for delete using (auth.uid() = user_id or public.is_admin());

-- Video delle liste: leggibili se la lista è visibile; modificabili solo da chi l'ha creata.
drop policy if exists "Video delle proprie liste" on public.video_list_items;
drop policy if exists "Video delle liste visibili" on public.video_list_items;
create policy "Video delle liste visibili" on public.video_list_items for select
  using (exists (select 1 from public.video_lists l where l.id = list_id));
drop policy if exists "Gestisce i video delle proprie liste" on public.video_list_items;
create policy "Gestisce i video delle proprie liste" on public.video_list_items for all
  using (exists (select 1 from public.video_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.video_lists l where l.id = list_id and l.user_id = auth.uid()));

notify pgrst, 'reload schema';
