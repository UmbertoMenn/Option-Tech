/**
 * Computes portfolio metrics from freshly-saved positions and upserts
 * a historical_data record for the given snapshot date.
 * Called immediately after Excel upload — replaces the old EOD cron approach.
 */
import { supabase } from '@/integrations/supabase/client';
import { Position, PortfolioSummary } from '@/types/portfolio';
import { DerivativeOverride } from '@/types/derivativeOverrides';
import { categorizeDerivatives } from './derivativeStrategies';
import { analyzePortfolioRisk } from './riskCalculator';
import { calculateCurrencyExposure } from './currencyExposure';
import { computeSinglePortfolioNetting } from '@/hooks/useDerivativeNetting';
import { StrategyConfiguration } from '@/hooks/useStrategyConfigurations';
import { fetchLocalPrices, UnderlyingPrice } from '@/hooks/useUnderlyingPrices';
import { saveFullSnapshot, fetchFullSnapshot } from '@/lib/fullSnapshot';

interface UploadSnapshotInput {
  portfolioId: string;
  snapshotDate: string; // YYYY-MM-DD
  cashValue: number;
  /**
   * true quando la GP è stata aggiornata NELLO STESSO upload dei flussi CSV
   * (stessa DATA RIFERIMENTO dei titoli): in tal caso la GP è per costruzione
   * allineata allo snapshot e il check sui timestamp va bypassato — il file
   * è tipicamente datato al giorno precedente e i timestamp di scrittura
   * (odierni) risulterebbero sempre "successivi" alla snapshot date.
   */
  gpRefreshedInThisUpload?: boolean;
}

/** Metriche di historical_data che dipendono da posizioni + config strategie + prezzi congelati. */
export interface ConfigDependentMetrics {
  netting_total: number;
  netting_ex_cc: number;
  netting_ex_cc_np: number;
  netting_intrinsic_b: number;
  equity_exposure_pct: number;
  usd_exposure_pct: number;
}

/**
 * Calcolo puro (nessun I/O) delle metriche che cambiano con le configurazioni strategie:
 * netting (totale, intrinseco A/B), esposizione azionaria, esposizione USD.
 * Usato sia dall'upload/ricalcolo live sia dalla correzione delle config di uno snapshot storico.
 */
export function computeConfigDependentMetrics(input: {
  positions: Position[];
  overrides: DerivativeOverride[];
  strategyConfigs: StrategyConfiguration[];
  frozenPrices: Record<string, number>;
  totalValue: number;
  gpStockTotalValue: number;
}): ConfigDependentMetrics {
  const { positions, overrides, strategyConfigs, frozenPrices, totalValue, gpStockTotalValue } = input;
  const underlyingPrices: Record<string, UnderlyingPrice> = {};
  for (const [k, px] of Object.entries(frozenPrices)) underlyingPrices[k] = { price: px, currency: 'USD' };

  const nettingResult = computeSinglePortfolioNetting(positions, overrides, underlyingPrices, strategyConfigs);
  const nettingTotal = totalValue + nettingResult.totalNetting;
  const nettingIntrinsicA = totalValue + nettingResult.nettingIntrinsicA;
  const nettingIntrinsicB = totalValue + nettingResult.nettingIntrinsicB;

  const derivatives = positions.filter((p) => p.asset_type === 'derivative');
  const categories = categorizeDerivatives(derivatives, positions, overrides, strategyConfigs);
  const riskAnalysis = analyzePortfolioRisk(positions, categories);
  const equityNumerator = riskAnalysis.grandTotal + gpStockTotalValue;
  const equityExposurePct = nettingTotal > 0 ? Math.max(0, Math.min(1, equityNumerator / nettingTotal)) : 0.6;

  const currencyExposures = calculateCurrencyExposure(riskAnalysis);
  const totalExposure = currencyExposures.reduce((sum, c) => sum + c.totalRisk, 0);
  const usdExposure = currencyExposures.find((c) => c.currency === 'USD');
  const usdExposurePct = totalExposure > 0 && usdExposure ? usdExposure.totalRisk / totalExposure : 0;

  return {
    netting_total: nettingTotal,
    netting_ex_cc: nettingIntrinsicA, // mapped for compatibility
    netting_ex_cc_np: nettingIntrinsicA, // Netting Intrinseco (A)
    netting_intrinsic_b: nettingIntrinsicB,
    equity_exposure_pct: equityExposurePct,
    usd_exposure_pct: usdExposurePct,
  };
}

