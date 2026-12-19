// The reader of workbooks people choose must be the patched SheetJS, refuse oversized files, and not be fooled by hostile sheet names.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Safe = require('@e965/xlsx');
const Style = require('xlsx-js-style');
const { readXlsx, MAX_BYTES } = await import('../core/xlsx-reader.js');

assert.throws(() => readXlsx(new Uint8Array(4)), /xlsx_reader_missing/, 'no reader loaded: refuse, do not fall back');
globalThis.XLSX = Style; assert.throws(() => readXlsx(new Uint8Array(4)), /xlsx_reader_missing/, 'the old styled copy alone is never used for reading');
globalThis.XLSX_SAFE = Style; assert.throws(() => readXlsx(new Uint8Array(4)), /xlsx_reader_missing/, 'a 0.18 reader is refused');
globalThis.XLSX_SAFE = Safe;
assert.match(Safe.version, /^0\.20\./);

const wb = Style.utils.book_new();
Style.utils.book_append_sheet(wb, Style.utils.aoa_to_sheet([['ID', 'Marks'], ['S1', 40.5], ['S2', 'AB']]), 'T1');
Style.utils.book_append_sheet(wb, Style.utils.aoa_to_sheet([['x']]), '__proto__');
const bytes = new Uint8Array(Style.write(wb, { type: 'array', bookType: 'xlsx' }));
const read = readXlsx(bytes);
assert.deepEqual(Safe.utils.sheet_to_json(read.Sheets.T1, { header: 1, defval: null }), [['ID', 'Marks'], ['S1', 40.5], ['S2', 'AB']]);
assert.equal(({}).x, undefined); assert.equal(Object.prototype.x, undefined, 'Object.prototype is untouched');
assert.deepEqual(Object.keys(Object.prototype), []);
// A file written by the new reader goes through the old writer and comes back the same (templates are re-saved this way).
const back = Style.read(new Uint8Array(Style.write(read, { type: 'array', bookType: 'xlsx' })), { type: 'array' });
assert.deepEqual(Style.utils.sheet_to_json(back.Sheets.T1, { header: 1, defval: null }), [['ID', 'Marks'], ['S1', 40.5], ['S2', 'AB']]);
assert.throws(() => readXlsx({ byteLength: MAX_BYTES + 1 }), /xlsx_too_large/);
console.log('xlsx-reader: ok');
