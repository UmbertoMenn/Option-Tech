import * as XLSX from '@e965/xlsx';
import { stripSpreadsheetPreamble, isBinarySpreadsheet } from './spreadsheetBytes';

export interface ParsedOrder {
  operation: 'buy' | 'sell';
  symbol: string;
  status: string;
  avgPrice: number;
  quantity: number;
  optionType: 'CALL' | 'PUT' | null;
  orderValue: number; // quantity * avgPrice * 100 (options) or quantity * avgPrice (stocks)
  validityDate?: string; // Data Validità in formato DD/MM/YYYY
  expiryDate?: string; // Scadenza dal file Excel
  isStockTrade?: boolean;    // true for NN rows (stock buy/sell)
  isAssignment?: boolean;    // true for synthetic assignment orders
  assignmentStrike?: number; // strike of the assigned PUT
  assignmentPutSymbol?: string; // symbol of the assigned PUT (for URL generation)
}

/**
 * Valore firmato di una riga d'ordine, per la sola visualizzazione (colore e
 * segno +/- nella tabella "Operazioni" della calcolatrice premi).
 *
 * `order.orderValue` e' per costruzione una magnitudine sempre positiva
 * (quantity * avgPrice * 100): il segno di acquisto/vendita viene applicato
 * solo in fase di somma nei totali (netPremium += per le vendite, -= per gli
 * acquisti), mai memorizzato nel campo stesso. Usare `orderValue >= 0`
 * direttamente per decidere colore/segno di una riga fa apparire ogni
 * acquisto con "+" invece che con "-" (bug del 2026-08-03).
 *
 * Le righe di assegnazione (isAssignment, da buildAssignmentOrder) sono
 * l'unica eccezione: il loro orderValue e' gia' naturalmente firmato come
 * guadagno/perdita e va usato cosi' com'e'.
 */
export function getSignedOrderValue(order: Pick<ParsedOrder, 'orderValue' | 'operation' | 'isAssignment'>): number {
  if (order.isAssignment) return order.orderValue;
  return (order.operation === 'sell' ? 1 : -1) * Math.abs(order.orderValue);
}

export interface OrderParseResult {
  allOrders: ParsedOrder[];
  filteredOrders: ParsedOrder[];
  totalBuys: number;
  totalSells: number;
  netPremium: number; // Sum with signs (sells positive, buys negative)
  grossPremium: number; // Absolute value of netPremium
  firstOperationDate: string | null; // Earliest validity date
}

// Column name mappings (Italian Excel format)
const COLUMN_MAPPINGS = {
  operation: ['Operazione', 'operazione', 'OPERAZIONE'],
  symbol: ['Simbolo', 'simbolo', 'SIMBOLO', 'Titolo', 'titolo', 'TITOLO'],
  status: ['Stato', 'stato', 'STATO'],
  avgPrice: ['Prz Medio', 'prz medio', 'PRZ MEDIO', 'Prezzo Medio', 'prezzo medio'],
  quantity: ['Qtà Eseguita', 'qta eseguita', 'QTA ESEGUITA', 'Quantità Eseguita', 'quantità eseguita', 'Qtà/VN', 'QTA/VN', 'qtà/vn'],
  callPut: ['Call/Put', 'call/put', 'CALL/PUT', 'CallPut', 'callput'],
  validityDate: ['Data Validità', 'data validità', 'DATA VALIDITÀ', 'Data Validita', 'data validita', 'DATA VALIDITA'],
  expiryDate: ['Scadenza', 'scadenza', 'SCADENZA', 'Data Scadenza', 'data scadenza', 'DATA SCADENZA'],
};

