/**
 * Sincronizzazione dello storico operazioni Strategie Derivati
 * (tabella derivative_strategy_history) a partire dagli snapshot completi.
 *
 * - Freschezza: lo storico di un portafoglio è aggiornato se updated_at massimo e numero
 *   degli snapshot completi coincidono con quelli dell'ultima sincronizzazione
 *   (derivative_strategy_history_sync). Upload, ricalcoli e cancellazioni di snapshot lo
 *   rendono quindi automaticamente obsoleto.
 * - Ricostruzione: intera e atomica per portafoglio (RPC replace_derivative_strategy_history),
 *   così re-upload o correzioni di una data passata si riflettono senza residui.
 */
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { Position } from '@/types/portfolio';
import type { DerivativeOverride } from '@/types/derivativeOverrides';
import type { StrategyConfiguration } from '@/hooks/useStrategyConfigurations';
import { fetchDynamicAliases } from '@/lib/costBasisStore';
import { buildStrategyHistory, quietly, type StrategyHistorySnapshot } from '@/lib/strategyHistory';

export interface StrategyHistorySyncResult {
  skipped: boolean;
  events: number;
}

async function runSync(portfolioId: string, force: boolean): Promise<StrategyHistorySyncResult> {
  const [metaRes, syncRes] = await Promise.all([
    supabase.from('portfolio_full_snapshots').select('snapshot_date, updated_at').eq('portfolio_id', portfolioId),
    supabase.from('derivative_strategy_history_sync').select('source_updated_at, snapshot_count').eq('portfolio_id', portfolioId).maybeSingle(),
  ]);
  if (metaRes.error) throw metaRes.error;
  const meta = metaRes.data ?? [];
  const sourceUpdatedAt = meta.reduce<string | null>((m, r) => {
    const t = (r.updated_at as string | null) ?? null;
    return t && (!m || new Date(t) > new Date(m)) ? t : m;
  }, null);

  const prevSync = syncRes.error ? null : syncRes.data;
  const fresh = !!prevSync &&
    prevSync.snapshot_count === meta.length &&
    (prevSync.source_updated_at == null ? sourceUpdatedAt == null
      : sourceUpdatedAt != null && new Date(prevSync.source_updated_at).getTime() === new Date(sourceUpdatedAt).getTime());
  if (!force && fresh) return { skipped: true, events: 0 };

  const [snapRes, histRes, aliases] = await Promise.all([
    supabase.from('portfolio_full_snapshots')
      .select('snapshot_date, positions, strategy_configurations, derivative_overrides')
      .eq('portfolio_id', portfolioId)
      .order('snapshot_date', { ascending: true }),
    supabase.from('historical_data')
      .select('snapshot_date, snapshot_underlying_prices')
      .eq('portfolio_id', portfolioId),
    fetchDynamicAliases(),
  ]);
  if (snapRes.error) throw snapRes.error;
  if (histRes.error) throw histRes.error;

  const pricesByDate = new Map<string, Record<string, number>>();
  for (const h of histRes.data ?? []) {
    pricesByDate.set(h.snapshot_date as string, (h.snapshot_underlying_prices ?? {}) as Record<string, number>);
  }
  const snapshots: StrategyHistorySnapshot[] = (snapRes.data ?? []).map(r => ({
    snapshot_date: r.snapshot_date as string,
    positions: (r.positions ?? []) as unknown as Position[],
    strategy_configurations: (r.strategy_configurations ?? []) as unknown as StrategyConfiguration[],
    derivative_overrides: (r.derivative_overrides ?? []) as unknown as DerivativeOverride[],
    underlying_prices: pricesByDate.get(r.snapshot_date as string) ?? null,
  }));

  const events = quietly(() => buildStrategyHistory(snapshots, aliases));

  const { data, error } = await supabase.rpc('replace_derivative_strategy_history', {
    p_portfolio_id: portfolioId,
    p_rows: events as unknown as Json,
    p_source_updated_at: sourceUpdatedAt,
    p_snapshot_count: meta.length,
  });
  if (error) throw error;
  return { skipped: false, events: Number(data ?? events.length) };
}

const running = new Map<string, Promise<StrategyHistorySyncResult>>();
const rerun = new Set<string>();

/**
 * Sincronizza lo storico di un portafoglio (no-op se già aggiornato, salvo force).
 * Chiamate concorrenti sullo stesso portafoglio si accodano in UN solo giro successivo.
 */
export function syncStrategyHistory(portfolioId: string, opts?: { force?: boolean }): Promise<StrategyHistorySyncResult> {
  const cur = running.get(portfolioId);
  if (cur) {
    rerun.add(portfolioId);
    return cur;
  }
  const p = runSync(portfolioId, !!opts?.force)
    .finally(() => {
      running.delete(portfolioId);
      if (rerun.delete(portfolioId)) void syncStrategyHistory(portfolioId).catch(() => {});
    });
  running.set(portfolioId, p);
  return p;
}
