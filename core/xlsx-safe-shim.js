// SheetJS 0.20.3 (patched for the 2023-2024 advisories) is loaded just before the styled SheetJS 0.18.5 and takes the global name `XLSX`; the styled one then replaces it.
// This keeps the patched copy under its own name. It is the only one used to READ a workbook a person chose (core/xlsx-reader.js);
// the styled copy only WRITES the files the app builds itself, so nothing untrusted ever goes through the old parser.
globalThis.XLSX_SAFE = globalThis.XLSX;
