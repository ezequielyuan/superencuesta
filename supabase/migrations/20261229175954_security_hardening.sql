-- 1. Límite de intentos de ingreso: 5 fallidos seguidos desde una red bloquean 15 minutos.
-- Va en la base porque en Vercel cada instancia tiene su propia memoria. La IP se guarda solo como HMAC.
create table public.login_attempts (
  ip_hash text primary key check (char_length(ip_hash) = 64),
  attempts int not null default 1,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
create index login_attempts_updated_idx on public.login_attempts (updated_at);
-- Solo el servidor (service_role) la usa: RLS activo y sin políticas.
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.login_attempts to service_role;

-- Cuenta el intento ANTES de probar la contraseña, así una ráfaga simultánea no supera el límite.
-- Devuelve 0 si se puede intentar, o los segundos que faltan. Un ingreso correcto borra la fila.
create function public.register_login_attempt(p_ip_hash text) returns integer
language plpgsql security invoker set search_path = '' as $$
declare r public.login_attempts;
begin
  delete from public.login_attempts where updated_at < now() - interval '1 day';
  insert into public.login_attempts as a (ip_hash) values (p_ip_hash)
  on conflict (ip_hash) do update set
    attempts = case
      when a.locked_until > now() then a.attempts + 1
      when a.locked_until is not null or a.updated_at < now() - interval '15 minutes' then 1
      else a.attempts + 1 end,
    locked_until = case
      when a.locked_until > now() then a.locked_until
      when a.locked_until is not null or a.updated_at < now() - interval '15 minutes' then null
      when a.attempts + 1 >= 5 then now() + interval '15 minutes' end,
    updated_at = now()
  returning * into r;
  return case when r.attempts > 5 then greatest(1, ceil(extract(epoch from r.locked_until - now()))::int) else 0 end;
end $$;
revoke execute on function public.register_login_attempt(text) from public, anon, authenticated;
grant execute on function public.register_login_attempt(text) to service_role;

-- 2. site_settings: el público lee solo las claves que usa el sitio. Una clave nueva queda privada por defecto.
alter policy "lectura publica" on public.site_settings
  using (key in ('ads_txt', 'adsense', 'banners', 'donations', 'contact') or (select public.is_admin()));

-- 3. Las tablas y secuencias que se creen de ahora en más no quedan abiertas a la clave pública: hay que dar permisos a mano.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
