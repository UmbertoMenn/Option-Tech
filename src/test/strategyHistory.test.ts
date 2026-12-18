import { describe, it, expect, vi } from 'vitest';
import { buildStrategyHistory, diffStrategySnapshots, closeReason, closedLegLabel, type StrategyHistorySnapshot } from '@/lib/strategyHistory';
import { Position } from '@/types/portfolio';
import { StrategyConfiguration } from '@/hooks/useStrategyConfigurations';

vi.spyOn(console, 'log').mockImplementation(() => {});

function pos(p: Partial<Position>): Position {
  return {
    id: Math.random().toString(36).slice(2),
    portfolio_id: 'pf1',
    isin: null, ticker: null, description: '', asset_type: 'derivative',
    currency: 'USD', exchange_rate: 1, quantity: 0,
    current_price: 1, avg_cost: 2, market_value: 100,
    profit_loss: null, profit_loss_pct: null, weight_pct: null,
    option_type: null, strike_price: null, expiry_date: null, underlying: null,
    snapshot_price: null, snapshot_market_value: null,
    created_at: '', updated_at: '',
    ...p,
  };
}
function cfg(c: Partial<StrategyConfiguration>): StrategyConfiguration {
  return {
    id: 'cfg1', portfolio_id: 'pf1', underlying: 'NVDA',
    strategy_type: 'naked_put', position_signatures: [],
    is_synthetic: false, linked_stock_id: null, linked_stock_slot_ids: [],
    sort_order: 0, config_locked: false, override_canceled_at: null, created_at: '', updated_at: '',
    ...c,
  };
}
const snap = (date: string, positions: Position[], configs: StrategyConfiguration[] = [], prices: Record<string, number> = {}): StrategyHistorySnapshot =>
  ({ snapshot_date: date, positions, strategy_configurations: configs, derivative_overrides: [], underlying_prices: prices });

const npCfg = (strike: number, expiry: string, qty = 1, id = 'np1') => cfg({
  id, strategy_type: 'naked_put',
  position_signatures: [{ option_type: 'put', strike, expiry, quantity_sign: -1, quantity_abs: qty }],
});
const put = (strike: number, expiry: string, qty: number, id?: string) =>
  pos({ id: id ?? `put-${strike}-${expiry}-${qty}`, option_type: 'put', quantity: qty, strike_price: strike, expiry_date: expiry, underlying: 'NVDA', description: `NVIDIA CORP OPTION PUT ${strike}` });
const nvdaStock = (qty: number, id = 'stk') => pos({ id, asset_type: 'stock', ticker: 'NVDA', description: 'NVIDIA CORP', quantity: qty, option_type: null });

describe('closeReason', () => {
  const sold = put(150, '2026-11-20', -1);
  it('scaduta / assegnata / rollata / chiusa', () => {
    expect(closeReason({ leg: sold, nextDate: '2026-11-25', stockDelta: 0, hasNewSameLeg: false })).toBe('scaduta');
    expect(closeReason({ leg: sold, nextDate: '2026-11-25', stockDelta: 100, hasNewSameLeg: false })).toBe('assegnata');
    expect(closeReason({ leg: sold, nextDate: '2026-11-25', stockDelta: 0, hasNewSameLeg: true })).toBe('rollata');
    expect(closeReason({ leg: sold, nextDate: '2026-11-10', stockDelta: 0, hasNewSameLeg: false })).toBe('chiusa');
    expect(closeReason({ leg: sold, nextDate: '2026-11-10', stockDelta: 0, hasNewSameLeg: true })).toBe('rollata');
  });
  it('call venduta scaduta con titolo in calo → assegnata; put comprata con titolo in calo → esercitata', () => {
    const sc = pos({ option_type: 'call', quantity: -1, strike_price: 200, expiry_date: '2026-11-20', underlying: 'NVDA' });
    expect(closeReason({ leg: sc, nextDate: '2026-11-25', stockDelta: -100, hasNewSameLeg: false })).toBe('assegnata');
    const lp = put(150, '2026-11-20', 1);
    expect(closeReason({ leg: lp, nextDate: '2026-11-25', stockDelta: -100, hasNewSameLeg: false })).toBe('esercitata');
  });
});

