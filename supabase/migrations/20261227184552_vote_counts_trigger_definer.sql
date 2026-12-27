-- Los triggers AFTER de un borrado en cascada corren con el rol que inició el DELETE.
-- El admin no tiene (ni debe tener) escritura sobre los agregados, así que el trigger corre
-- como dueño, en un esquema que la API no expone y sin EXECUTE para nadie.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
alter function public.sync_vote_counts() set schema private;
alter function private.sync_vote_counts() security definer;
revoke execute on function private.sync_vote_counts() from public, anon, authenticated;