function findColumnIndex(headers: string[], possibleNames: string[]): number {
  for (const name of possibleNames) {
    const idx = headers.findIndex(h => h?.toLowerCase().trim() === name.toLowerCase().trim());
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parse number from Italian format (comma as decimal separator)
 * Examples: "8,4" -> 8.4, "12,80" -> 12.80, "1.250,50" -> 1250.50
 * Also handles apostrophes (common in Excel exports): "'8,4" -> 8.4
 */
function parseNumber(value: any): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    // Remove whitespace, non-breaking spaces, and leading apostrophes
    let cleaned = value
      .replace(/\s/g, '')
      .replace(/\u00A0/g, '')  // non-breaking space
      .replace(/^'+/, '');     // leading apostrophes
    
    // Italian format uses . as thousands separator and , as decimal
    // Check if string contains both . and , - Italian format
    if (cleaned.includes('.') && cleaned.includes(',')) {
      // Remove thousands separator (.) and replace decimal (,) with .
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else if (cleaned.includes(',')) {
      // Only comma - treat as decimal separator
      cleaned = cleaned.replace(',', '.');
    }
    // If only dots, assume it's already correct format
    
    const result = parseFloat(cleaned) || 0;
    return result;
  }
  return 0;
}

function normalizeOperation(value: string): 'buy' | 'sell' {
  const lower = value.toLowerCase().trim();
  if (lower === 'vendita' || lower === 'sell' || lower === 'v') {
    return 'sell';
  }
  return 'buy'; // Default to buy for 'Acquisto', 'Buy', 'A', etc.
}

function normalizeOptionType(value: string): 'CALL' | 'PUT' | null {
  if (!value) return null;
  const upper = value.toUpperCase().trim();
  if (upper === 'CALL' || upper === 'C') return 'CALL';
  if (upper === 'PUT' || upper === 'P') return 'PUT';
  return null;
}

/**
 * Extract ticker from option symbol (e.g., "TSLAG6C480" -> "TSLA")
 * Option symbols typically have format: TICKER + DATE_CODE + TYPE + STRIKE
 */
function extractTickerFromSymbol(symbol: string): string {
  if (!symbol) return '';
  
  // Common patterns:
  // TSLAG6C480 -> TSLA (4 chars before date code)
  // NVDAG6C150 -> NVDA
  // GOOGG6C180 -> GOOG
  // MSFTG6C400 -> MSFT
  
  // Look for pattern: letters followed by letter+digit (month code)
  const match = symbol.match(/^([A-Z]{1,5})[A-Z]\d/i);
  if (match) {
    return match[1].toUpperCase();
  }
  
  // Fallback: take first 4 characters if they're all letters
  const prefix = symbol.substring(0, 4);
  if (/^[A-Z]+$/i.test(prefix)) {
    return prefix.toUpperCase();
  }
  
  return symbol.toUpperCase();
}

/**
 * Check if a symbol matches the target ticker
 */
export function symbolMatchesTicker(symbol: string, ticker: string): boolean {
  if (!symbol || !ticker) return false;
  
  const extractedTicker = extractTickerFromSymbol(symbol);
  return extractedTicker.toUpperCase() === ticker.toUpperCase();
}

/**
 * Try to parse HTML table from text content
 */
function parseHtmlTable(htmlContent: string): any[][] {
  const rows: any[][] = [];
  
  // Find all table rows
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
  
  let rowMatch;
  while ((rowMatch = rowRegex.exec(htmlContent)) !== null) {
    const rowContent = rowMatch[1];
    const cells: any[] = [];
    
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      // Clean HTML tags and decode entities
      let cellValue = cellMatch[1]
        .replace(/<[^>]*>/g, '') // Remove HTML tags
        .replace(/^'+/, '') // Remove leading apostrophes (common in Italian Excel)
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
      
      cells.push(cellValue);
    }
    
    if (cells.length > 0) {
      rows.push(cells);
    }
  }
  
  return rows;
}

/**
 * Parse date from Italian format (DD/MM/YYYY or DD-MM-YYYY)
 * Returns ISO date string or null
 * Exported so UI can reuse the same logic when recalculating after row removal
 */
export function toIsoDateFromIT(value: string | undefined | null): string | null {
  if (!value) return null;
  
  // Remove leading apostrophes (common in Italian Excel exports) and trim
  const cleaned = value.trim().replace(/^'+/, '');
  
  // Try DD/MM/YYYY or DD-MM-YYYY
  const match = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);
    
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 2000) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  
  return null;
}

/**
 * Find the earliest date from a list of validity date strings (Italian format)
 * Exported so UI can reuse the same logic when recalculating after row removal
 */
export function findFirstOperationDate(validityDates: (string | undefined)[]): string | null {
  const isoDates = validityDates
    .map(d => toIsoDateFromIT(d))
    .filter((d): d is string => d !== null);
  
  if (isoDates.length === 0) return null;
  return isoDates.sort()[0]; // ISO dates sort correctly as strings
}

/**
 * Find the most recent date from a list of validity date strings (Italian format)
 * Used for showing "Data ultima operazione" in the UI
 */
export function findLastOperationDate(validityDates: (string | undefined)[]): string | null {
  const isoDates = validityDates
    .map(d => toIsoDateFromIT(d))
    .filter((d): d is string => d !== null);
  
  if (isoDates.length === 0) return null;
  return isoDates.sort().reverse()[0]; // Most recent date
}

/**
 * Generate a unique key for an order for deduplication purposes
 * Used when merging orders from multiple Excel files
 */
export function orderKey(o: ParsedOrder): string {
  const normalizedDate = toIsoDateFromIT(o.validityDate) || o.validityDate || '';
  return `${o.symbol}|${o.operation}|${o.avgPrice}|${o.quantity}|${normalizedDate}`;
}

/**
 * Check if a strategy leg is "open" in the loaded orders.
 * A leg is open if the net quantity of matching orders (same optionType + strike)
 * has the same sign as the leg's quantity in the portfolio.
 */
export function isLegOpenInOrders(
  orders: ParsedOrder[],
  leg: { optionType: 'CALL' | 'PUT'; strikePrice: number; quantity: number }
): boolean {
  const legOrders = orders.filter(o => {
    const strike = extractStrikeFromSymbol(o.symbol);
    return o.optionType === leg.optionType && strike === leg.strikePrice;
  });

  if (legOrders.length === 0) return false;

  // Sort by validity date
  const sorted = [...legOrders].sort((a, b) => {
    const da = toIsoDateFromIT(a.validityDate) || '';
    const db = toIsoDateFromIT(b.validityDate) || '';
    return da.localeCompare(db);
  });

  // Calculate net quantity (sell = positive, buy = negative)
  let netQty = 0;
  for (const order of sorted) {
    if (order.operation === 'sell') netQty += order.quantity;
    else netQty -= order.quantity;
  }

  // Portfolio leg: quantity < 0 means sold, > 0 means bought
  if (leg.quantity < 0) return netQty > 0; // sold in portfolio → net sells > 0 in orders
  if (leg.quantity > 0) return netQty < 0; // bought in portfolio → net buys in orders
  return false;
}

/**
 * Merge new orders with existing ones, avoiding duplicates
 */
/**
 * Merge new orders with existing ones, avoiding duplicates.
 * If afterDate is provided (ISO format), only new orders with validityDate strictly
 * after that date will be considered for merge.
 */
export function mergeOrders(existingOrders: ParsedOrder[], newOrders: ParsedOrder[], afterDate?: string | null): ParsedOrder[] {
  const merged = [...existingOrders];
  const existingKeys = new Set(existingOrders.map(orderKey));
  
  for (const newOrder of newOrders) {
    // Skip duplicates
    if (existingKeys.has(orderKey(newOrder))) continue;
    
    // If afterDate is set, skip orders that are not strictly after it
    if (afterDate) {
      const orderIso = toIsoDateFromIT(newOrder.validityDate);
      if (!orderIso || orderIso <= afterDate) continue;
    }
    
    merged.push(newOrder);
  }
  
  return merged;
}

/**
 * Check if the content appears to be HTML (table-based Excel export)
 * Extended detection to catch files starting with <table> or containing HTML tags
 */
function isHtmlContent(textData: string): boolean {
  const trimmed = textData.trim().toLowerCase();
  
  // Direct HTML document indicators
  if (trimmed.startsWith('<html') || trimmed.startsWith('<!doctype')) {
    return true;
  }
  
  // Table-only HTML (common Italian broker export format)
  if (trimmed.startsWith('<table')) {
    return true;
  }
  
  // Frameset HTML (old Excel web exports)
  if (trimmed.startsWith('<frameset') || textData.includes('<frameset')) {
    return true;
  }
  
  // Microsoft Office Excel namespace
  if (textData.includes('xmlns:x="urn:schemas-microsoft-com:office:excel"')) {
    return true;
  }
  
  // Contains typical HTML table structure tags
  if (textData.includes('<table') && textData.includes('<tr') && textData.includes('<td')) {
    return true;
  }
  
  return false;
}

/**
 * Check if parsed prices look suspicious (likely wrong decimal parsing)
 * Returns true if prices seem implausibly high for options
 */
function hasSuspiciousPrices(orders: ParsedOrder[]): boolean {
  if (orders.length === 0) return false;
  
  // Count how many prices are suspiciously high (>= 500 for options is very unusual)
  const suspiciousCount = orders.filter(o => o.avgPrice >= 500).length;
  
  // If more than 30% of prices are suspicious, likely parsing error
  return suspiciousCount > orders.length * 0.3;
}

/**
 * Parse orders from raw text data (pure function for testing)
 * This is the core parsing logic without FileReader
 */
export function parseOrdersFromTextData(textData: string): ParsedOrder[] {
  let rawData: any[][] = [];
  const shouldParseAsHtml = isHtmlContent(textData);
  
  if (shouldParseAsHtml) {
    if (import.meta.env.DEV) {
      console.log('[orderFileParser] Detected HTML-based Excel, parsing as HTML table');
    }
    rawData = parseHtmlTable(textData);
    
    // If HTML parsing didn't yield enough data, try xlsx as fallback
    if (rawData.length < 2) {
      if (import.meta.env.DEV) {
        console.log('[orderFileParser] HTML parsing yielded insufficient data, trying xlsx fallback');
      }
      try {
        const workbook = XLSX.read(textData, { type: 'string' });
        for (const name of workbook.SheetNames) {
          const ws = workbook.Sheets[name];
          const sheetData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }) as any[][];
          if (sheetData.length > rawData.length) {
            rawData = sheetData;
          }
        }
      } catch (xlsxErr) {
        if (import.meta.env.DEV) {
          console.warn('[orderFileParser] XLSX fallback also failed:', xlsxErr);
        }
      }
    }
  } else {
    // Try standard xlsx parsing with raw: false to preserve string formatting
    try {
      const workbook = XLSX.read(textData, { type: 'string' });
      for (const name of workbook.SheetNames) {
        const ws = workbook.Sheets[name];
        const sheetData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }) as any[][];
        if (sheetData.length > rawData.length) {
          rawData = sheetData;
        }
      }
    } catch {
      // If string parsing fails, the caller should try binary
      throw new Error('PARSE_AS_BINARY');
    }
  }
  
  return parseOrdersFromRawData(rawData, textData);
}