describe('diffStrategySnapshots', () => {
  it('naked put scaduta: evento con strategia congelata a last_seen_date e prezzo sottostante congelato', () => {
    const p = put(150, '2026-11-20', -1, 'p1');
    const ev = diffStrategySnapshots(
      snap('2026-11-18', [p], [npCfg(150, '2026-11-20')], { NVDA: 180, AAPL: 250 }),
      snap('2026-11-25', []),
      new Map(),
    );
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ close_date: '2026-11-25', last_seen_date: '2026-11-18', config_id: 'np1', strategy_type: 'naked_put', event_kind: 'scaduta', fully_closed: true });
    expect(ev[0].closed_legs).toEqual([expect.objectContaining({ option_type: 'put', strike: 150, quantity_closed: 1, quantity_sign: -1, reason: 'scaduta', last_price: 1 })]);
    expect(ev[0].positions.map(x => x.id)).toEqual(['p1']);
    expect(ev[0].underlying_prices).toEqual({ NVDA: 180 });
  });

  it('put assegnata: il titolo compare nello snapshot successivo', () => {
    const ev = diffStrategySnapshots(
      snap('2026-11-18', [put(150, '2026-11-20', -1)], [npCfg(150, '2026-11-20')]),
      snap('2026-11-25', [nvdaStock(100)]),
      new Map(),
    );
    expect(ev[0].event_kind).toBe('assegnata');
  });

  it('chiusura parziale (2 → 1 contratti) non chiude la strategia', () => {
    const ev = diffStrategySnapshots(
      snap('2026-10-01', [put(150, '2026-12-18', -2)], [npCfg(150, '2026-12-18', 2)]),
      snap('2026-10-08', [put(150, '2026-12-18', -1)]),
      new Map(),
    );
    expect(ev).toHaveLength(1);
    expect(ev[0].closed_legs[0]).toMatchObject({ quantity_closed: 1, reason: 'chiusa' });
    expect(ev[0].fully_closed).toBe(false);
  });

  it('roll: put chiusa e nuova put venduta sullo stesso sottostante → rollata, strategia prosegue', () => {
    const ev = diffStrategySnapshots(
      snap('2026-10-01', [put(150, '2026-11-20', -1)], [npCfg(150, '2026-11-20')]),
      snap('2026-10-08', [put(140, '2026-12-18', -1)]),
      new Map(),
    );
    expect(ev[0].event_kind).toBe('rollata');
    expect(ev[0].fully_closed).toBe(false);
  });

  it('nessuna variazione delle gambe → nessun evento (gli id cambiano a ogni upload)', () => {
    expect(diffStrategySnapshots(
      snap('2026-10-01', [put(150, '2026-12-18', -1, 'a')], [npCfg(150, '2026-12-18')]),
      snap('2026-10-08', [put(150, '2026-12-18', -1, 'b')]),
      new Map(),
    )).toEqual([]);
  });

  it('proof-of-bug: gamba chiusa non coperta dalle config dello snapshot (config non riconciliate) → classificata automaticamente', () => {
    const ev = diffStrategySnapshots(
      snap('2026-10-01', [put(150, '2026-11-20', -1)], []),
      snap('2026-11-25', []),
      new Map(),
    );
    expect(ev).toHaveLength(1);
    expect(ev[0].config_id).toBeNull();
    expect(ev[0].closed_legs[0].reason).toBe('scaduta');
  });

  it('due naked put sullo stesso sottostante: chiusa solo quella sparita', () => {
    const ev = diffStrategySnapshots(
      snap('2026-10-01', [put(150, '2026-11-20', -1), put(130, '2026-12-18', -1)], [npCfg(150, '2026-11-20', 1, 'a'), npCfg(130, '2026-12-18', 1, 'b')]),
      snap('2026-11-25', [put(130, '2026-12-18', -1)]),
      new Map(),
    );
    expect(ev.map(e => e.config_id)).toEqual(['a']);
  });
});

describe('buildStrategyHistory', () => {
  it('ordina gli snapshot e restituisce gli eventi dal più recente', () => {
    const s1 = snap('2026-09-01', [put(150, '2026-09-18', -1), put(140, '2026-10-16', -1)], [npCfg(150, '2026-09-18', 1, 'a'), npCfg(140, '2026-10-16', 1, 'b')]);
    const s2 = snap('2026-09-25', [put(140, '2026-10-16', -1)], [npCfg(140, '2026-10-16', 1, 'b')]);
    const s3 = snap('2026-10-20', []);
    const ev = buildStrategyHistory([s3, s1, s2], new Map());
    expect(ev.map(e => [e.close_date, e.config_id])).toEqual([['2026-10-20', 'b'], ['2026-09-25', 'a']]);
  });
  it('closedLegLabel', () => {
    expect(closedLegLabel({ option_type: 'put', strike: 150, expiry: '2026-09-18', quantity_sign: -1, quantity_closed: 2, reason: 'scaduta', last_price: null, avg_cost: null })).toBe('-2 PUT 150 set-26');
  });
});
