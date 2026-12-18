import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Position } from '@/types/portfolio';
import type { DerivativeOverride } from '@/types/derivativeOverrides';
import type { StrategyConfiguration } from '@/hooks/useStrategyConfigurations';
import type { ClosedLeg, LegCloseReason } from '@/lib/strategyHistory';
import { syncStrategyHistory } from '@/lib/strategyHistorySync';

export interface StrategyHistoryRow {
  id: string;
  portfolio_id: string;
  close_date: string;
  last_seen_date: string;
  config_id: string | null;
  underlying: string;
  strategy_type: string;
  event_kind: LegCloseReason;
  fully_closed: boolean;
  closed_legs: ClosedLeg[];
  config: StrategyConfiguration;
  positions: Position[];
  overrides: DerivativeOverride[];
  underlying_prices: Record<string, number>;
}

/**
 * Storico operazioni Strategie Derivati dei portafogli indicati.
 * Prima della lettura verifica (e se serve ricostruisce) lo storico di ogni portafoglio;
 * in Visualizzazione Storica mostra solo le operazioni chiuse entro la data visualizzata.
 */
export function useStrategyHistory(portfolioIds: string[], asOfDate: string | null) {
  const key = [...portfolioIds].sort().join(',');
  return useQuery({
    queryKey: ['strategy-history', key, asOfDate],
    queryFn: async (): Promise<StrategyHistoryRow[]> => {
      if (portfolioIds.length === 0) return [];
      await Promise.all(portfolioIds.map(id =>
        syncStrategyHistory(id).catch(err => console.error('[StrategyHistory] sync fallita:', id, err)),
      ));
      let q = supabase
        .from('derivative_strategy_history')
        .select('*')
        .in('portfolio_id', portfolioIds)
        .order('close_date', { ascending: false })
        .order('underlying', { ascending: true });
      if (asOfDate) q = q.lte('close_date', asOfDate);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as StrategyHistoryRow[];
    },
    enabled: portfolioIds.length > 0,
    staleTime: 60_000,
  });
}
