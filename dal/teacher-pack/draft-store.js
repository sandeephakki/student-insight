// Teacher Pack safety copy. IndexedDB is used ONLY for a pack that is open (this module is loaded with the pack screens, never for Excel files).
// What is stored: the pack contents encrypted with the teacher's own pack password (same AES-GCM container as the file), nothing else readable.
// It is a safety net, not storage: a browser may clear site data, and the file the teacher saves is the real copy.
const DB = 'studin-pack-drafts', STORE = 'drafts';

const open = () => new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('no_idb'));
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'packId' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
});
const tx = async (mode, fn) => { const db = await open(); try { return await new Promise((res, rej) => { const t = db.transaction(STORE, mode), q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); } finally { db.close(); } };

/** @returns {Promise<boolean>} false when this browser cannot keep a copy (private mode, storage blocked, full). */
export async function putDraft(packId, bytes, editedAt) { try { await tx('readwrite', s => s.put({ packId, bytes, editedAt })); return true; } catch { return false; } }
export async function getDraft(packId) { try { return (await tx('readonly', s => s.get(packId))) || null; } catch { return null; } }
export async function listDrafts() { try { return (await tx('readonly', s => s.getAll())) || []; } catch { return []; } }
export async function clearDraft(packId) { try { await tx('readwrite', s => s.delete(packId)); return true; } catch { return false; } }

/** One tab per pack: a second tab editing the same pack would overwrite the first one's safety copy. Held until the page closes. */
export function claimPack(packId) {
  if (typeof navigator === 'undefined' || !navigator.locks) return Promise.resolve(true);
  return new Promise(res => navigator.locks.request('studin-pack-' + packId, { ifAvailable: true }, lock => { res(!!lock); return lock ? new Promise(() => {}) : undefined; }));
}
