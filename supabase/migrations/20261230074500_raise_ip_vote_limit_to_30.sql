-- Máximo 30 votos por red en cada encuesta: familias y grupos que comparten el mismo Wi-Fi. Sigue valiendo un voto por dispositivo.
create or replace function private.limit_votes_per_ip() returns trigger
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
      where v.community_poll_id = new.community_poll_id and v.ip_hash = new.ip_hash) >= 30 then
    raise exception 'ip_limit' using errcode = 'SE001';
  end if;
  return new;
end $$;
revoke execute on function private.limit_votes_per_ip() from public, anon, authenticated;