/** Valore delle posizioni non derivate allo snapshot (come in total_value). */
export function nonDerivativeSnapshotValue(positions: Position[]): number {
  return positions
    .filter((p) => p.asset_type !== 'derivative')
    .reduce((sum, p) => sum + (p.snapshot_market_value ?? p.market_value ?? 0), 0);
}

export async function upsertUploadSnapshot({ portfolioId, snapshotDate, cashValue, gpRefreshedInThisUpload }: UploadSnapshotInput): Promise<void> {
  try {
    // 1. Fetch freshly-saved positions
    const { data: positionsRaw, error: posErr } = await supabase
      .from('positions')
      .select('*')
      .eq('portfolio_id', portfolioId);

    if (posErr || !positionsRaw) {
      console.error('[UploadSnapshot] Error fetching positions:', posErr);
      return;
    }

    const positions = positionsRaw as unknown as Position[];

    // 2. Calculate total_value (non-derivative snapshot values + cash + GP)
    const positionsValue = nonDerivativeSnapshotValue(positions);
    
    // Fetch GP total value — but include it in the snapshot ONLY if the GP
    // is aligned with the portfolio snapshot date. Otherwise the GP belongs
    // to a different (later) point in time and would corrupt the historical
    // value of the portfolio for snapshotDate.
    const { data: portfolioData } = await supabase
      .from('portfolios')
      .select('gp_total_value')
      .eq('id', portfolioId)
      .single();

    const { data: gpRows } = await supabase
      .from('gp_holdings')
      .select('price_date, updated_at, created_at')
      .eq('portfolio_id', portfolioId);

    // Allineamento GP ↔ snapshot: la fonte di verità è price_date (la DATA
    // dei dati GP, scritta dal flusso CSV), NON i timestamp di scrittura.
    // I timestamp updated_at/created_at vengono riscritti ad ogni upload
    // (delete+insert) e ad ogni ricalcolo risultano "odierni", quindi sempre
    // successivi a una snapshot date tipicamente datata al giorno precedente:
    // usarli faceva sparire la GP dallo snapshot al primo ricalcolo
    // (es. dopo una modifica alle configurazioni strategie).
    const gpPriceDates = (gpRows || [])
      .map((r: any) => r.price_date as string | null)
      .filter((d): d is string => !!d)
      .sort();
    const maxGpPriceDate = gpPriceDates[gpPriceDates.length - 1];

    const latestGpTs = (gpRows || []).reduce<number>((max, r: any) => {
      const ts = new Date(r.updated_at || r.created_at || 0).getTime();
      return ts > max ? ts : max;
    }, 0);
    // End-of-day in UTC for the snapshot date
    const snapshotDayEnd = new Date(`${snapshotDate}T23:59:59Z`).getTime();
    const gpAlignedWithSnapshot = gpRefreshedInThisUpload === true
      // GP datata alla snapshot date (o precedente): dati non "dal futuro"
      || (!!maxGpPriceDate && maxGpPriceDate <= snapshotDate)
      // Fallback per righe GP senza price_date (dati storici pre-CSV)
      || (gpPriceDates.length === 0 && latestGpTs > 0 && latestGpTs <= snapshotDayEnd);

    const gpTotalValue = gpAlignedWithSnapshot ? (portfolioData?.gp_total_value || 0) : 0;

    const totalValue = positionsValue + cashValue + gpTotalValue;

    // 3. Fetch derivative overrides
    const { data: overridesRaw } = await supabase
      .from('derivative_overrides')
      .select('*')
      .eq('portfolio_id', portfolioId);
    const overrides = (overridesRaw || []) as unknown as DerivativeOverride[];

    // 3b. Fetch strategy configurations — DEVONO essere lette PRIMA del netting:
    //     determinano come i derivati vengono raggruppati in strategie (covered call,
    //     naked put, put spread, …) e quindi i valori di Netting Intrinseco (A/B).
    //     In precedenza venivano lette dopo e NON passate al netting: lo snapshot
    //     ricalcolava il netting ignorando del tutto la configurazione appena salvata.
    const { data: configsRaw } = await supabase
      .from('strategy_configurations')
      .select('*')
      .eq('portfolio_id', portfolioId);
    const strategyConfigs = (configsRaw || []) as unknown as StrategyConfiguration[];

    // 3c. Prezzi dei sottostanti CONGELATI per QUESTA data di snapshot.
    //     Principio: il netting non deve muoversi coi prezzi live. Per ogni sottostante
    //     il prezzo è fissato al momento del primo calcolo di QUESTO snapshot e non
    //     cambia più (gli snapshot storici restano quindi immutati per costruzione).
    //     Priorità per ogni underlying:
    //       1) prezzo già congelato in historical_data.snapshot_underlying_prices (questa data)
    //       2) altrimenti prezzo live preso UNA volta da underlying_prices e congelato ora
    //     I sottostanti che sono anche titoli in portafoglio usano il loro snapshot_price
    //     dall'Excel (gestito dentro il netting via associatedUnderlying) e non necessitano
    //     di questa mappa, ma vengono comunque congelati per coerenza/diagnostica.
    const derivativeUnderlyings = Array.from(
      new Set(
        positions
          .filter((p) => p.asset_type === 'derivative')
          .map((p) => p.underlying || p.description || '')
          .filter((u) => !!u),
      ),
    );

    // Prezzi già congelati per questa data (se lo snapshot esiste già) +
    // deposits/average_balance esistenti da preservare (prima venivano
    // azzerati ad ogni ricalcolo dello snapshot).
    const { data: existingSnap } = await supabase
      .from('historical_data')
      .select('snapshot_underlying_prices, deposits, average_balance')
      .eq('portfolio_id', portfolioId)
      .eq('snapshot_date', snapshotDate)
      .maybeSingle();
    const frozen: Record<string, number> = {
      ...(((existingSnap?.snapshot_underlying_prices as Record<string, number>) || {})),
    };

    // Solo i sottostanti non ancora congelati vengono presi dal feed live, una volta
    const missingKeys = derivativeUnderlyings.filter((k) => !(k in frozen) || !(frozen[k] > 0));
    if (missingKeys.length > 0) {
      try {
        const local = await fetchLocalPrices(missingKeys);
        for (const k of missingKeys) {
          const px = local.prices[k]?.price;
          if (typeof px === 'number' && px > 0) frozen[k] = px;
        }
      } catch (e) {
        console.error('[UploadSnapshot] Could not fetch underlying prices to freeze:', e);
      }
    }

    // 4-7. Netting (config + prezzi CONGELATI), esposizione azionaria e USD.
    //      Esposizione azionaria — formula allineata al Risk Analyzer:
    //      numeratore = grandTotal + stock GP allineate alla data; denominatore = netting_total.
    const { data: gpStocksRaw } = await supabase
      .from('gp_holdings')
      .select('asset_type, market_value')
      .eq('portfolio_id', portfolioId);
    const gpStockTotalValue = gpAlignedWithSnapshot
      ? (gpStocksRaw || [])
          .filter((h: any) => h.asset_type === 'stock')
          .reduce((sum: number, h: any) => sum + Number(h.market_value || 0), 0)
      : 0;
    const metrics = computeConfigDependentMetrics({
      positions,
      overrides,
      strategyConfigs,
      frozenPrices: frozen,
      totalValue,
      gpStockTotalValue,
    });

    // 8. Upsert into historical_data
    const { error } = await supabase
      .from('historical_data')
      .upsert({
        portfolio_id: portfolioId,
        snapshot_date: snapshotDate,
        total_value: totalValue,
        ...metrics,
        snapshot_underlying_prices: frozen as unknown as Record<string, number>,
        deposits: Number(existingSnap?.deposits ?? 0),
        average_balance: Number(existingSnap?.average_balance ?? 0),
      }, { onConflict: 'portfolio_id,snapshot_date' });

    // Congela anche lo snapshot COMPLETO (posizioni + configs + overrides + GP)
    // per la Visualizzazione Storica. Non blocca il flusso in caso di errore.
    await saveFullSnapshot(portfolioId, snapshotDate, cashValue);

    // Storico operazioni Strategie Derivati: ricostruito dagli snapshot completi appena
    // aggiornati (opzioni scadute/chiuse/rollate). Import dinamico: evita il ciclo con il
    // wizard strategie; non blocca il flusso snapshot.
    void import('@/lib/strategyHistorySync')
      .then(m => m.syncStrategyHistory(portfolioId))
      .catch(err => console.error('[UploadSnapshot] Sync storico strategie fallita:', err));

    if (error) {
      console.error('[UploadSnapshot] Upsert failed:', error.message);
    } else {
      console.log('[UploadSnapshot] Snapshot saved:', {
        portfolioId,
        snapshotDate,
        totalValue: Math.round(totalValue),
        nettingTotal: Math.round(metrics.netting_total),
        equityExposurePct: (metrics.equity_exposure_pct * 100).toFixed(1) + '%',
        usdExposurePct: (metrics.usd_exposure_pct * 100).toFixed(1) + '%',
      });
    }
  } catch (err) {
    console.error('[UploadSnapshot] Unexpected error:', err);
  }
}

