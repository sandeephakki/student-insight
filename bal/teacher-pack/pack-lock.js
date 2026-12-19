// Teacher Pack app mode: the PIN and fingerprint lock on this phone. Pure functions (WebCrypto only: no DOM, no storage).
// The pack file itself stays encrypted with the pack password. The lock only stores that password, wrapped, so she does not
// retype it: a 4-digit PIN wraps it (PBKDF2 + AES-GCM, a wrong PIN simply fails to decrypt), and a device key that never
// leaves this browser wraps it for fingerprint or face. Honest limit: a 4-digit PIN stops casual snooping, not someone who
// copies this browser's stored data; the pack's own encryption and its long password are the real protection.
export const PIN_RE = /^\d{4}$/, FREE_TRIES = 5, IDLE_MS = 3 * 60 * 1000, ITER = 150000;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const subtle = () => globalThis.crypto.subtle, rnd = n => globalThis.crypto.getRandomValues(new Uint8Array(n));

export const validPin = s => typeof s === 'string' && PIN_RE.test(s);
/** Wait after this many wrong PINs in a row: none for the first 5, then 30 s doubling up to 30 min. */
export const waitAfter = fails => (fails < FREE_TRIES ? 0 : Math.min(30 * 60 * 1000, 30000 * 2 ** (fails - FREE_TRIES)));
/** @param rec {fails?:number, until?:number} @returns ms still to wait (0 = may try). */
export const waitLeft = (rec, now = Date.now()) => Math.max(0, (rec?.until || 0) - now);
/** New counters after a try. */
export const afterTry = (rec, ok, now = Date.now()) => ok ? { fails: 0, until: 0 } : { fails: (rec?.fails || 0) + 1, until: now + waitAfter((rec?.fails || 0) + 1) };
/** Lock again when the page was hidden or idle for longer than idleMs. */
export const shouldLock = (since, now = Date.now(), idleMs = IDLE_MS) => !!since && now - since >= idleMs;

async function pinKey(pin, salt, iter) {
  const base = await subtle().importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const seal = async (key, text) => { const iv = rnd(12); return { iv: b64(iv), ct: b64(new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)))) }; };
const unseal = async (key, w) => { try { return dec.decode(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(w.iv) }, key, unb64(w.ct))); } catch { return null; } };

/** Wrap the pack password with a PIN. @returns {salt,iter,iv,ct} */
export async function wrapWithPin(pin, password, iter = ITER) {
  if (!validPin(pin)) throw new Error('bad_pin');
  const salt = rnd(16), w = await seal(await pinKey(pin, salt, iter), password);
  return { salt: b64(salt), iter, ...w };
}
/** @returns the pack password, or null for a wrong PIN. */
export async function unwrapWithPin(pin, w) { return validPin(pin) && w ? unseal(await pinKey(pin, unb64(w.salt), w.iter), w) : null; }
/** A key that never leaves this browser (stored by the page as a CryptoKey). */
export const newDeviceKey = () => subtle().generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
export const wrapWithKey = (key, password) => seal(key, password);
export const unwrapWithKey = (key, w) => (key && w ? unseal(key, w) : Promise.resolve(null));
