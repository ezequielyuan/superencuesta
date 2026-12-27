-- Notas ya analizadas por el rastreador: evita pagar dos veces el análisis de IA
-- y que un borrador eliminado por el admin vuelva a aparecer.
create table public.tracked_articles (
  news_id text primary key,
  url text not null,
  outcome text not null check (outcome in ('draft', 'not_poll', 'duplicate')),
  created_at timestamptz not null default now()
);
create index tracked_articles_url_idx on public.tracked_articles (url);

-- Solo el servidor (service_role) la usa: RLS activo y sin políticas.
alter table public.tracked_articles enable row level security;
revoke all on public.tracked_articles from public, anon, authenticated;
grant select, insert, update, delete on public.tracked_articles to service_role;
create index if not exists polls_source_url_idx on public.polls (source_url);
grant execute on function public.save_poll(uuid, jsonb, jsonb) to service_role;
