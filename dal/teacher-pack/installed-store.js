// Teacher Pack app mode: the one pack this browser holds as "her app". IndexedDB, loaded only when a pack was installed here.
// The record keeps the encrypted pack (same container as the file) and the lock data (the password wrapped by the PIN and by a
// device key). A small localStorage flag lets the page know at first paint, without touching IndexedDB, that this is a pack browser.
// The pack file she saves is still the real copy: browsers may clear site data.
export const FLAG = 'studin_pack_app';
const DB = 'studin-pack-installed', STORE = 'meta', KEY = 'active';

const open = () => new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('no_idb'));
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
});
const tx = async (mode, fn) => { const db = await open(); try { return await new Promise((res, rej) => { const t = db.transaction(STORE, mode), q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); } finally { db.close(); } };
const flag = on => { try { on ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG); } catch { /* private mode: the record still works for this session */ } };

/** Cheap check for first paint: true when this browser was set up as a pack phone. */
export const isPackBrowser = () => { try { return localStorage.getItem(FLAG) === '1'; } catch { return false; } };
/** @returns {Promise<object|null>} */
export async function getInstalled() { try { return (await tx('readonly', s => s.get(KEY))) || null; } catch { return null; } }
/** @returns {Promise<boolean>} false when this browser cannot keep it. */
export async function putInstalled(rec) { try { await tx('readwrite', s => s.put(rec, KEY)); flag(true); return true; } catch { return false; } }
/** Merges fields into the record (no-op when none is installed). */
export async function patchInstalled(patch) { const r = await getInstalled(); if (!r) return false; return putInstalled({ ...r, ...patch }); }
export async function clearInstalled() { try { await tx('readwrite', s => s.delete(KEY)); } catch { /* nothing stored */ } flag(false); return true; }
