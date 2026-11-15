#!/usr/bin/env node
/**
 * npm run caregap:quake  (one-shot: runs once and exits; for the 15-minute cycle)
 * Reads the USGS summary feeds used by src/layers/earthquakes/source.js
 * (all_day, plus significant_week), keeps M5.5+, sums population in gap/desert
 * cells and counts facilities within a magnitude-scaled radius, and writes
 * src/data/local_data/caregap-alerts/caregap-quake-alerts.json.
 * Aggregate only. Every alert: status 'pending_human_review'. Nothing is published.
 * Options: --fixture <file.geojson> (offline), --out <file>.
 */
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import { extractQuakes, buildGridIndex, computeQuakeAlert, buildCaregapQuakeRecipe, ALERT_STATUS, MIN_QUAKE_MAG } from './lib.mjs';
import { loadCells, loadFacilities, writeJsonAtomic, OUT_DIR } from './data.mjs';

export const USGS_FEEDS = [
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson',
];

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }
const log = (m) => console.log(`[caregap:quake] ${m}`);

async function main() {
  const out = arg('--out') || path.join(OUT_DIR, 'caregap-quake-alerts.json');
  const fixture = arg('--fixture');
  const feeds = [];
  if (fixture) feeds.push(JSON.parse(await fsp.readFile(fixture, 'utf8')));
  else for (const url of USGS_FEEDS) {
    const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error(`USGS HTTP ${r.status} for ${url}`);
    feeds.push(await r.json());
  }
  const quakes = extractQuakes(feeds);
  log(`M${MIN_QUAKE_MAG}+ quakes found: ${quakes.length}`);
  let alerts = [];
  if (quakes.length) {
    const [cells, facilities] = await Promise.all([loadCells({ log }), loadFacilities()]);
    log(`cells=${cells.length} facilities=${facilities.length}`);
    const ci = buildGridIndex(cells), fi = buildGridIndex(facilities);
    const now = new Date().toISOString();
    alerts = quakes.map((q) => computeQuakeAlert(q, ci, fi, now));
  }
  const exposed = alerts.filter((a) => a.in_caregap_coverage);
  const latest = exposed[0] || null;
  await writeJsonAtomic(out, {
    generated_at: new Date().toISOString(),
    source: fixture ? `fixture:${path.basename(fixture)}` : USGS_FEEDS,
    min_mag: MIN_QUAKE_MAG,
    aggregate_only: true,
    status: ALERT_STATUS,
    quakes_found: quakes.length,
    alerts_in_coverage: exposed.length,
    alerts,
    latest_recipe: latest ? buildCaregapQuakeRecipe(latest, 'caregap-quake-latest') : null,
  });
  log(`alerts in CareGap coverage: ${exposed.length}; wrote ${out}`);
}

main().catch((e) => { console.error('[caregap:quake] FAILED', e?.message || e); process.exit(1); });