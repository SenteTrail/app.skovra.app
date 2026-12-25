-- Skovra: de drie bijzonderste dingen van een run (soort, naam, getal), zodat volgers ze zien zonder zelf de kaart te lezen.
-- Voorbeeld: [{"k":"riv","n":"Warche","v":2},{"k":"klim","v":624},{"k":"onv","v":98}]. Het toestel van de loper rekent ze uit; niets uit de thuiszone staat erin.
-- Veilig om opnieuw te draaien. Zonder deze kolom werkt de app gewoon verder en blijven ze op het toestel.
alter table public.runs add column if not exists hl jsonb;
alter table public.runs drop constraint if exists runs_hl_klein;
alter table public.runs add constraint runs_hl_klein check (hl is null or (jsonb_typeof(hl) = 'array' and jsonb_array_length(hl) <= 3 and length(hl::text) <= 400));