/**
 * Parse orders from raw 2D array data
 */
function parseOrdersFromRawData(rawData: any[][], originalTextData?: string): ParsedOrder[] {
  if (rawData.length < 2) {
    throw new Error('Nessun dato trovato nel file');
  }
  
  // First row is headers - handle potential empty cells and apostrophes
  const headers = rawData[0].map(h => String(h || '').trim().replace(/^'+/, ''));
  
  if (import.meta.env.DEV) {
    console.log('[orderFileParser] Headers found:', headers);
  }
  
  // Find column indices
  const colIndices = {
    operation: findColumnIndex(headers, COLUMN_MAPPINGS.operation),
    symbol: findColumnIndex(headers, COLUMN_MAPPINGS.symbol),
    status: findColumnIndex(headers, COLUMN_MAPPINGS.status),
    avgPrice: findColumnIndex(headers, COLUMN_MAPPINGS.avgPrice),
    quantity: findColumnIndex(headers, COLUMN_MAPPINGS.quantity),
    callPut: findColumnIndex(headers, COLUMN_MAPPINGS.callPut),
    validityDate: findColumnIndex(headers, COLUMN_MAPPINGS.validityDate),
    expiryDate: findColumnIndex(headers, COLUMN_MAPPINGS.expiryDate),
  };
  
  // Validate required columns
  if (colIndices.operation === -1 || colIndices.symbol === -1 || 
      colIndices.status === -1 || colIndices.avgPrice === -1 || 
      colIndices.quantity === -1) {
    throw new Error(`File non valido: colonne richieste non trovate. Headers: ${headers.join(', ')}`);
  }
  
  const orders: ParsedOrder[] = [];
  
  // Parse data rows (skip header)
  for (let i = 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row || row.length === 0) continue;
    
    const status = String(row[colIndices.status] || '').trim();
    const operation = normalizeOperation(String(row[colIndices.operation] || ''));
    const symbol = String(row[colIndices.symbol] || '').replace(/'/g, '').trim();
    const avgPrice = parseNumber(row[colIndices.avgPrice]);
    const quantity = parseNumber(row[colIndices.quantity]);
    const optionType = colIndices.callPut !== -1 
      ? normalizeOptionType(String(row[colIndices.callPut] || ''))
      : null;
    const validityDateRaw = colIndices.validityDate !== -1
      ? String(row[colIndices.validityDate] || '').trim()
      : undefined;
    const expiryDateRaw = colIndices.expiryDate !== -1
      ? String(row[colIndices.expiryDate] || '').trim().replace(/^'+/, '') || undefined
      : undefined;
    
    // Detect stock trades (Call/Put = "NN")
    let isStockTrade = false;
    if (colIndices.callPut !== -1 && optionType === null) {
      const callPutRaw = String(row[colIndices.callPut] || '').trim().toUpperCase();
      if (callPutRaw === 'NN') {
        isStockTrade = true;
      } else if (callPutRaw === '') {
        continue; // Skip empty rows
      }
    }
    
    // Skip rows with no symbol or quantity
    if (!symbol || quantity === 0) continue;
    
    // Calculate order value: stocks = quantity * avgPrice, options = quantity * avgPrice * 100
    const orderValue = isStockTrade ? quantity * avgPrice : quantity * avgPrice * 100;
    
    orders.push({
      operation,
      symbol,
      status,
      avgPrice,
      quantity,
      optionType,
      orderValue,
      validityDate: validityDateRaw,
      expiryDate: expiryDateRaw,
      isStockTrade,
    });
  }
  
  // SANITY CHECK: If prices look suspicious and we have HTML content, re-parse as HTML
  if (hasSuspiciousPrices(orders) && originalTextData && isHtmlContent(originalTextData)) {
    if (import.meta.env.DEV) {
      console.warn('[orderFileParser] Suspicious prices detected, re-parsing as HTML table');
    }
    const htmlData = parseHtmlTable(originalTextData);
    if (htmlData.length >= 2) {
      const reprocessed = parseOrdersFromRawData(htmlData);
      // Only use reprocessed if it has valid data and better prices
      if (reprocessed.length > 0 && !hasSuspiciousPrices(reprocessed)) {
        return reprocessed;
      }
    }
  }
  
  if (import.meta.env.DEV) {
    console.log(`[orderFileParser] Parsed ${orders.length} orders`);
  }
  
  return orders;
}

/**
 * Parse Excel file (XLS/XLSX) and extract order data
 */
export async function parseOrderFile(file: File): Promise<ParsedOrder[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const rawBytes = new Uint8Array(e.target?.result as ArrayBuffer);
        const data = stripSpreadsheetPreamble(rawBytes);
        const textData = new TextDecoder().decode(rawBytes);
        
        // Try text-based parsing first (handles HTML and string-based xlsx).
        // I file XLS/XLSX binari (anche con preambolo di whitespace) vanno
        // direttamente al parser binario: letti come testo producono spazzatura.
        if (!isBinarySpreadsheet(rawBytes)) try {
          const orders = parseOrdersFromTextData(textData);
          resolve(orders);
          return;
        } catch (textErr) {
          // If it needs binary parsing, continue below
          if (textErr instanceof Error && textErr.message !== 'PARSE_AS_BINARY') {
            reject(textErr);
            return;
          }
        }
        
        // Standard Excel binary format fallback
        let workbook;
        try {
          workbook = XLSX.read(data, { type: 'array' });
        } catch {
          try {
            workbook = XLSX.read(data, { type: 'binary' });
          } catch (err) {
            console.error('Failed to parse as binary Excel:', err);
            reject(new Error('Formato file non supportato. Usa .xlsx o esporta come "Cartella di lavoro Excel".'));
            return;
          }
        }
        
        // Get best sheet with most data
        let rawData: any[][] = [];
        for (const name of workbook.SheetNames) {
          const ws = workbook.Sheets[name];
          // Use raw: false to get formatted strings instead of coerced numbers
          const sheetData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }) as any[][];
          if (sheetData.length > rawData.length) {
            rawData = sheetData;
          }
        }
        
        const orders = parseOrdersFromRawData(rawData, textData);
        resolve(orders);
      } catch (error) {
        console.error('Error parsing Excel file:', error);
        reject(error instanceof Error ? error : new Error('Errore durante la lettura del file'));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Errore durante la lettura del file'));
    };
    
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Extract strike price from option symbol
 * BABAH6C165 → 165
 * TSLAG6P350 → 350
 * CEGH6P322.5 → 322.5
 * LULUH6P167.5 → 167.5
 */
export function extractStrikeFromSymbol(symbol: string): number | null {
  const match = symbol.match(/(\d+(?:\.\d+)?)$/);
  return match ? parseFloat(match[1]) : null;
}

/**
 * Extract expiry date from option symbol (e.g., "UBERG6P95" -> month code G=Jul, year 6=2026)
 * Month codes: A=Jan, B=Feb, C=Mar, D=Apr, E=May, F=Jun, G=Jul, H=Aug, I=Sep, J=Oct, K=Nov, L=Dec
 */
function extractExpiryFromSymbol(symbol: string): string | null {
  const monthCodes: Record<string, string> = {
    A: '01', B: '02', C: '03', D: '04', E: '05', F: '06',
    G: '07', H: '08', I: '09', J: '10', K: '11', L: '12',
  };
  const match = symbol.match(/[A-Z]{1,5}([A-L])(\d)[CP]\d/i);
  if (match) {
    const month = monthCodes[match[1].toUpperCase()];
    const year = 2020 + parseInt(match[2]);
    if (month) return `${year}-${month}-21`;
  }
  return null;
}

/**
 * Open PUT candidate for assignment selection
 */
export interface OpenPutCandidate {
  symbol: string;
  strike: number;
  netQty: number; // net sold quantity still open
  expiry: string | null; // extracted expiry for display
}

/**
 * Detect open (net sold, never fully bought back) PUT positions for a given ticker.
 * Groups PUT orders by symbol and checks net = Σ(sell qty) - Σ(buy qty) > 0.
 */
export function detectOpenPuts(orders: ParsedOrder[], ticker: string): OpenPutCandidate[] {
  // Filter executed PUT orders matching ticker
  const putOrders = orders.filter(o => {
    const isExecuted = o.status.toLowerCase() === 'eseguito';
    const isPut = o.optionType === 'PUT';
    const matchesTicker = symbolMatchesTicker(o.symbol, ticker);
    return isExecuted && isPut && matchesTicker && !o.isStockTrade && !o.isAssignment;
  });

  // Group by symbol and compute net quantity
  const symbolMap = new Map<string, { sellQty: number; buyQty: number }>();
  for (const o of putOrders) {
    const entry = symbolMap.get(o.symbol) || { sellQty: 0, buyQty: 0 };
    if (o.operation === 'sell') entry.sellQty += o.quantity;
    else entry.buyQty += o.quantity;
    symbolMap.set(o.symbol, entry);
  }

  const results: OpenPutCandidate[] = [];
  for (const [symbol, { sellQty, buyQty }] of symbolMap) {
    const netQty = sellQty - buyQty;
    if (netQty > 0) {
      const strike = extractStrikeFromSymbol(symbol);
      if (strike !== null) {
        const expiry = extractExpiryFromSymbol(symbol);
        results.push({ symbol, strike, netQty, expiry });
      }
    }
  }

  return results;
}

/**
 * Build a synthetic assignment order from a stock sell + assigned PUT strike.
 * orderValue = (avgPrice - putStrike) * quantity  (negative if strike > avgPrice)
 */
export function buildAssignmentOrder(stockSellOrder: ParsedOrder, putStrike: number, putSymbol?: string): ParsedOrder {
  const assignmentValue = (stockSellOrder.avgPrice - putStrike) * stockSellOrder.quantity;
  return {
    operation: 'sell',
    symbol: stockSellOrder.symbol,
    status: stockSellOrder.status,
    avgPrice: stockSellOrder.avgPrice,
    quantity: stockSellOrder.quantity,
    optionType: null,
    orderValue: assignmentValue,
    validityDate: stockSellOrder.validityDate,
    expiryDate: stockSellOrder.expiryDate,
    isStockTrade: false,
    isAssignment: true,
    assignmentStrike: putStrike,
    assignmentPutSymbol: putSymbol,
  };
}

/**
 * Filter orders for a specific ticker's CALL options and calculate premiums
 * Optionally filters out LEAP calls (buy-only with high strike)
 */
/**
 * Filter orders for Iron Condor: all executed orders matching ticker (CALL + PUT)
 * Sells = positive, Buys = negative → net = Gain Potenziale
 */
export function filterAndCalculateIronCondorPremiums(
  orders: ParsedOrder[],
  ticker: string
): OrderParseResult {
  const filteredOrders = orders.filter(order => {
    const isExecuted = order.status.toLowerCase() === 'eseguito';
    const matchesTicker = symbolMatchesTicker(order.symbol, ticker);
    return isExecuted && matchesTicker && !order.isStockTrade && !order.isAssignment;
  });

  let totalBuys = 0;
  let totalSells = 0;
  let netPremium = 0;

  filteredOrders.forEach(order => {
    if (order.operation === 'sell') {
      totalSells++;
      netPremium += order.orderValue;
    } else {
      totalBuys++;
      netPremium -= order.orderValue;
    }
  });

  const firstOperationDate = findFirstOperationDate(filteredOrders.map(o => o.validityDate));

  return {
    allOrders: orders,
    filteredOrders,
    totalBuys,
    totalSells,
    netPremium,
    grossPremium: netPremium,
    firstOperationDate,
  };
}

export function filterAndCalculateCallPremiums(
  orders: ParsedOrder[],
  ticker: string,
  underlyingPrice?: number
): OrderParseResult {
  // Step 1: Filter for executed CALL orders matching the ticker
  const baseFiltered = orders.filter(order => {
    const isExecuted = order.status.toLowerCase() === 'eseguito';
    const isCall = order.optionType === 'CALL';
    const matchesTicker = symbolMatchesTicker(order.symbol, ticker);
    return isExecuted && isCall && matchesTicker && !order.isStockTrade && !order.isAssignment;
  });
  
  // Step 2: Identify symbols that have at least one sell (Covered Call or rolling)
  const symbolsWithSells = new Set<string>();
  for (const order of baseFiltered) {
    if (order.operation === 'sell') {
      symbolsWithSells.add(order.symbol);
    }
  }
  
  // Step 3: Filter out buy-only CALLs (LEAP / Long Call)
  // Any CALL symbol without at least one sell operation is excluded
  const filteredOrders = baseFiltered.filter(order => {
    // If the symbol has at least one sell → keep everything (Covered Call or rolling)
    if (symbolsWithSells.has(order.symbol)) {
      return true;
    }
    // Only buys for this symbol → exclude (LEAP or Long Call)
    if (import.meta.env.DEV) {
      console.log(`[LEAP filter] Excluded buy-only CALL ${order.symbol}`);
    }
    return false;
  });
  
  let totalBuys = 0;
  let totalSells = 0;
  let netPremium = 0;
  
  filteredOrders.forEach(order => {
    if (order.operation === 'sell') {
      totalSells++;
      netPremium += order.orderValue; // Positive for sells
    } else {
      totalBuys++;
      netPremium -= order.orderValue; // Negative for buys
    }
  });
  
  // Find earliest operation date from filtered orders using the unified utility
  const firstOperationDate = findFirstOperationDate(filteredOrders.map(o => o.validityDate));
  
  return {
    allOrders: orders,
    filteredOrders,
    totalBuys,
    totalSells,
    netPremium,
    grossPremium: netPremium,
    firstOperationDate,
  };
}

/**
 * Filter orders for a specific ticker's PUT options and calculate premiums.
 * Excludes protection PUTs:
 * 1. Buy-only symbols (pure protection bought)
 * 2. Symbols with anomalous expiry (>6 months from median → likely LEAP protection closed)
 */
export function filterAndCalculatePutPremiums(
  orders: ParsedOrder[],
  ticker: string,
  referenceExpiry?: string,
  options?: { keepProtectiveBuys?: boolean }
): OrderParseResult {
  // Step 1: Filter for executed PUT orders matching the ticker
  const baseFiltered = orders.filter(order => {
    const isExecuted = order.status.toLowerCase() === 'eseguito';
    const isPut = order.optionType === 'PUT';
    const matchesTicker = symbolMatchesTicker(order.symbol, ticker);
    return isExecuted && isPut && matchesTicker && !order.isStockTrade && !order.isAssignment;
  });
  
  // Step 2: Identify symbols that have at least one sell (Naked Put or rolling)
  const symbolsWithSells = new Set<string>();
  for (const order of baseFiltered) {
    if (order.operation === 'sell') {
      symbolsWithSells.add(order.symbol);
    }
  }
  
  // Step 3: Filter out buy-only PUTs (pure protections)
  // ...UNLESS keepProtectiveBuys (de-risking covered call): we WANT the
  // protection-put cost to be subtracted from the net.
  let filteredOrders = options?.keepProtectiveBuys
    ? baseFiltered
    : baseFiltered.filter(order => {
        if (symbolsWithSells.has(order.symbol)) {
          return true;
        }
        if (import.meta.env.DEV) {
          console.log(`[PUT filter] Excluded buy-only PUT ${order.symbol}`);
        }
        return false;
      });
  
  // Step 4: If referenceExpiry provided, exclude symbols with anomalous expiry
  // (bought and sold but with expiry >> median → protection closed)
  // Skipped for de-risking (keepProtectiveBuys): the protection may legitimately
  // be far (LEAP) and must still be counted.
  if (referenceExpiry && !options?.keepProtectiveBuys) {
    const refDate = new Date(referenceExpiry);
    const sixMonthsMs = 6 * 30 * 24 * 60 * 60 * 1000;
    const anomalousSymbols = new Set<string>();
    
    // Collect unique symbols and their expiries
    const symbolExpiries = new Map<string, string>();
    for (const order of filteredOrders) {
      if (!symbolExpiries.has(order.symbol)) {
        const expiry = extractExpiryFromSymbol(order.symbol) || (order.expiryDate ? toIsoDateFromIT(order.expiryDate) : null);
        if (expiry) symbolExpiries.set(order.symbol, expiry);
      }
    }
    
    for (const [sym, expiry] of symbolExpiries) {
      const expiryDate = new Date(expiry);
      if (expiryDate.getTime() - refDate.getTime() > sixMonthsMs) {
        anomalousSymbols.add(sym);
        if (import.meta.env.DEV) {
          console.log(`[PUT filter] Excluded anomalous expiry PUT ${sym} (expiry ${expiry} vs ref ${referenceExpiry})`);
        }
      }
    }
    filteredOrders = filteredOrders.filter(o => !anomalousSymbols.has(o.symbol));
  }
  
  // Step 5: Calculate premiums
  let totalBuys = 0;
  let totalSells = 0;
  let netPremium = 0;
  
  filteredOrders.forEach(order => {
    if (order.operation === 'sell') {
      totalSells++;
      netPremium += order.orderValue;
    } else {
      totalBuys++;
      netPremium -= order.orderValue;
    }
  });
  
  const firstOperationDate = findFirstOperationDate(filteredOrders.map(o => o.validityDate));
  
  return {
    allOrders: orders,
    filteredOrders,
    totalBuys,
    totalSells,
    netPremium,
    grossPremium: netPremium,
    firstOperationDate,
  };
}

/**
 * Calculate premium metrics
 */
export interface PremiumMetrics {
  ordersFound: number;
  buys: number;
  sells: number;
  grossPremium: number;
  commissions: number;
  netPremium: number;
  grossPerShare: number; // grossPremium / (contracts * 100)
  netPerShare: number;   // netPremium / (contracts * 100)
  firstOperationDate: string | null;
  yieldPct: number;           // netPerShare / underlyingPrice * 100
  annualizedYieldPct: number; // yieldPct * (365 / days)
}

export function calculatePremiumMetrics(
  parseResult: OrderParseResult,
  transactionCost: number,
  contractsInPortfolio: number,
  underlyingPrice: number = 0
): PremiumMetrics {
  const ordersFound = parseResult.filteredOrders.length;
  const totalLots = parseResult.filteredOrders.reduce((sum, o) => sum + o.quantity, 0);
  const commissions = parseResult.filteredOrders.reduce((sum, o) => {
    const isFixedFee = o.isStockTrade || o.isAssignment;
    return sum + (isFixedFee ? transactionCost : o.quantity * transactionCost);
  }, 0);
  const netPremium = parseResult.netPremium - commissions;
  
  const totalShares = contractsInPortfolio * 100;
  const grossPerShare = totalShares > 0 ? parseResult.grossPremium / totalShares : 0;
  const netPerShare = totalShares > 0 ? netPremium / totalShares : 0;
  
  // Calculate yield %
  const yieldPct = underlyingPrice > 0 ? (netPerShare / underlyingPrice) * 100 : 0;
  
  // Calculate annualized yield (regardless of yieldPct sign)
  let annualizedYieldPct = 0;
  if (parseResult.firstOperationDate) {
    const firstDate = new Date(parseResult.firstOperationDate);
    const today = new Date();
    const diffTime = today.getTime() - firstDate.getTime();
    const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    annualizedYieldPct = yieldPct * (365 / diffDays);
  }
  
  return {
    ordersFound,
    buys: parseResult.totalBuys,
    sells: parseResult.totalSells,
    grossPremium: parseResult.grossPremium,
    commissions,
    netPremium,
    grossPerShare,
    netPerShare,
    firstOperationDate: parseResult.firstOperationDate,
    yieldPct,
    annualizedYieldPct,
  };
}
