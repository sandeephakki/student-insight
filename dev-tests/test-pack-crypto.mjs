// Teacher Pack crypto: reads the file written by StudIn Pro (Rust) and round-trips its own.
import { readFileSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { openPack, openPackEx, sealPack, sealWithKit, isPack } from '../core/pack-crypto.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const gold = new Uint8Array(readFileSync(new URL('./fixtures/golden-v1.studinpack', import.meta.url)));
ok(isPack(gold), 'golden file recognised');
const o = await openPack('golden-Pass-123', gold);
ok(o.hello === 'नमस्ते ✓' && o.format === 1, 'Rust-made file opens in JS (unicode intact)');
const bad = async (f, m) => { try { await f(); ok(false, m); } catch (e) { ok(e.message === 'wrong_password_or_damaged', m); } };
await bad(() => openPack('golden-pass-123', gold), 'wrong password refused');
const t = gold.slice(); t[40] ^= 1;
await bad(() => openPack('golden-Pass-123', t), 'tampered byte refused');
const h = gold.slice(); h[10] ^= 1;
await bad(() => openPack('golden-Pass-123', h), 'tampered header refused');
const mine = await sealPack('pw-1', { a: 1 }, 1000);
ok((await openPack('pw-1', mine)).a === 1, 'JS round trip');
ok(!isPack(new Uint8Array([80, 75, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), 'xlsx (zip) is not a pack');
// Format 2: two password slots.
const g2 = new Uint8Array(readFileSync(new URL('./fixtures/golden-v2.studinpack', import.meta.url)));
ok(isPack(g2) && g2[4] === 2, 'golden v2 recognised');
for (const pw of ['golden-Pass-123', 'golden-Admin-456']) ok((await openPack(pw, g2)).hello === 'नमस्ते ✓', `Rust v2 opens with ${pw.includes('Admin') ? 'admin' : 'teacher'} password`);
await bad(() => openPack('nope-nope-1', g2), 'v2 wrong password refused');
for (const i of [5, 8, 12, 40, 100, 140, 165, 180]) { const x = g2.slice(); x[i] ^= 1; await bad(() => openPackEx('golden-Pass-123', x), `v2 tampered byte ${i} refused`); }
const { obj, kit } = await openPackEx('golden-Pass-123', g2);
const saved = await sealWithKit(kit, { ...obj, from: 'pwa-v2' });
ok((await openPack('golden-Pass-123', saved)).from === 'pwa-v2' && (await openPack('golden-Admin-456', saved)).from === 'pwa-v2', 'saved v2 file opens with BOTH passwords');
ok(saved.slice(0, 162).every((b, i) => b === g2[i]), 'slots kept byte for byte');
ok(saved.slice(162, 174).some((b, i) => b !== g2[162 + i]), 'fresh nonce on every save');
if (process.env.WRITE_FIXTURE) writeFileSync(new URL('../../../mvp/StudIn-Desktop-MVP/docs/teacher-pack/js-made-v2.studinpack', import.meta.url), saved);
process.exit(fail ? 1 : 0);
