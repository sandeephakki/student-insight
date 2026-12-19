// Reads a workbook a person chose. Always the patched SheetJS (XLSX_SAFE); there is deliberately no fallback to the older styled copy.
// Limits: the file is refused above MAX_BYTES before any parsing, and only the cell data is read (no styles, no macros).
export const MAX_BYTES = 25 * 1024 * 1024;

export function readXlsx(data) {
  const X = globalThis.XLSX_SAFE;
  if (!X || !/^0\.2\d\./.test(X.version || '')) throw new Error('xlsx_reader_missing');
  const size = data?.byteLength ?? data?.length ?? 0;
  if (size > MAX_BYTES) throw new Error('xlsx_too_large');
  return X.read(data instanceof Uint8Array || data instanceof ArrayBuffer ? data : new Uint8Array(data), { type: 'array', cellStyles: false, bookVBA: false });
}
