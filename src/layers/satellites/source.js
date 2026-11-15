const GROUPS = new Set([
  'stations',
  'visual',
  'gps-ops',
  'glo-ops',
  'galileo',
  'geo',
  'starlink',
]);

/** Parse current OMM JSON; retain TLE parsing for already-cached old local data. */
export function parseSatelliteCatalog(text, parseTle) {
  const body = String(text || '').trim();
  if (!body) return [];
  if (body.startsWith('[')) {
    const rows = JSON.parse(body);
    if (!Array.isArray(rows) || !rows.every((row) =>
      Number.isFinite(Number(row?.NORAD_CAT_ID)) && typeof row?.EPOCH === 'string' &&
      Number.isFinite(Number(row?.MEAN_MOTION)))) {
      throw new Error('Malformed CelesTrak OMM JSON');
    }
    return rows.map((row) => ({
      name: String(row.OBJECT_NAME || row.NORAD_CAT_ID),
      omm: row,
    }));
  }
  if (body.startsWith('{')) throw new Error('Malformed CelesTrak OMM JSON');
  const entries = parseTle?.(body) || [];
  return entries.map((entry) => ({ ...entry, legacyTle: true }));
}

/** Read CelesTrak OMM JSON from the existing group endpoint using a supplied transport. */
export function createSatelliteSource({
  fetchImpl = (...args) => globalThis.fetch(...args),
} = {}) {
  return {
    async readGroup(group, { signal } = {}) {
      if (!GROUPS.has(group)) throw new TypeError('Unknown satellite group');
      signal?.throwIfAborted();
      const response = await fetchImpl(`/api/celestrak/${group}`, { signal });
      const text = response.ok ? await response.text() : '';
      // An empty 200 stays an empty catalog so callers report "no satellites".
      if (response.ok && String(text).trim()) parseSatelliteCatalog(text, (value) => {
        const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const entries = [];
        for (let i = 0; i + 2 < lines.length; i += 3) {
          if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 '))
            entries.push({ name: lines[i], line1: lines[i + 1], line2: lines[i + 2] });
        }
        return entries;
      });
      signal?.throwIfAborted();
      // The proxy serves its last copy, marked STALE-ERROR, when CelesTrak
      // is down.
      const stale = response.headers?.get?.('x-gp-cache') === 'STALE-ERROR' ||
        response.headers?.get?.('x-tle-cache') === 'STALE-ERROR';
      return { ok: response.ok, status: response.status, text, stale };
    },
  };
}
