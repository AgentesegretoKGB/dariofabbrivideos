-- Polymarket: categorie delle formule (avverbi, modi di dire, espressioni verbali, sostantivi…).
-- Da eseguire una volta in Supabase: SQL Editor → New query → incolla tutto → Run.
-- Le categorie si possono poi cambiare dall'editor delle formule nella pagina di revisione.

alter table public.mg_phrases add column if not exists category text;
alter table public.mg_phrases drop constraint if exists mg_phrases_category_check;
alter table public.mg_phrases add constraint mg_phrases_category_check
  check (category is null or category in ('avverbi', 'modi', 'verbali', 'sostantivi', 'luoghi', 'storia', 'tormentoni', 'altre'));

-- Avverbi e locuzioni: Letteralmente, Mediamente, Non a caso, Una sorta di, Da questo punto di vista, Nel momento stesso in cui, Alle nostre latitudini, In giro per il mondo
update public.mg_phrases set category = 'avverbi' where id in (17, 26, 39, 15, 50, 87, 104, 61) and category is null;
-- Modi di dire: Con le spalle al muro, Campacavallo, Vattelapesca, Mio nonno in cariola, Battaglia di retroguardia, Fa tutto lui, Al di là delle chiacchiere, Figurarsi, Sciocchezze
update public.mg_phrases set category = 'modi' where id in (93, 98, 99, 100, 102, 107, 76, 21, 24) and category is null;
-- Espressioni verbali: è inevitabile, Intendiamoci, Non è un dettaglio, Ma questo è un altro discorso, Se ne può discutere, Di che cosa stiamo parlando, Questo per dire che cosa, Siamo in un ambito, Per rispondere alla tua domanda, Non ce ne rendiamo conto
update public.mg_phrases set category = 'verbali' where id in (14, 53, 64, 72, 75, 77, 78, 84, 88, 91) and category is null;
-- Sostantivi: Narrazione, Apparati, Mestiere, Collettività, Percezione, Sentimento, Propaganda, Popoli, Demografia, Retorica, Antropologia, Egemonia, Pedagogia, Postura, Età media, Sfera di influenza, Sistema di istruzione, Geopolitica umana, Domino, Bluff
update public.mg_phrases set category = 'sostantivi' where id in (25, 27, 35, 36, 37, 41, 44, 46, 48, 55, 59, 60, 69, 81, 74, 45, 85, 73, 33, 106) and category is null;
-- Luoghi e potenze: La prima potenza del pianeta, Il paese più anziano del mondo, Il continente più importante del mondo, La città sulla collina, Bassopiano sarmatico, Europa occidentale, L'America delle coste, l'America di dentro vota trump
update public.mg_phrases set category = 'luoghi' where id in (66, 83, 92, 101, 103, 109, 113, 114) and category is null;
-- Storia: La fine della storia, Nei libri di storia, Fuori dalla storia, La storia sia finita
update public.mg_phrases set category = 'storia' where id in (65, 82, 111, 112) and category is null;
-- Tormentoni: Gian Marco, Il punto è caro Gian Marco, Di origini aschenazite, Campano di economia, Foglio excel, Gioielli zoroastriani, Giovani veri
update public.mg_phrases set category = 'tormentoni' where id in (110, 52, 105, 108, 115, 116, 117) and category is null;
