-- Ventana horaria y etiqueta de las encuestas de la comunidad.
alter table public.community_polls
  add column starts_at timestamptz, -- null: abre inmediatamente
  add column ends_at timestamptz,   -- null: abierta hasta desactivarla a mano
  add column badge_label text check (char_length(badge_label) between 1 and 40),
  add constraint community_polls_schedule_check check (ends_at > starts_at);

-- La API ya controla el horario; la base lo repite al guardar, así un voto que llega
-- sobre la hora no entra después del cierre.
create function private.enforce_poll_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  select is_active, starts_at, ends_at into p from public.community_polls where id = new.community_poll_id;
  if not found then return new; end if; -- responde la clave foránea
  if not p.is_active then raise exception 'inactive' using errcode = 'SE002'; end if;
  if p.starts_at > clock_timestamp() then raise exception 'not_open' using errcode = 'SE003'; end if;
  if p.ends_at <= clock_timestamp() then raise exception 'closed' using errcode = 'SE004'; end if;
  return new;
end $$;
revoke execute on function private.enforce_poll_schedule() from public, anon, authenticated;
-- Los triggers corren por orden alfabético: este queda después del candado por red.
create trigger community_votes_schedule before insert on public.community_votes
for each row execute function private.enforce_poll_schedule();

-- Los parámetros nuevos son opcionales: las llamadas anteriores siguen funcionando.
drop function public.create_community_poll(text, text, text, jsonb);
create function public.create_community_poll(
  p_slug text, p_question text, p_description text, p_options jsonb,
  p_badge_label text default null, p_starts_at timestamptz default null, p_ends_at timestamptz default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.community_polls (slug, question, description, badge_label, starts_at, ends_at)
  values (p_slug, p_question, p_description, p_badge_label, p_starts_at, p_ends_at) returning id into v_id;
  insert into public.community_options (community_poll_id, label, color_hex, display_order)
  select v_id, o.value ->> 'label', o.value ->> 'color_hex', o.ordinality::int
  from jsonb_array_elements(p_options) with ordinality o;
  return v_id;
end $$;
revoke execute on function public.create_community_poll(text, text, text, jsonb, text, timestamptz, timestamptz) from public, anon;
grant execute on function public.create_community_poll(text, text, text, jsonb, text, timestamptz, timestamptz) to authenticated, service_role;
