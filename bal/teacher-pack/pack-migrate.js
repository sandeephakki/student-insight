// Teacher Pack: container version and per-section migrations. Pure functions.
//   manifest = { pack_format, sections_v: { marks, attendance, portion, ledger, calendar, timetable, ...future sections } }
// A pack from the future (newer container or newer section) is refused. An older section is walked up one version at a time.
// Unknown sections and unknown keys are kept as they are, so a newer feature never gets lost by passing through an older app.
export const PACK_FORMAT = 1;
export const SECTION_VERSIONS = { marks: 1, attendance: 1, portion: 1, ledger: 1, calendar: 1, timetable: 1, taught: 1, ptm: 1 };
// STEPS[section][fromVersion] = fn(payload) that rewrites that section from `fromVersion` to `fromVersion + 1`. None yet: every section is still version 1.
export const STEPS = {};

export function migratePayload(p, steps = STEPS, current = SECTION_VERSIONS, format = PACK_FORMAT) {
  const fmt = Number(p.format || 1);
  if (fmt > format) throw new Error('pack_newer_version');
  const man = p.manifest && typeof p.manifest === 'object' ? p.manifest : {};
  const have = { ...(man.sections_v || {}) };
  const migrated = [];
  for (const [sec, now] of Object.entries(current)) {
    let v = Number(have[sec] || 1);
    if (v > now) throw new Error('pack_newer_version');
    while (v < now) {
      const fn = steps[sec]?.[v];
      if (!fn) throw new Error('pack_newer_version');
      fn(p); v++; migrated.push(`${sec}:${v - 1}>${v}`);
    }
    have[sec] = now;
  }
  p.manifest = { ...man, pack_format: format, sections_v: have };
  return migrated;
}
