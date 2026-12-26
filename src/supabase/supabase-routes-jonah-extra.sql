-- Skovra: 2 extra ingebouwde routes (Strava "Run" maar offroad) aan Jonah's account koppelen. Veilig om opnieuw te draaien.
do $$
declare uid uuid;
begin
  select id into uid from public.profiles where founder limit 1;
  if uid is null then select id into uid from auth.users order by created_at asc limit 1; end if;
  insert into public.runs (user_id, strava_id, route_id, title, distance_m, duration_s, elev_gain_m, started_at, ran_on, visibility)
  select uid, v.sid, v.rid, v.title, v.dist, v.dur, v.hm, v.st at time zone 'Europe/Brussels', v.st::date, 'followers'
  from (values
  (19387873969,'19387873969','Triglav-trail Bohinj 33K',32700,18072,1589,timestamp '2026-07-20 08:10:06'),
  (18996816457,'18996816457','Hürtgenwald en Kall-trail 32K',31800,15358,781,timestamp '2026-06-20 09:48:31')
  ) as v(sid,rid,title,dist,dur,hm,st)
  where not exists (select 1 from public.runs r where r.user_id = uid and r.strava_id = v.sid);
end $$;
