/**
 * Storico operazioni delle Strategie Derivati.
 *
 * Fonte di verità: gli snapshot COMPLETI (portfolio_full_snapshots), che congelano per
 * ogni data posizioni, configurazioni strategie e override. Confrontando due snapshot
 * consecutivi (prev → next):
 *  - una gamba opzione presente in prev e assente (o ridotta) in next è un'operazione
 *    chiusa: SCADUTA se la scadenza è ≤ data di next (ASSEGNATA/ESERCITATA se nel
 *    frattempo il titolo sottostante si è mosso nella direzione dell'esercizio),
 *    altrimenti CHIUSA; in entrambi i casi ROLLATA se in next compare una nuova gamba
 *    dello stesso sottostante, tipo e verso;
 *  - le gambe chiuse sono attribuite alle strategie configurate in prev (stesso
 *    resolver della pagina); le gambe che le config di prev non coprono (config non
 *    ancora riconciliate al momento dello snapshot) sono classificate con la stessa
 *    auto-classificazione del wizard.
 *
 * Ogni evento congela la strategia COM'ERA all'ultimo snapshot prima della chiusura
 * (config + posizioni reali coinvolte + override + prezzi sottostanti congelati), così
 * la pagina la ridisegna con le stesse righe delle strategie attive.
 *
 * Funzione pura: nessun accesso al DB.
 */
import type { Position } from '@/types/portfolio';
import type { DerivativeOverride } from '@/types/derivativeOverrides';
import type { StrategyConfiguration } from '@/hooks/useStrategyConfigurations';
import { categorizeDerivatives } from '@/lib/derivativeStrategies';
import { canonicalKeyForPosition, type DynamicAliases } from '@/lib/tickerIdentity';
import { autoClassify, buildConfigsFromStrategies } from '@/components/derivatives/StrategyConfigWizard';

export type LegCloseReason = 'scaduta' | 'assegnata' | 'esercitata' | 'chiusa' | 'rollata';

export interface ClosedLeg {
  option_type: 'call' | 'put';
  strike: number;
  expiry: string;
  /** +1 comprata, -1 venduta */
  quantity_sign: number;
  /** contratti chiusi (valore assoluto) */
  quantity_closed: number;
  reason: LegCloseReason;
  /** prezzo opzione all'ultimo snapshot prima della chiusura */
  last_price: number | null;
  avg_cost: number | null;
}

export interface StrategyHistorySnapshot {
  snapshot_date: string; // YYYY-MM-DD
  positions: Position[];
  strategy_configurations: StrategyConfiguration[];
  derivative_overrides: DerivativeOverride[];
  /** historical_data.snapshot_underlying_prices della stessa data */
  underlying_prices?: Record<string, number> | null;
}

export interface StrategyHistoryEvent {
  /** data dello snapshot in cui l'operazione risulta chiusa */
  close_date: string;
  /** ultimo snapshot in cui la strategia era aperta: stato congelato */
  last_seen_date: string;
  config_id: string | null;
  underlying: string;
  strategy_type: string;
  /** motivo prevalente (se le gambe hanno motivi diversi: il primo per priorità) */
  event_kind: LegCloseReason;
  /** nessuna gamba opzione resta aperta in next, nessun roll, titolo collegato non più detenuto */
  fully_closed: boolean;
  closed_legs: ClosedLeg[];
  /** config congelata (eventualmente sintetizzata dall'auto-classificazione) */
  config: StrategyConfiguration;
  /** posizioni REALI di prev coinvolte (gambe + titolo collegato) */
  positions: Position[];
  overrides: DerivativeOverride[];
  /** prezzi sottostanti congelati a last_seen_date, solo per le chiavi della strategia */
  underlying_prices: Record<string, number>;
}

const isOption = (p: Position) =>
  p.asset_type === 'derivative' && (p.option_type === 'call' || p.option_type === 'put') &&
  !(p.description || '').toUpperCase().includes('EUROFOREX');
const isStockLike = (p: Position) => p.asset_type === 'stock' || p.asset_type === 'etf';
const sgn = (q: number) => (q >= 0 ? 1 : -1);
const normExpiry = (e: string | null | undefined) => (e || '').slice(0, 10);

/** Identità di una gamba opzione indipendente dagli id (che cambiano a ogni upload). */
export function legKey(p: Position, aliases: DynamicAliases): string {
  return [
    canonicalKeyForPosition(p, aliases),
    (p.option_type || '').toLowerCase(),
    Number(p.strike_price || 0).toFixed(4),
    normExpiry(p.expiry_date),
    sgn(Number(p.quantity) || 0),
  ].join('|');
}

