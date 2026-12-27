-- SuperEncuesta: esquema inicial

create table public.districts (
  id text primary key,
  name text not null,
  slug text not null unique
);

create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  party_coalition text,
  color_hex text not null default '#64748B' check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  display_order int not null default 0,
  is_active boolean not null default true
);

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'electoral_2027',
  district_id text not null references public.districts(id),
  title text,
  pollster text not null,
  publish_date date not null,
  sample_size int check (sample_size > 0),
  margin_of_error text,
  methodology text,
  source_url text check (source_url ~* '^https?://'),
  status text not null default 'published' check (status in ('draft', 'published')),
  created_at timestamptz not null default now()
);
create index polls_district_date_idx on public.polls (district_id, publish_date desc);

create table public.poll_results (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  candidate_id uuid references public.candidates(id),
  custom_label text,
  percentage numeric(5,2) not null check (percentage between 0 and 100),
  check (candidate_id is not null or custom_label is not null)
);
create index poll_results_poll_idx on public.poll_results (poll_id);
create index poll_results_candidate_idx on public.poll_results (candidate_id);

create table public.community_polls (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  question text not null,
  description text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.community_options (
  id uuid primary key default gen_random_uuid(),
  community_poll_id uuid not null references public.community_polls(id) on delete cascade,
  label text not null,
  color_hex text not null check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  votes_count int not null default 0,
  display_order int not null default 0,
  unique (id, community_poll_id)
);
create index community_options_poll_idx on public.community_options (community_poll_id);

create table public.community_votes (
  id uuid primary key default gen_random_uuid(),
  community_poll_id uuid not null references public.community_polls(id) on delete cascade,
  option_id uuid not null,
  district_id text not null references public.districts(id) check (district_id <> 'NAC'),
  detected_city text,
  detected_country text,
  age_range text not null check (age_range in ('16-24', '25-34', '35-49', '50-64', '65+')),
  device_hash text not null,
  ip_hash text, -- HMAC de la IP, solo para limitar ráfagas automatizadas
  created_at timestamptz not null default now(),
  unique (community_poll_id, device_hash),
  -- la opción tiene que pertenecer a la misma encuesta
  foreign key (option_id, community_poll_id)
    references public.community_options(id, community_poll_id) on delete cascade
);
create index community_votes_option_idx on public.community_votes (option_id, community_poll_id);
create index community_votes_district_idx on public.community_votes (district_id);
create index community_votes_ip_idx on public.community_votes (community_poll_id, ip_hash, created_at);

-- Agregado público y anónimo: lo único que se expone de los votos.
create table public.community_vote_stats (
  community_poll_id uuid not null references public.community_polls(id) on delete cascade,
  option_id uuid not null references public.community_options(id) on delete cascade,
  district_id text not null references public.districts(id),
  age_range text not null,
  votes int not null default 0,
  primary key (community_poll_id, option_id, district_id, age_range)
);
create index community_vote_stats_option_idx on public.community_vote_stats (option_id);
create index community_vote_stats_district_idx on public.community_vote_stats (district_id);

create table public.site_settings (
  key text primary key,
  value jsonb not null
);

-- Contadores siempre consistentes con community_votes, en la misma transacción
create function public.sync_vote_counts() returns trigger
language plpgsql set search_path = '' as $$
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
      and district_id = old.district_id and age_range = old.age_range;
  end if;
  return null;
end $$;
revoke execute on function public.sync_vote_counts() from public, anon, authenticated;

create trigger community_votes_sync after insert or delete on public.community_votes
for each row execute function public.sync_vote_counts();

-- Admin = usuario autenticado con app_metadata.role = 'admin' (no editable por el usuario).
-- Así, aunque alguien se registre por la API pública, no puede escribir.
create function public.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin', false)
$$;

-- RLS
alter table public.districts enable row level security;
alter table public.candidates enable row level security;
alter table public.polls enable row level security;
alter table public.poll_results enable row level security;
alter table public.community_polls enable row level security;
alter table public.community_options enable row level security;
alter table public.community_votes enable row level security;
alter table public.community_vote_stats enable row level security;
alter table public.site_settings enable row level security;

create policy "lectura publica" on public.districts for select to anon, authenticated using (true);
create policy "lectura publica" on public.candidates for select to anon, authenticated using (true);
create policy "lectura publica" on public.site_settings for select to anon, authenticated using (true);
create policy "lectura publica" on public.polls for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));
create policy "lectura publica" on public.poll_results for select to anon, authenticated
  using (exists (select 1 from public.polls p where p.id = poll_id));
