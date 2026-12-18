-- Storico operazioni delle Strategie Derivati (opzioni scadute / assegnate / chiuse / rollate).
--
-- Materializzazione derivata dagli snapshot completi (portfolio_full_snapshots): ogni riga è
-- una strategia COM'ERA all'ultimo snapshot prima della chiusura di una o più gambe
-- (config + posizioni reali + override + prezzi sottostanti congelati), così la pagina
-- Strategie Derivati la ridisegna con le stesse righe delle strategie attive.
-- Il calcolo è in src/lib/strategyHistory.ts; la riscrittura per portafoglio è atomica
-- (replace_derivative_strategy_history) e idempotente.

create table if not exists public.derivative_strategy_history (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  close_date date not null,
  last_seen_date date not null,
  config_id text,
  underlying text not null,
  strategy_type text not null,
  event_kind text not null,
  fully_closed boolean not null default false,
  closed_legs jsonb not null default '[]'::jsonb,
  config jsonb not null,
  positions jsonb not null default '[]'::jsonb,
  overrides jsonb not null default '[]'::jsonb,
  underlying_prices jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists derivative_strategy_history_portfolio_close_idx
  on public.derivative_strategy_history (portfolio_id, close_date desc);

alter table public.derivative_strategy_history enable row level security;

drop policy if exists "Admins can manage all derivative_strategy_history" on public.derivative_strategy_history;
create policy "Admins can manage all derivative_strategy_history" on public.derivative_strategy_history
  for all to authenticated
  using (private.has_role(auth.uid(), 'admin'::app_role))
  with check (private.has_role(auth.uid(), 'admin'::app_role));

drop policy if exists "Users can view own derivative_strategy_history" on public.derivative_strategy_history;
create policy "Users can view own derivative_strategy_history" on public.derivative_strategy_history
  for select to authenticated
  using (portfolio_id in (select p.id from public.portfolios p where p.user_id = auth.uid()));

drop policy if exists "Users can manage own derivative_strategy_history" on public.derivative_strategy_history;
create policy "Users can manage own derivative_strategy_history" on public.derivative_strategy_history
  for all to authenticated
  using (portfolio_id in (select p.id from public.portfolios p where p.user_id = auth.uid()))
  with check (portfolio_id in (select p.id from public.portfolios p where p.user_id = auth.uid()));

-- Stato della sincronizzazione: updated_at massimo degli snapshot completi già elaborati.
create table if not exists public.derivative_strategy_history_sync (
  portfolio_id uuid primary key references public.portfolios(id) on delete cascade,
  source_updated_at timestamptz,
  snapshot_count integer not null default 0,
  synced_at timestamptz not null default now()
);

alter table public.derivative_strategy_history_sync enable row level security;

drop policy if exists "Admins can manage all derivative_strategy_history_sync" on public.derivative_strategy_history_sync;
create policy "Admins can manage all derivative_strategy_history_sync" on public.derivative_strategy_history_sync
  for all to authenticated
  using (private.has_role(auth.uid(), 'admin'::app_role))
  with check (private.has_role(auth.uid(), 'admin'::app_role));

drop policy if exists "Users can manage own derivative_strategy_history_sync" on public.derivative_strategy_history_sync;
create policy "Users can manage own derivative_strategy_history_sync" on public.derivative_strategy_history_sync
  for all to authenticated
  using (portfolio_id in (select p.id from public.portfolios p where p.user_id = auth.uid()))
  with check (portfolio_id in (select p.id from public.portfolios p where p.user_id = auth.uid()));

-- Riscrittura atomica dello storico di un portafoglio (security invoker: valgono le RLS).
create or replace function public.replace_derivative_strategy_history(
  p_portfolio_id uuid,
  p_rows jsonb,
  p_source_updated_at timestamptz,
  p_snapshot_count integer
) returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  n integer;
begin
  delete from public.derivative_strategy_history where portfolio_id = p_portfolio_id;

  insert into public.derivative_strategy_history (
    portfolio_id, close_date, last_seen_date, config_id, underlying, strategy_type, event_kind,
    fully_closed, closed_legs, config, positions, overrides, underlying_prices
  )
  select
    p_portfolio_id,
    (r->>'close_date')::date,
    (r->>'last_seen_date')::date,
    nullif(r->>'config_id', ''),
    r->>'underlying',
    r->>'strategy_type',
    r->>'event_kind',
    coalesce((r->>'fully_closed')::boolean, false),
    coalesce(r->'closed_legs', '[]'::jsonb),
    r->'config',
    coalesce(r->'positions', '[]'::jsonb),
    coalesce(r->'overrides', '[]'::jsonb),
    coalesce(r->'underlying_prices', '{}'::jsonb)
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) as r;
  get diagnostics n = row_count;

  insert into public.derivative_strategy_history_sync (portfolio_id, source_updated_at, snapshot_count, synced_at)
  values (p_portfolio_id, p_source_updated_at, coalesce(p_snapshot_count, 0), now())
  on conflict (portfolio_id) do update
    set source_updated_at = excluded.source_updated_at,
        snapshot_count = excluded.snapshot_count,
        synced_at = now();

  return n;
end;
$$;

grant execute on function public.replace_derivative_strategy_history(uuid, jsonb, timestamptz, integer) to authenticated;
