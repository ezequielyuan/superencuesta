-- Resultados cerrados de encuestas hechas en nuestras redes (X, Instagram). No tienen votos en community_votes:
-- el total y los porcentajes son los que publicó la red.
alter table public.community_polls
  add column external_source text check (char_length(external_source) between 1 and 80), -- null: votación propia del sitio
  add column external_url text check (external_url ~* '^https?://'),
  add column external_total_votes integer check (external_total_votes > 0),
  add constraint community_polls_external_check
    check (external_source is null or (external_total_votes is not null and ends_at is not null));

-- El porcentaje se guarda tal como lo muestra la red: recalcularlo desde votos redondeados podría cambiarlo.
alter table public.community_options
  add column external_percentage numeric(5,2) check (external_percentage between 0 and 100);

-- Una encuesta importada nunca recibe votos, aunque le cambien la fecha de cierre.
create or replace function private.enforce_poll_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  select is_active, starts_at, ends_at, external_source into p from public.community_polls where id = new.community_poll_id;
  if not found then return new; end if; -- responde la clave foránea
  if not p.is_active then raise exception 'inactive' using errcode = 'SE002'; end if;
  if p.external_source is not null then raise exception 'closed' using errcode = 'SE004'; end if;
  if p.starts_at > clock_timestamp() then raise exception 'not_open' using errcode = 'SE003'; end if;
  if p.ends_at <= clock_timestamp() then raise exception 'closed' using errcode = 'SE004'; end if;
  return new;
end $$;
revoke execute on function private.enforce_poll_schedule() from public, anon, authenticated;

-- Guarda la encuesta importada y sus opciones juntas (respeta RLS: security invoker).
create function public.import_external_poll(
  p_slug text, p_question text, p_description text, p_badge_label text, p_ends_at timestamptz,
  p_source text, p_url text, p_total_votes integer, p_options jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_ends_at is null or p_ends_at > now() then raise exception 'La fecha de cierre tiene que estar en el pasado'; end if;
  insert into public.community_polls (slug, question, description, badge_label, ends_at, external_source, external_url, external_total_votes)
  values (p_slug, p_question, nullif(p_description, ''), nullif(p_badge_label, ''), p_ends_at, p_source, nullif(p_url, ''), p_total_votes)
  returning id into v_id;
  insert into public.community_options (community_poll_id, label, color_hex, external_percentage, display_order)
  select v_id, o.value ->> 'label', o.value ->> 'color_hex', (o.value ->> 'percentage')::numeric, o.ordinality::int
  from jsonb_array_elements(p_options) with ordinality o;
  return v_id;
end $$;
revoke execute on function public.import_external_poll(text, text, text, text, timestamptz, text, text, integer, jsonb) from public, anon;
grant execute on function public.import_external_poll(text, text, text, text, timestamptz, text, text, integer, jsonb) to authenticated, service_role;

-- Primera encuesta importada: X, publicada el 31/12/2026 a las 16:06 (hora argentina), 843 votos.
-- El cierre supone la duración predeterminada de X, 24 horas.
-- Queda desactivada hasta publicar el código que sabe mostrarla: la versión anterior del sitio diría "No hubo votos".
with poll as (
  insert into public.community_polls (slug, question, badge_label, is_active, ends_at, external_source, external_url, external_total_votes)
  values (
    'que-partido-te-gustaria-que-gane-las-elecciones-presidenciales-2027-en-argentina',
    '¿Qué partido te gustaría que gane las elecciones presidenciales 2027 en Argentina?',
    'SONDEO EN X', false, '2027-01-01 16:06:00-03',
    'Encuesta en X (@SuperEncuestaAR)', 'https://x.com/SuperEncuestaAR/status/2138713323436720244', 843
  ) returning id
)
insert into public.community_options (community_poll_id, label, color_hex, external_percentage, display_order)
select poll.id, o.label, o.color, o.pct, o.pos
from poll, (values
  ('La Libertad Avanza', '#D400FF', 92.1, 1),
  ('Izquierda', '#FF0000', 4.4, 2),
  ('Peronismo', '#0284C7', 2.8, 3),
  ('PRO', '#FFF700', 0.7, 4)
) as o(label, color, pct, pos);