function qtyByLegKey(positions: Position[], aliases: DynamicAliases): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of positions) {
    if (!isOption(p)) continue;
    const q = Math.abs(Number(p.quantity) || 0);
    if (q <= 0) continue;
    const k = legKey(p, aliases);
    m.set(k, (m.get(k) || 0) + q);
  }
  return m;
}

function stockQtyByUnderlying(positions: Position[], aliases: DynamicAliases): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of positions) {
    if (!isStockLike(p)) continue;
    const k = canonicalKeyForPosition(p, aliases);
    m.set(k, (m.get(k) || 0) + (Number(p.quantity) || 0));
  }
  return m;
}

const REASON_PRIORITY: LegCloseReason[] = ['assegnata', 'esercitata', 'scaduta', 'rollata', 'chiusa'];

/** Motivo di chiusura di una gamba tra prev e next. */
export function closeReason(args: {
  leg: Position;
  nextDate: string;
  stockDelta: number;
  hasNewSameLeg: boolean;
}): LegCloseReason {
  const { leg, nextDate, stockDelta, hasNewSameLeg } = args;
  const expiry = normExpiry(leg.expiry_date);
  if (expiry && expiry <= nextDate) {
    const sold = Number(leg.quantity) < 0;
    const isPut = leg.option_type === 'put';
    // Esercizio: put venduta / call comprata → titolo in aumento; call venduta / put comprata → in calo.
    const exerciseUp = (sold && isPut) || (!sold && !isPut);
    if ((exerciseUp && stockDelta > 0) || (!exerciseUp && stockDelta < 0)) {
      return sold ? 'assegnata' : 'esercitata';
    }
    // Rimpiazzata alla scadenza da una nuova gamba dello stesso tipo e verso: roll a scadenza.
    return hasNewSameLeg ? 'rollata' : 'scaduta';
  }
  return hasNewSameLeg ? 'rollata' : 'chiusa';
}

interface ConfigShare {
  config: StrategyConfiguration;
  linkedStock: Position | null;
  /** quota della config per chiave gamba (contratti) + posizione reale di riferimento */
  legs: Map<string, { qty: number; position: Position }>;
}

function sharesFromConfigs(
  derivs: Position[],
  positions: Position[],
  overrides: DerivativeOverride[],
  configs: StrategyConfiguration[],
  aliases: DynamicAliases,
): ConfigShare[] {
  if (configs.length === 0) return [];
  const cats = categorizeDerivatives(derivs, positions, overrides, configs, { configOnly: true, dynamicAliases: aliases });
  const byId = new Map(configs.map(c => [c.id, c]));
  const realById = new Map(positions.map(p => [p.id, p]));
  const out: ConfigShare[] = [];
  for (const rc of cats.resolvedConfigs) {
    const config = byId.get(rc.configId);
    if (!config) continue;
    const legs = new Map<string, { qty: number; position: Position }>();
    for (const vp of rc.matchedPositions) {
      if (!isOption(vp)) continue;
      const real = realById.get(vp.id) ?? vp;
      const k = legKey(real, aliases);
      const cur = legs.get(k);
      legs.set(k, { qty: (cur?.qty || 0) + Math.abs(Number(vp.quantity) || 0), position: real });
    }
    out.push({ config, linkedStock: rc.linkedStock ?? null, legs });
  }
  return out;
}

function syntheticConfigs(
  orphanLegs: Position[],
  allPositions: Position[],
  aliases: DynamicAliases,
  portfolioId: string,
  date: string,
): StrategyConfiguration[] {
  if (orphanLegs.length === 0) return [];
  const strategies = autoClassify(orphanLegs, allPositions, [], aliases);
  const params = buildConfigsFromStrategies(strategies, aliases);
  return params.map((p, i) => ({
    id: `hist-auto-${date}-${i}`,
    portfolio_id: portfolioId,
    underlying: p.underlying,
    strategy_type: p.strategy_type,
    position_signatures: p.position_signatures,
    is_synthetic: p.is_synthetic ?? false,
    linked_stock_id: p.linked_stock_id ?? null,
    linked_stock_slot_ids: p.linked_stock_slot_ids ?? [],
    sort_order: p.sort_order ?? i,
    config_locked: false,
    override_canceled_at: null,
    created_at: `${date}T00:00:00Z`,
    updated_at: `${date}T00:00:00Z`,
  }));
}

