-- La edad ya no se pide y la provincia la detecta el servidor: ambas pueden faltar.
-- Un voto sin provincia detectada cuenta solo en el total.
alter table public.community_votes alter column age_range drop not null;
alter table public.community_votes alter column district_id drop not null;

alter table public.community_vote_stats drop constraint community_vote_stats_pkey;
alter table public.community_vote_stats alter column age_range drop not null;
alter table public.community_vote_stats alter column district_id drop not null;
alter table public.community_vote_stats add constraint community_vote_stats_key
  unique nulls not distinct (community_poll_id, option_id, district_id, age_range);

create or replace function private.sync_vote_counts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_options set votes_count = votes_count + 1 where id = new.option_id;
    insert into public.community_vote_stats as s (community_poll_id, option_id, district_id, age_range, votes)
    values (new.community_poll_id, new.option_id, new.district_id, new.age_range, 1)
    on conflict (community_poll_id, option_id, district_id, age_range) do update set votes = s.votes + 1;
  else
    update public.community_options set votes_count = greatest(votes_count - 1, 0) where id = old.option_id;
    update public.community_vote_stats set votes = greatest(votes - 1, 0)
    where community_poll_id = old.community_poll_id and option_id = old.option_id
      and district_id is not distinct from old.district_id and age_range is not distinct from old.age_range;
  end if;
  return null;
end $$;
revoke execute on function private.sync_vote_counts() from public, anon, authenticated;

-- Máximo 2 votos por red en cada encuesta. Va en la base, con un candado por red, para que
-- no se pueda superar mandando muchos votos al mismo tiempo.
create function private.limit_votes_per_ip() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.ip_hash is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.community_poll_id::text || new.ip_hash, 0));
  -- Si el dispositivo ya votó, que responda la restricción UNIQUE (mensaje más claro).
  if exists (select 1 from public.community_votes v
             where v.community_poll_id = new.community_poll_id and v.device_hash = new.device_hash) then
    return new;
  end if;
  if (select count(*) from public.community_votes v
      where v.community_poll_id = new.community_poll_id and v.ip_hash = new.ip_hash) >= 2 then
    raise exception 'ip_limit' using errcode = 'SE001';
  end if;
  return new;
end $$;
revoke execute on function private.limit_votes_per_ip() from public, anon, authenticated;
create trigger community_votes_ip_limit before insert on public.community_votes
for each row execute function private.limit_votes_per_ip();

create index community_votes_recent_idx on public.community_votes (community_poll_id, created_at desc);

-- Auditoría para /admin. Solo service_role: el servidor verifica antes la sesión de admin.
-- "net" es un código corto de la red para reconocer repeticiones; la IP no se guarda.
create function public.vote_audit(p_poll uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'total', (select count(*) from public.community_votes where community_poll_id = p_poll),
    'networks', (select count(distinct ip_hash) from public.community_votes where community_poll_id = p_poll),
    'places', coalesce((select jsonb_agg(p) from (
      select district_id, detected_city as city, detected_country as country, count(*) as votes,
        count(distinct ip_hash) as networks, max(created_at) as last_at
      from public.community_votes where community_poll_id = p_poll
      group by 1, 2, 3 order by count(*) desc, max(created_at) desc limit 200) p), '[]'),
    'hours', coalesce((select jsonb_agg(h) from (
      select date_trunc('hour', created_at) as hour, count(*) as votes, count(distinct ip_hash) as networks
      from public.community_votes where community_poll_id = p_poll
      group by 1 order by 1 desc limit 48) h), '[]'),
    'recent', coalesce((select jsonb_agg(r) from (
      select v.id, v.created_at, v.district_id, v.detected_city as city, v.detected_country as country,
        o.label as option, left(v.ip_hash, 6) as net
      from public.community_votes v join public.community_options o on o.id = v.option_id
      where v.community_poll_id = p_poll order by v.created_at desc limit 100) r), '[]'))
$$;
revoke execute on function public.vote_audit(uuid) from public, anon, authenticated;
grant execute on function public.vote_audit(uuid) to service_role;