/**
 * Ricalcola lo snapshot della snapshot_date corrente del portfolio,
 * rileggendo strategy_configurations aggiornate. Idempotente.
 * Da chiamare dopo ogni modifica a strategy_configurations.
 */
export async function recomputeLatestSnapshot(portfolioId: string): Promise<void> {
  try {
    if (!portfolioId || portfolioId === 'AGGREGATED' || portfolioId.startsWith('AGGREGATED_')) return;
    const { data: pf, error } = await supabase
      .from('portfolios')
      .select('snapshot_date, cash_value')
      .eq('id', portfolioId)
      .single();
    if (error) {
      console.error('[recomputeLatestSnapshot] Error reading portfolio:', error.message);
      return;
    }

    // La data di riferimento è normalmente portfolios.snapshot_date. Se manca
    // (es. portfolio popolato senza un upload che la imposti), ricadiamo sulla
    // data più recente già presente in historical_data: così il record che
    // l'utente sta effettivamente guardando viene comunque riscritto col netting
    // aggiornato, invece di uscire senza fare nulla.
    let snapshotDate = pf?.snapshot_date as string | null;
    if (!snapshotDate) {
      const { data: latest } = await supabase
        .from('historical_data')
        .select('snapshot_date')
        .eq('portfolio_id', portfolioId)
        .order('snapshot_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      snapshotDate = (latest?.snapshot_date as string) || null;
    }

    if (!snapshotDate) {
      console.log('[recomputeLatestSnapshot] No snapshot_date and no historical_data, skipping', portfolioId);
      return;
    }

    await upsertUploadSnapshot({
      portfolioId,
      snapshotDate,
      cashValue: Number(pf?.cash_value || 0),
    });
    console.log('[recomputeLatestSnapshot] Recomputed snapshot for', portfolioId, 'date', snapshotDate);
  } catch (err) {
    console.error('[recomputeLatestSnapshot] Unexpected error:', err);
  }
}

/**
 * Ricalcola le metriche di historical_data di una data STORICA dopo la correzione delle
 * sue configurazioni strategie. Lavora SOLO sui dati congelati di quella data (snapshot
 * completo + prezzi congelati in historical_data): non legge posizioni/config live e non
 * ricongela lo snapshot. Aggiorna solo i campi che dipendono dalle config (netting,
 * esposizioni); total_value, depositi e prezzi congelati restano invariati.
 */
export async function recomputeHistoricalSnapshot(portfolioId: string, snapshotDate: string): Promise<boolean> {
  try {
    const snap = await fetchFullSnapshot(portfolioId, snapshotDate);
    if (!snap) return false;
    const { data: hist, error: histErr } = await supabase
      .from('historical_data')
      .select('total_value, snapshot_underlying_prices')
      .eq('portfolio_id', portfolioId)
      .eq('snapshot_date', snapshotDate)
      .maybeSingle();
    if (histErr || !hist) {
      console.error('[recomputeHistoricalSnapshot] historical_data mancante:', histErr?.message);
      return false;
    }
    const totalValue = Number(hist.total_value ?? 0);
    // GP inclusa nel total_value di quella data? (stessa regola di allineamento dell'upload,
    // ricostruita dal valore salvato: ciò che eccede posizioni + cash è la GP)
    const gpIncluded = totalValue - nonDerivativeSnapshotValue(snap.positions) - snap.cash_value > 0.5;
    const gpStockTotalValue = gpIncluded
      ? (snap.gp_holdings || [])
          .filter((h: any) => h.asset_type === 'stock')
          .reduce((sum: number, h: any) => sum + Number(h.market_value || 0), 0)
      : 0;
    const metrics = computeConfigDependentMetrics({
      positions: snap.positions,
      overrides: snap.derivative_overrides,
      strategyConfigs: snap.strategy_configurations,
      frozenPrices: (hist.snapshot_underlying_prices as Record<string, number>) || {},
      totalValue,
      gpStockTotalValue,
    });
    const { error } = await supabase
      .from('historical_data')
      .update(metrics)
      .eq('portfolio_id', portfolioId)
      .eq('snapshot_date', snapshotDate);
    if (error) {
      console.error('[recomputeHistoricalSnapshot] Update failed:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[recomputeHistoricalSnapshot] Unexpected error:', err);
    return false;
  }
}