create policy "lectura publica" on public.community_polls for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "lectura publica" on public.community_options for select to anon, authenticated
  using (exists (select 1 from public.community_polls p where p.id = community_poll_id));
create policy "lectura publica" on public.community_vote_stats for select to anon, authenticated
  using (exists (select 1 from public.community_polls p where p.id = community_poll_id));

do $$
declare t text;
begin
  foreach t in array array['districts','candidates','polls','poll_results','community_polls','community_options','site_settings'] loop
    execute format('create policy "admin inserta" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admin actualiza" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admin elimina" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- Permisos explícitos. community_votes queda accesible solo para service_role.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.districts, public.candidates, public.polls, public.poll_results,
  public.community_polls, public.community_options, public.community_vote_stats, public.site_settings
  to anon, authenticated;
grant insert, update, delete on public.districts, public.candidates, public.polls, public.poll_results,
  public.community_polls, public.community_options, public.site_settings to authenticated;
grant all on all tables in schema public to service_role;

-- Guardado atómico de encuesta + resultados (respeta RLS: security invoker)
create function public.save_poll(p_id uuid, p_poll jsonb, p_results jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if v_id is null then
    insert into public.polls (district_id, title, pollster, publish_date, sample_size, margin_of_error, methodology, source_url, status)
    select r.district_id, r.title, r.pollster, r.publish_date, r.sample_size, r.margin_of_error, r.methodology, r.source_url, r.status
    from jsonb_populate_record(null::public.polls, p_poll) r
    returning id into v_id;
  else
    update public.polls t set district_id = r.district_id, title = r.title, pollster = r.pollster,
      publish_date = r.publish_date, sample_size = r.sample_size, margin_of_error = r.margin_of_error,
      methodology = r.methodology, source_url = r.source_url, status = r.status
    from jsonb_populate_record(null::public.polls, p_poll) r where t.id = v_id;
    if not found then raise exception 'Encuesta no encontrada o sin permisos'; end if;
    delete from public.poll_results where poll_id = v_id;
  end if;
  insert into public.poll_results (poll_id, candidate_id, custom_label, percentage)
  select v_id, r.candidate_id, r.custom_label, r.percentage
  from jsonb_populate_recordset(null::public.poll_results, p_results) r;
  return v_id;
end $$;

create function public.create_community_poll(p_slug text, p_question text, p_description text, p_options jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.community_polls (slug, question, description)
  values (p_slug, p_question, p_description) returning id into v_id;
  insert into public.community_options (community_poll_id, label, color_hex, display_order)
  select v_id, o.value ->> 'label', o.value ->> 'color_hex', o.ordinality::int
  from jsonb_array_elements(p_options) with ordinality o;
  return v_id;
end $$;

-- Deja una única destacada (o ninguna)
create function public.set_featured_poll(p_id uuid) returns void
language sql security invoker set search_path = '' as $$
  update public.community_polls set is_featured = (id is not distinct from p_id)
  where is_featured or id = p_id;
$$;

revoke execute on function public.save_poll(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.create_community_poll(text, text, text, jsonb) from public, anon;
revoke execute on function public.set_featured_poll(uuid) from public, anon;
grant execute on function public.save_poll(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.create_community_poll(text, text, text, jsonb) to authenticated;
grant execute on function public.set_featured_poll(uuid) to authenticated;
