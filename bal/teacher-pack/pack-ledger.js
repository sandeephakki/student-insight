// Pack ledger: a numbered, hash-chained list of every change made inside a pack. StudIn Pro reads it to ingest only what is new.
// Fingerprint of an entry = SHA-256 of [prev_hash, seq, kind, rec, field, val, at, by] joined with U+001F. Pro writes the same string (teacher_pack.rs).
// A pack Pro sends back starts at a base `{seq, hash}`: the last entry Pro already took in. New entries continue from it.
// Entries are created without a hash while the teacher edits (editing is synchronous) and sealed when the file is saved.
const SEP = '\u001f';
export const canon = (e, prev) => [prev, e.seq, e.kind, e.rec, e.field, e.val, e.at, e.by].join(SEP);

export function ensureLedger(payload) {
  const l = payload.ledger && typeof payload.ledger === 'object' ? payload.ledger : (payload.ledger = {});
  if (!Array.isArray(l.entries)) l.entries = [];
  l.v = l.v || 1; l.ingested_upto = l.ingested_upto || 0;
  return l;
}

/** Adds one change. `rec` = `section|test|student|subject-id` for marks, `section|test|student|att` for absent days and remarks. */
export function addEntry(payload, { kind, rec, field, val }) {
  const l = ensureLedger(payload), last = l.entries[l.entries.length - 1];
  l.entries.push({ seq: last ? last.seq + 1 : (l.base?.seq || 0) + 1, kind, rec, field, val: val === null || val === undefined ? '' : String(val), at: Date.now(), by: payload.teacher?.id ?? '' });
}

export async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
}

/** Gives every new entry its link to the one before and its fingerprint. Safe to call again. */
export async function sealLedger(payload) {
  const l = ensureLedger(payload); let prev = l.base?.hash || '0';
  for (const e of l.entries) {
    if (!e.hash) { e.prev = prev; e.hash = await sha256hex(canon(e, prev)); }
    prev = e.hash;
  }
  return l;
}

/** Re-checks the whole chain. Returns {ok:true} or {ok:false, seq}. */
export async function verifyLedger(payload) {
  const l = ensureLedger(payload); let prev = l.base?.hash || '0', n = (l.base?.seq || 0) + 1;
  for (const e of l.entries) {
    if (e.seq !== n || e.prev !== prev || e.hash !== await sha256hex(canon(e, prev))) return { ok: false, seq: e.seq };
    prev = e.hash; n++;
  }
  return { ok: true };
}
