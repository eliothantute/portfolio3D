-- Karma — Infinite Universe : mémoire partagée de l'univers
-- À coller une seule fois dans Supabase › SQL Editor › New query, puis « Run ».
--
-- Une ligne = une trace laissée par un geste. Aucune donnée personnelle : `visitor` est un identifiant
-- aléatoire généré par le navigateur du visiteur (il sert seulement à colorer ses propres traces en or).

create table if not exists public.karma_traces (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  visitor uuid not null,
  -- Point visé par le geste (unités de la scène 3D) : le mycélium y pousse
  x real not null check (x between -10 and 10),
  y real not null check (y between -10 and 10),
  z real not null check (z between -10 and 10),
  -- Intensité du geste (durée de l'appui)
  strength real not null check (strength between 0.2 and 2)
);

create index if not exists karma_traces_created_at_idx on public.karma_traces (created_at desc);
create index if not exists karma_traces_visitor_idx on public.karma_traces (visitor, created_at desc);

-- Sécurité : tout le monde peut lire et ajouter des traces, personne ne peut les modifier ni les effacer
alter table public.karma_traces enable row level security;

-- Droits d'accès (les projets Supabase récents ne les donnent plus automatiquement aux nouvelles tables) :
-- lire et ajouter seulement — jamais modifier ni supprimer
grant select, insert on public.karma_traces to anon, authenticated;

drop policy if exists "karma: anyone can read" on public.karma_traces;
create policy "karma: anyone can read" on public.karma_traces
  for select to anon, authenticated using (true);

drop policy if exists "karma: anyone can leave a trace" on public.karma_traces;
create policy "karma: anyone can leave a trace" on public.karma_traces
  for insert to anon, authenticated with check (true);

-- Garde-fou contre les abus : 30 traces par minute et par navigateur au maximum,
-- et la date est toujours celle du serveur (impossible d'antidater une trace)
create or replace function public.karma_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    select count(*) from public.karma_traces
    where visitor = new.visitor and created_at > now() - interval '1 minute'
  ) >= 30 then
    raise exception 'karma: too many traces, slow down';
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists karma_before_insert on public.karma_traces;
create trigger karma_before_insert
  before insert on public.karma_traces
  for each row execute function public.karma_before_insert();

-- Compteurs affichés sur la page (nombre de traces, nombre de visiteurs distincts)
create or replace view public.karma_stats
with (security_invoker = true) as
  select count(*)::int as traces, count(distinct visitor)::int as visitors
  from public.karma_traces;

grant select on public.karma_stats to anon, authenticated;

-- Temps réel : les nouvelles traces sont envoyées aux visiteurs connectés
do $$
begin
  alter publication supabase_realtime add table public.karma_traces;
exception when duplicate_object then null;
end $$;