/** Eventi di chiusura tra due snapshot consecutivi. */
export function diffStrategySnapshots(
  prev: StrategyHistorySnapshot,
  next: StrategyHistorySnapshot,
  aliases: DynamicAliases,
): StrategyHistoryEvent[] {
  const prevPositions = prev.positions || [];
  const prevDerivs = prevPositions.filter(p => p.asset_type === 'derivative');
  const prevQty = qtyByLegKey(prevPositions, aliases);
  const nextQty = qtyByLegKey(next.positions || [], aliases);

  // Quantità chiusa per chiave gamba
  const closedQty = new Map<string, number>();
  for (const [k, q] of prevQty) {
    const c = q - (nextQty.get(k) || 0);
    if (c > 1e-9) closedQty.set(k, c);
  }
  if (closedQty.size === 0) return [];

  // Nuove gambe in next (per riconoscere i roll): sottostante|tipo|verso
  const newLegFamilies = new Set<string>();
  for (const [k, q] of nextQty) {
    const added = q - (prevQty.get(k) || 0);
    if (added <= 1e-9) continue;
    const [u, t, , , s] = k.split('|');
    newLegFamilies.add(`${u}|${t}|${s}`);
  }
  const prevStock = stockQtyByUnderlying(prevPositions, aliases);
  const nextStock = stockQtyByUnderlying(next.positions || [], aliases);

  const portfolioId = prevPositions[0]?.portfolio_id || '';
  const shares = sharesFromConfigs(prevDerivs, prevPositions, prev.derivative_overrides || [], prev.strategy_configurations || [], aliases);

  // Gambe chiuse non coperte da alcuna config di prev → auto-classificazione
  const covered = new Map<string, number>();
  for (const s of shares) for (const [k, l] of s.legs) covered.set(k, (covered.get(k) || 0) + l.qty);
  const orphanLegs: Position[] = [];
  for (const [k, c] of closedQty) {
    const uncovered = Math.min(c, (prevQty.get(k) || 0) - (covered.get(k) || 0));
    if (uncovered <= 1e-9) continue;
    const pos = prevDerivs.find(p => isOption(p) && legKey(p, aliases) === k);
    if (pos) orphanLegs.push({ ...pos, quantity: sgn(Number(pos.quantity)) * uncovered });
  }
  if (orphanLegs.length > 0) {
    const synth = syntheticConfigs(orphanLegs, [...prevPositions.filter(isStockLike), ...orphanLegs], aliases, portfolioId, prev.snapshot_date);
    shares.push(...sharesFromConfigs(orphanLegs, [...prevPositions.filter(isStockLike), ...orphanLegs], [], synth, aliases));
  }

  // Attribuzione delle quantità chiuse alle strategie (prima chi chiude per intero)
  const remainingClosed = new Map(closedQty);
  const allocated = new Map<ConfigShare, Map<string, number>>();
  const allocate = (pred: (s: ConfigShare, k: string, share: number, rem: number) => boolean) => {
    for (const s of shares) {
      for (const [k, l] of s.legs) {
        const rem = remainingClosed.get(k) || 0;
        if (rem <= 1e-9) continue;
        const already = allocated.get(s)?.get(k) || 0;
        const free = l.qty - already;
        if (free <= 1e-9 || !pred(s, k, free, rem)) continue;
        const take = Math.min(free, rem);
        if (!allocated.has(s)) allocated.set(s, new Map());
        allocated.get(s)!.set(k, already + take);
        remainingClosed.set(k, rem - take);
      }
    }
  };
  allocate((_s, _k, free, rem) => rem >= free - 1e-9); // quota interamente chiusa
  allocate(() => true);                                   // chiusure parziali

  const events: StrategyHistoryEvent[] = [];
  for (const s of shares) {
    const alloc = allocated.get(s);
    if (!alloc || alloc.size === 0) continue;

    const closed_legs: ClosedLeg[] = [];
    for (const [k, q] of alloc) {
      const pos = s.legs.get(k)!.position;
      const u = k.split('|')[0];
      const reason = closeReason({
        leg: pos,
        nextDate: next.snapshot_date,
        stockDelta: (nextStock.get(u) || 0) - (prevStock.get(u) || 0),
        hasNewSameLeg: newLegFamilies.has(`${u}|${(pos.option_type || '').toLowerCase()}|${sgn(Number(pos.quantity))}`),
      });
      closed_legs.push({
        option_type: pos.option_type as 'call' | 'put',
        strike: Number(pos.strike_price || 0),
        expiry: normExpiry(pos.expiry_date),
        quantity_sign: sgn(Number(pos.quantity)),
        quantity_closed: q,
        reason,
        last_price: pos.current_price ?? null,
        avg_cost: pos.avg_cost ?? null,
      });
    }
    closed_legs.sort((a, b) => a.expiry.localeCompare(b.expiry) || a.strike - b.strike);

    // Chiusa per intero: nessuna gamba opzione residua, nessun roll e nessun titolo collegato
    // ancora detenuto (una covered call con le azioni ancora in carico prosegue).
    const allLegsClosed = [...s.legs].every(([k, l]) => (alloc.get(k) || 0) >= l.qty - 1e-9);
    const rolled = closed_legs.some(l => l.reason === 'rollata');
    const stockKey = s.linkedStock && !s.linkedStock.id.startsWith('dummy-')
      ? canonicalKeyForPosition(s.linkedStock, aliases) : null;
    const stockStillHeld = !!stockKey && (nextStock.get(stockKey) || 0) > 0;
    const fully_closed = allLegsClosed && !rolled && !stockStillHeld;
    const event_kind = REASON_PRIORITY.find(r => closed_legs.some(l => l.reason === r)) ?? 'chiusa';

    // Posizioni reali da congelare: gambe della strategia + titolo collegato
    const posMap = new Map<string, Position>();
    for (const l of s.legs.values()) posMap.set(l.position.id, l.position);
    if (s.linkedStock && !s.linkedStock.id.startsWith('dummy-')) {
      const realStock = prevPositions.find(p => p.id === s.linkedStock!.id) ?? s.linkedStock;
      posMap.set(realStock.id, realStock);
    }
    const positions = [...posMap.values()];
    const ids = new Set(positions.map(p => p.id));
    const overrides = (prev.derivative_overrides || []).filter(o =>
      [o.position_id, o.sold_put_id, o.bought_put_id, o.sold_call_id, o.bought_call_id].some(id => !!id && ids.has(id)));

    const prices: Record<string, number> = {};
    for (const p of positions) {
      const key = p.underlying || p.description || '';
      const px = prev.underlying_prices?.[key];
      if (key && typeof px === 'number' && px > 0) prices[key] = px;
    }

    events.push({
      close_date: next.snapshot_date,
      last_seen_date: prev.snapshot_date,
      config_id: s.config.id.startsWith('hist-auto-') ? null : s.config.id,
      underlying: s.config.underlying,
      strategy_type: s.config.strategy_type,
      event_kind,
      fully_closed,
      closed_legs,
      config: s.config,
      positions,
      overrides,
      underlying_prices: prices,
    });
  }
  return events;
}

