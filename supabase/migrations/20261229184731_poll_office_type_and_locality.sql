-- Encuestas a Presidente y a Gobernador / Jefe de Gobierno, con localidad opcional.
-- locality: ciudad o región puntual de la muestra; null si abarca toda la provincia o el país.
alter table public.polls
  add column office_type text not null default 'presidente' check (office_type in ('presidente', 'gobernador')),
  add column locality text;

-- save_poll guarda los campos nuevos. Si un cliente anterior no los manda, no se pierde lo que ya estaba cargado.
create or replace function public.save_poll(p_id uuid, p_poll jsonb, p_results jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if v_id is null then
    insert into public.polls (district_id, office_type, locality, title, pollster, publish_date, sample_size, margin_of_error, methodology, source_url, status)
    select r.district_id, coalesce(r.office_type, 'presidente'), r.locality, r.title, r.pollster, r.publish_date, r.sample_size, r.margin_of_error, r.methodology, r.source_url, r.status
    from jsonb_populate_record(null::public.polls, p_poll) r
    returning id into v_id;
  else
    update public.polls t set district_id = r.district_id, title = r.title, pollster = r.pollster,
      office_type = coalesce(r.office_type, t.office_type),
      locality = case when p_poll ? 'locality' then r.locality else t.locality end,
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
