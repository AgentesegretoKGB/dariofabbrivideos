-- Calendario: link della chat di Instagram per ogni evento (e nelle segnalazioni).
-- Da eseguire una volta in Supabase DOPO calendario.sql:
-- SQL Editor → New query → incolla tutto → Run.
alter table public.cal_events  add column if not exists ig_link text check (char_length(ig_link) <= 500);
alter table public.cal_reports add column if not exists ig_link text check (char_length(ig_link) <= 500);
notify pgrst, 'reload schema';
