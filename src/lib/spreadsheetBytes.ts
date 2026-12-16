/**
 * Normalizzazione dei byte di un file Excel prima di XLSX.read.
 *
 * Alcuni export della banca (es. "PortafoglioT0 - <timestamp>.xls" da
 * Banca Patrimoni Sella, dic 2026) arrivano con un preambolo di spazi/a-capo
 * (`\r\n\r\n…\t \r\n`) PRIMA della firma OLE2 `D0 CF 11 E0 A1 B1 1A E1` e
 * qualche byte di whitespace in coda. Excel li apre lo stesso, ma SheetJS
 * riconosce il formato solo dai primi byte: con il preambolo non vede l'XLS,
 * ricade sul parser testuale e restituisce centinaia di "righe" piene di byte
 * binari (\u0000…), che poi falliscono al salvataggio in DB.
 *
 * Fix: se entro i primi KB si trova la firma OLE2 o ZIP (xlsx) e tutto ciò che
 * la precede è whitespace/BOM, si scarta il preambolo. Per OLE2 si tronca
 * anche l'eventuale coda non allineata ai settori da 512 byte.
 */

const OLE2_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
const MAX_PREAMBLE_BYTES = 4096;
const OLE2_SECTOR = 512;

function matchesAt(bytes: Uint8Array, offset: number, sig: number[]): boolean {
  if (offset + sig.length > bytes.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

function isPreambleByte(b: number): boolean {
  // spazio, \t, \n, \r, \f, \v, NUL e byte del BOM UTF-8 (EF BB BF)
  return b === 0x20 || b === 0x09 || b === 0x0a || b === 0x0d || b === 0x0c ||
    b === 0x0b || b === 0x00 || b === 0xef || b === 0xbb || b === 0xbf;
}

export function stripSpreadsheetPreamble(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 8) return bytes;
  if (matchesAt(bytes, 0, OLE2_SIGNATURE) || matchesAt(bytes, 0, ZIP_SIGNATURE)) return bytes;

  const limit = Math.min(MAX_PREAMBLE_BYTES, bytes.length - 4);
  for (let i = 0; i < limit; i++) {
    const b = bytes[i];
    if (matchesAt(bytes, i, OLE2_SIGNATURE)) {
      const body = bytes.length - i;
      const aligned = body - (body % OLE2_SECTOR);
      const end = aligned >= OLE2_SECTOR ? i + aligned : bytes.length;
      return bytes.subarray(i, end);
    }
    if (matchesAt(bytes, i, ZIP_SIGNATURE)) {
      return bytes.subarray(i);
    }
    if (!isPreambleByte(b)) return bytes; // contenuto reale (HTML/CSV/…): non toccare
  }
  return bytes;
}

/** True se i byte (dopo l'eventuale preambolo) sono un XLS OLE2 o un XLSX/ZIP. */
export function isBinarySpreadsheet(bytes: Uint8Array): boolean {
  const b = stripSpreadsheetPreamble(bytes);
  return matchesAt(b, 0, OLE2_SIGNATURE) || matchesAt(b, 0, ZIP_SIGNATURE);
}

/**
 * True se le righe lette contengono caratteri di controllo binari: segno che
 * SheetJS ha interpretato come testo un file binario. Va trattato come errore
 * di lettura, mai salvato.
 */
export function rowsContainBinaryGarbage(rows: unknown[][], maxRows = 200): boolean {
  // eslint-disable-next-line no-control-regex
  const binary = /[\u0000-\u0008\u000e-\u001f]/;
  const n = Math.min(rows.length, maxRows);
  for (let i = 0; i < n; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    for (const cell of row) {
      if (typeof cell === 'string' && binary.test(cell)) return true;
    }
  }
  return false;
}

export const UNREADABLE_SPREADSHEET_MESSAGE =
  'File Excel non leggibile (contenuto binario non riconosciuto). Riesporta il file dalla banca e riprova.';
