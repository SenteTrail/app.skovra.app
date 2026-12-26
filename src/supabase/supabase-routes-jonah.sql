-- Skovra: de 49 ingebouwde routes (Jonah's eigen Strava-trailruns) aan Jonah's account koppelen.
-- Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien (geen dubbels).
-- Aanname: Jonah is de eerste gebruiker die zich in Skovra registreerde (oudste account in auth.users).
alter table public.profiles add column if not exists founder boolean not null default false;
do $$
declare uid uuid;
begin
  select id into uid from auth.users order by created_at asc limit 1;
  if uid is null then raise exception 'Geen gebruiker gevonden'; end if;
  update public.profiles set founder = true where id = uid;
  insert into public.runs (user_id, strava_id, route_id, title, distance_m, duration_s, elev_gain_m, started_at, ran_on, visibility)
  select uid, v.sid, v.rid, v.title, v.dist, v.dur, v.hm, v.st at time zone 'Europe/Brussels', v.st::date, 'followers'
  from (values
  (21154598578,'21154598578','Bouillon, Dohan en Semois 50K',50000,21685,1458,timestamp '2026-11-28 08:38:33'),
  (20984456463,'20984456463','Middelkerke duinen en strand 14K',13700,6237,215,timestamp '2026-11-14 12:26:01'),
  (20817761139,'20817761139','Houffalize Ourthe-trail 26K',25800,11087,852,timestamp '2026-11-01 11:30:15'),
  (20804814723,'20804814723','Achouffe, Houffalize en Mormont 30K',30000,13286,824,timestamp '2026-10-31 09:59:11'),
  (20620417186,'20620417186','Court-Saint-Étienne bostrail 18K',17900,6865,381,timestamp '2026-10-17 11:44:57'),
  (19445034589,'19445034589','Zes toppen bij Bohinj 18K',18100,14730,1448,timestamp '2026-07-24 09:02:30'),
  (19416175205,'19416175205','Vošca en Trupejevo Poldne 20K',20100,11303,1408,timestamp '2026-07-22 09:00:52'),
  (18505289196,'18505289196','Schmugglerweg en Püngelbach ultra 55K',55000,22629,1315,timestamp '2026-05-14 09:05:07'),
  (18349425106,'18349425106','Oh Meu Deus ultra 95K (wedstrijd)',94800,59967,5207,timestamp '2026-05-02 00:00:04'),
  (18317185796,'18317185796','Seia verkenningsloop 10K',9700,4198,278,timestamp '2026-04-30 10:04:31'),
  (18159162341,'18159162341','Spa naar Malmedy 43K',43500,20901,1396,timestamp '2026-04-18 09:43:24'),
  (18080228417,'18080228417','Aywaille bostrail 20K',20400,10547,696,timestamp '2026-04-12 11:22:52'),
  (17989306809,'17989306809','Vogezen meren ultra 50K',50000,27307,2058,timestamp '2026-04-05 08:54:42'),
  (17977344930,'17977344930','Hohneck en Rainkopf ultra 50K',50000,27654,2155,timestamp '2026-04-04 09:09:39'),
  (17902519926,'17902519926','La Roche Ourthe-lus 21K',21300,9642,639,timestamp '2026-03-29 12:31:09'),
  (17818912922,'17818912922','Malmedy bosrondje 12K',11900,6005,332,timestamp '2026-03-22 15:46:59'),
  (17817304783,'17817304783','Malmedy trail 39K',38600,17868,1415,timestamp '2026-03-22 10:23:59'),
  (17733890910,'17733890910','Aywaille hersteltrail 20K',19900,13804,943,timestamp '2026-03-15 12:02:41'),
  (17326184865,'17326184865','Stavelot heuvelroute 15K',14500,6639,737,timestamp '2026-02-08 09:22:30'),
  (17170130845,'17170130845','Monthermé Maasvallei 25K',24700,12329,1161,timestamp '2026-01-25 07:39:25'),
  (17090408878,'17090408878','De Schorre Wienerberger trail 18K',18100,5908,254,timestamp '2026-01-18 10:00:03'),
  (16923531528,'16923531528','Monschau Eifel 38K',38000,17818,1041,timestamp '2026-01-03 09:10:58'),
  (16875446260,'16875446260','Ourthe Occidental ultra 53K',53400,25225,1651,timestamp '2025-12-29 09:26:29'),
  (16864470043,'16864470043','La Roche duurtrail 33K',33400,14773,972,timestamp '2025-12-28 09:46:14'),
  (16845593686,'16845593686','La Roche ultra 50K',50000,23365,1753,timestamp '2025-12-26 08:49:10'),
  (16801655676,'16801655676','Hallerbos duurloop 15K',15200,5951,246,timestamp '2025-12-21 11:09:33'),
  (16740733329,'16740733329','Trailrun Zoniënwoud 35K',34100,12807,632,timestamp '2025-12-14 10:38:06'),
  (16612074205,'16612074205','Semois en Maas ultra 51K',51000,23213,1716,timestamp '2025-11-30 10:02:10'),
  (16540325302,'16540325302','Ninglinspo nachttrail 25K',25600,12364,877,timestamp '2025-11-23 05:24:32'),
  (16414944751,'16414944751','Alicante Mountain ultra 50K',50000,22266,2147,timestamp '2025-11-10 09:06:58'),
  (16405829639,'16405829639','Puig Campana 15K',14600,7808,966,timestamp '2025-11-09 13:07:03'),
  (16396825516,'16396825516','Altea trail 11K',11300,6524,299,timestamp '2025-11-08 09:32:31'),
  (16333844984,'16333844984','Trail des Fantômes 42K (wedstrijd)',42000,20801,1580,timestamp '2025-11-02 10:40:44'),
  (16263426583,'16263426583','Heverleebos duurtrail 31K',31300,11875,428,timestamp '2025-10-26 12:25:09'),
  (16244316653,'16244316653','Kluisberg trail 15K',15200,5692,350,timestamp '2025-10-24 19:06:41'),
  (16193584789,'16193584789','Meerdaalwoud en Heverleebos 14K',13800,4400,144,timestamp '2025-10-19 16:56:05'),
  (15886179788,'15886179788','Trois Châteaux de Ribeauvillé 18K',18200,8793,841,timestamp '2025-09-21 09:30:13'),
  (15876569365,'15876569365','Hohneck en Sentier des Roches 32K',31900,18478,1707,timestamp '2025-09-20 08:38:08'),
  (15475862451,'15475862451','Vianden Kammerwald 10K',10500,4755,308,timestamp '2025-08-16 09:56:57'),
  (15468584676,'15468584676','Mullerthal trail 32K',32100,16638,1165,timestamp '2025-08-15 11:42:11'),
  (15244007764,'15244007764','Grenivík bergtrail 16K',16400,7849,920,timestamp '2025-07-26 14:06:25'),
  (15165724289,'15165724289','Mullerthal trail 24K',23900,11898,893,timestamp '2025-07-19 12:12:22'),
  (14650400421,'14650400421','Chichilianne bergtrail 17K',16900,10364,918,timestamp '2025-05-31 09:09:07'),
  (14640173028,'14640173028','Gresse-en-Vercors bergtrail 10K',9900,7125,694,timestamp '2025-05-30 10:41:48'),
  (14631330558,'14631330558','La Chapelle-en-Vercors trail 14K',14300,7273,628,timestamp '2025-05-29 13:03:10'),
  (14347121152,'14347121152','Bohinj bergtrail 16K',16000,14226,867,timestamp '2025-05-01 12:05:32'),
  (14333065324,'14333065324','Radovljica trail 14K',14100,8182,765,timestamp '2025-04-30 13:46:07'),
  (14293455013,'14293455013','De Schorre trail 11K',11300,4671,153,timestamp '2025-04-26 17:08:57'),
  (19085853203,'19085853203','Ourthe-lus La Roche trail 35K',35700,18643,1135,timestamp '2026-06-27 08:44:19')
  ) as v(sid, rid, title, dist, dur, hm, st)
  where not exists (select 1 from public.runs x where x.user_id = uid and x.strava_id = v.sid);
end $$;
select count(*) as routes_gekoppeld from public.runs where route_id is not null and strava_id is not null;
