-- Polymarket: nuove categorie.
--   • «Storia» viene unita ai «Termini specifici» (chiave 'tormentoni');
--   • i sostantivi di più parole (Età media, Sfera di influenza, Sistema di istruzione, Geopolitica umana) passano ai «Termini specifici».
-- Da eseguire una volta in Supabase DOPO polymarket-categorie.sql: SQL Editor → New query → incolla tutto → Run.
-- (I nomi mostrati nel sito, come «Luoghi» e «Termini specifici», li decide il sito: qui cambia solo l'assegnazione.)

update public.mg_phrases set category = 'tormentoni' where category = 'storia';
update public.mg_phrases set category = 'tormentoni'
  where category = 'sostantivi' and btrim(text) ~ '\s';
