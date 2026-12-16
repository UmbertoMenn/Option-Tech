import { describe, it, expect } from 'vitest';
import * as XLSX from '@e965/xlsx';
import {
  stripSpreadsheetPreamble,
  isBinarySpreadsheet,
  rowsContainBinaryGarbage,
} from '@/lib/spreadsheetBytes';
import { parsePortfolioData, extractSnapshotDate } from '@/lib/excelParser';

// Struttura minima dell'export "PortafoglioT0" della banca (dati fittizi).
const HEADER = ['CODICE_VALORE', 'ISIN', 'DESCRIZIONE ESTESA', 'DIVISA CODICE', 'PREZZO VALORE', 'PREZZO DATA',
  'PREZZO MEDIO CARICO', 'PREZZO MEDIO FISCALE', 'PREZZO VARIAZ PERC', 'QUANTITA', 'QUANTITA_DISP', '% PATR',
  'CONTROVALORE_SCOST_SU_PREZZO', 'CONTROVALORE_SCOST_SU_CAMBIO', 'GUADAGNO_PERDITA_EUR', 'CONTROVALORE EUR',
  'CONTROVALORE DIVISA', 'CAMBIO ULTIMO'];
const AOA: string[][] = [
  ['Banca:', 'BANCA TEST'],
  ['CLIENTE', 'CLIENTE TEST'],
  ['Profilo:', '5 Alto'],
  ['', '', 'VALORIZZAZIONE PORTAFOGLIO AMMINISTRATO IN TEMPO REALE AL 15/12/2026'],
  [],
  ['Liquidità'],
  ['Conto', 'Divisa', 'Data saldi', 'Valorizzazione in Divisa', 'Cambio', 'Valorizzazione EUR'],
  ['0600000000000', 'EUR', '15/12/2026', '27.327,07', '1,000', '27.327,07'],
  ["TotaleLIQUIDITA'", '', '', '', '', '27.327,07'],
  [],
  ['AZIONI ED ETF'],
  HEADER,
  ['1', 'US02156V1098', 'OKLO INC', 'USD', '18,410', '15/12/2026', '35,000', '35,000', '-47,40', '200,000', '200,000',
    '1,11', '-3.318,00', '107,73', '', '3.430,54', '3.682,00', '1,073'],
  ['Totale Azioni ed ETF'],
  [],
  ['DERIVATI ESTERO'],
  HEADER,
  ['', '', 'NVIDIA CORP OPTION PUT 120 DEC/26', 'USD', '2,380', '15/12/2026', '3,600', '-', '-33,89', '-1,000', '-1,000',
    '-0,07', '1,22', '0,00', '113,66', '-221,75', '-238,00', '1,073'],
  ['Totale derivati estero'],
];

function buildBiff8(): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(AOA), 'Sheet0');
  return new Uint8Array(XLSX.write(wb, { bookType: 'biff8', type: 'array' }) as ArrayBuffer);
}

function withBankPadding(bytes: Uint8Array): Uint8Array {
  // Preambolo e coda osservati nel file reale del 15/12/2026
  const pre = new TextEncoder().encode('\r\n\r\n\r\n\r\n\r\n\t \r\n\r\n\r\n');
  const post = new TextEncoder().encode('\t\t\t \t\t\t\r\n');
  const out = new Uint8Array(pre.length + bytes.length + post.length);
  out.set(pre, 0);
  out.set(bytes, pre.length);
  out.set(post, pre.length + bytes.length);
  return out;
}

function readRows(bytes: Uint8Array): any[][] {
  const wb = XLSX.read(bytes, { type: 'array' });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }) as any[][];
}

describe('stripSpreadsheetPreamble', () => {
  it('lascia invariato un XLS senza preambolo', () => {
    const xls = buildBiff8();
    expect(stripSpreadsheetPreamble(xls)).toBe(xls);
  });

  it('rimuove preambolo e coda di whitespace da un XLS OLE2', () => {
    const xls = buildBiff8();
    const padded = withBankPadding(xls);
    const stripped = stripSpreadsheetPreamble(padded);
    expect(Array.from(stripped.subarray(0, 4))).toEqual([0xd0, 0xcf, 0x11, 0xe0]);
    expect(stripped.length).toBe(xls.length);
  });

  it('rimuove il preambolo da un XLSX (ZIP)', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a']]), 'S');
    const xlsx = new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer);
    const padded = new Uint8Array(xlsx.length + 3);
    padded.set([0x0d, 0x0a, 0x20], 0);
    padded.set(xlsx, 3);
    expect(Array.from(stripSpreadsheetPreamble(padded).subarray(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });

  it('non tocca file testuali (HTML/CSV)', () => {
    const html = new TextEncoder().encode('\r\n<table><tr><td>x</td></tr></table>');
    expect(stripSpreadsheetPreamble(html)).toBe(html);
    expect(isBinarySpreadsheet(html)).toBe(false);
  });

  it('isBinarySpreadsheet riconosce XLS con preambolo', () => {
    expect(isBinarySpreadsheet(withBankPadding(buildBiff8()))).toBe(true);
  });
});

describe('import PortafoglioT0 con preambolo (regressione 15/12/2026, manuelm)', () => {
  it('prova del bug: senza normalizzazione SheetJS legge spazzatura binaria', () => {
    const rows = readRows(withBankPadding(buildBiff8()));
    expect(rowsContainBinaryGarbage(rows)).toBe(true);
  });

  it('con normalizzazione il portafoglio si legge correttamente', () => {
    const rows = readRows(stripSpreadsheetPreamble(withBankPadding(buildBiff8())));
    expect(rowsContainBinaryGarbage(rows)).toBe(false);
    expect(extractSnapshotDate(rows)).toBe('2026-12-15');
    const r = parsePortfolioData(rows, {});
    expect(r.cashValue).toBeCloseTo(27327.07, 2);
    expect(r.positions).toHaveLength(2);
    const stock = r.positions.find(p => p.asset_type === 'stock')!;
    expect(stock.isin).toBe('US02156V1098');
    expect(stock.quantity).toBe(200);
    const opt = r.positions.find(p => p.asset_type === 'derivative')!;
    expect(opt.option_type).toBe('put');
    expect(opt.strike_price).toBe(120);
    expect(opt.quantity).toBe(-1);
  });
});

describe('rowsContainBinaryGarbage', () => {
  it('false su righe normali, true con byte nulli', () => {
    expect(rowsContainBinaryGarbage([['OKLO INC', 18.41, 'à è ì']])).toBe(false);
    expect(rowsContainBinaryGarbage([['\u0000\u0000395.974,04']])).toBe(true);
  });
});
