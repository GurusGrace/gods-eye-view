#!/usr/bin/env node
/**
 * npm run caregap:fires  (one-shot; for the 15-minute cycle)
 * Reuses the existing local-firms source: the FIRMS proxy disk cache
 * (.gev-cache/firms.json, written by server/providers/firms.js) or, if absent,
 * the running app's GET /api/firms (CAREGAP_FIRMS_URL, default
 * http://localhost:5173/api/firms). Never calls NASA directly.
 * Keeps the trailing 24 h, flags facilities within 5 km, aggregates by country
 * (counts only) plus nearby desert/gap population, and writes
 * src/data/local_data/caregap-alerts/caregap-fire-alerts.json.
 * Skips the run when the FIRMS hotspot hash is unchanged (--force overrides).
 * Options: --fixture <firms.json>, --out <file>, --force.
 */
import fs from 'node:fs';
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { filterTrailing24h } from '../../src/data/firmsCsv.js';
import { buildGridIndex, computeFireAlerts, ALERT_STATUS, FIRE_BUFFER_KM } from './lib.mjs';
import { loadCells, loadFacilities, writeJsonAtomic, sha256, OUT_DIR, CACHE_DIR } from './data.mjs';

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }
const log = (m) => console.log(`[caregap:fires] ${m}`);

async function readFirms(fixture) {
  if (fixture) return { raw: await fsp.readFile(fixture, 'utf8'), source: `fixture:${path.basename(fixture)}` };
  const disk = path.join(CACHE_DIR, 'firms.json');
  if (fs.existsSync(disk)) return { raw: await fsp.readFile(disk, 'utf8'), source: '.gev-cache/firms.json' };
  const url = process.env.CAREGAP_FIRMS_URL || 'http://localhost:5173/api/firms';
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (r.ok) return { raw: await r.text(), source: url };
    return { error: `FIRMS source HTTP ${r.status} at ${url}${r.status === 503 ? ' (no FIRMS_MAP_KEY configured)' : ''}` };
  } catch (e) {
    return { error: `no FIRMS disk cache and ${url} unreachable (${e?.message || e}); run the app (npm run dev) with FIRMS_MAP_KEY set` };
  }
}

async function main() {
  const out = arg('--out') || path.join(OUT_DIR, 'caregap-fire-alerts.json');
  const stateFile = path.join(CACHE_DIR, 'caregap-fires.state.json');
  const got = await readFirms(arg('--fixture'));
  if (got.error) { log(`SKIP: ${got.error}`); return; }
  const payload = JSON.parse(got.raw);
  const fires24 = filterTrailing24h(Array.isArray(payload?.fires) ? payload.fires : [], Date.now()) || [];
  const hash = sha256(JSON.stringify(fires24.map((f) => [f.lat, f.lon, f.acq_date ?? f.acqDate ?? null, f.acq_time ?? f.acqTime ?? null])));
  let prev = null;
  try { prev = JSON.parse(await fsp.readFile(stateFile, 'utf8')); } catch { /* first run */ }
  if (!process.argv.includes('--force') && prev?.hash === hash && fs.existsSync(out)) {
    log(`SKIP: FIRMS data unchanged (sha256 ${hash.slice(0, 12)})`);
    return;
  }
  log(`hotspots (trailing 24 h): ${fires24.length} from ${got.source}`);
  const [cells, facilities] = await Promise.all([loadCells({ log }), loadFacilities()]);
  const result = computeFireAlerts(fires24, buildGridIndex(facilities), buildGridIndex(cells), { bufferKm: FIRE_BUFFER_KM });
  await writeJsonAtomic(out, { source: got.source, firms_sha256: hash, aggregate_only: true, ...result, status: ALERT_STATUS });
  await writeJsonAtomic(stateFile, { hash, at: new Date().toISOString() });
  log(`facilities within ${FIRE_BUFFER_KM} km: ${result.facilities_within_buffer}; country alerts: ${result.countries.length}; wrote ${out}`);
}

main().catch((e) => { console.error('[caregap:fires] FAILED', e?.message || e); process.exit(1); });