/** Storico completo da una serie di snapshot (qualsiasi ordine). */
export function buildStrategyHistory(
  snapshots: StrategyHistorySnapshot[],
  aliases: DynamicAliases,
): StrategyHistoryEvent[] {
  const sorted = [...snapshots].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date));
  const out: StrategyHistoryEvent[] = [];
  for (let i = 1; i < sorted.length; i++) {
    out.push(...diffStrategySnapshots(sorted[i - 1], sorted[i], aliases));
  }
  return out.sort((a, b) => b.close_date.localeCompare(a.close_date) || a.underlying.localeCompare(b.underlying));
}

/** Il resolver strategie logga per ogni config: silenziato durante elaborazioni sincrone ripetute. */
export function quietly<T>(fn: () => T): T {
  const orig = console.log;
  console.log = () => {};
  try {
    return fn();
  } finally {
    console.log = orig;
  }
}

export const CLOSE_REASON_LABELS: Record<LegCloseReason, string> = {
  scaduta: 'Scaduta',
  assegnata: 'Assegnata',
  esercitata: 'Esercitata',
  chiusa: 'Chiusa',
  rollata: 'Rollata',
};

/** Firma leggibile di una gamba chiusa: "-2 PUT 150 set-26". */
export function closedLegLabel(l: ClosedLeg): string {
  const [y, m] = l.expiry.split('-');
  const months = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  const exp = y && m ? `${months[Number(m) - 1] ?? m}-${y.slice(2)}` : l.expiry;
  return `${l.quantity_sign < 0 ? '-' : '+'}${l.quantity_closed} ${l.option_type.toUpperCase()} ${l.strike} ${exp}`;
}

