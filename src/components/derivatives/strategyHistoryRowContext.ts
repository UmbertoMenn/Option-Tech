import { createContext, useContext } from 'react';

/**
 * True quando una riga strategia è disegnata nello Storico operazioni (strategia già
 * chiusa, stato congelato): i controlli di gestione live (target di roll, roll-up) e gli
 * indicatori di prezzo "non aggiornato" non hanno senso e vengono nascosti.
 */
export const StrategyHistoryRowContext = createContext(false);

export function useIsStrategyHistoryRow(): boolean {
  return useContext(StrategyHistoryRowContext);
}
