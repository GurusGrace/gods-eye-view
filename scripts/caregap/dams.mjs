#!/usr/bin/env node
/**
 * npm run caregap:dams  (one-shot)
 * Flags GDW dams with CareGap downstream exposure (caregap-dam-downstream.geojsonl,
 * built by caregap-research/dams/caregap_dams.py) that lie within 100 km of a
 * recent M5.5+ quake. Quakes come from caregap-alerts/caregap-quake-alerts.json
 * (npm run caregap:quake) when present, otherwise from a fixture.
 * Aggregate only. Every alert: status 'pending_human_review'. Nothing is published.
 * Options: --fixture <usgs.geojson>, --radius-km <n> (100), --days <n> (7), --out <file>.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { haversineKm, extractQuakes, ALERT_STATUS, MIN_QUAKE_MAG } from './lib.mjs';
import { HOSPITALS_DIR, OUT_DIR, writeJsonAtomic } from './data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const log = (m) => console.log(`[caregap:dams] ${m}`);
const RADIUS_KM = Number(arg('--radius-km') || 100);
const DAYS = Number(arg('--days') || 7);
const DAMS_FILE = path.join(HOSPITALS_DIR, 'caregap-dam-downstream.geojsonl');
const QUAKE_ALERTS = path.join(OUT_DIR, 'caregap-quake-alerts.json');
const DEFAULT_FIXTURE = path.join(HERE, 'fixture-dam-quake.geojson');

export async function loadDams(file = DAMS_FILE) {
  const out = [];
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const f = JSON.parse(line);
      const [lon, lat] = f.geometry.coordinates;
      out.push({ lat, lon, ...f.properties });
    } catch { /* skip */ }
  }
  return out;
}

export function loadQuakes({ fixture = arg('--fixture') } = {}) {
  if (!fixture && fs.existsSync(QUAKE_ALERTS)) {
    const j = JSON.parse(fs.readFileSync(QUAKE_ALERTS, 'utf8'));
    const cutoff = Date.now() - DAYS * 86400e3;
    const qs = (j.alerts || [])
      .filter((a) => Number(a.mag) >= MIN_QUAKE_MAG && Number.isFinite(a.lat) && Number.isFinite(a.lon))
      .filter((a) => !a.time || Date.parse(a.time) >= cutoff)
      .map((a) => ({ id: a.event_id, mag: Number(a.mag), time: a.time, lat: a.lat, lon: a.lon }));
    return { source: `caregap-quake-alerts.json (${j.source && String(j.source).startsWith('fixture') ? j.source : 'USGS'})`, quakes: qs };
  }
  const fx = fixture || DEFAULT_FIXTURE;
  return { source: `fixture:${path.basename(fx)}`, quakes: extractQuakes([JSON.parse(fs.readFileSync(fx, 'utf8'))]) };
}

export function flagDams(dams, quakes, radiusKm = RADIUS_KM, nowIso = new Date().toISOString()) {
  const alerts = [];
  for (const q of quakes) {
    const hit = dams
      .map((d) => ({ d, km: haversineKm(q.lat, q.lon, d.lat, d.lon) }))
      .filter((x) => x.km <= radiusKm)
      .sort((a, b) => (b.d.desert_pop_exposed - a.d.desert_pop_exposed) || (a.km - b.km));
    if (!hit.length) continue;
    alerts.push({
      event_id: q.id, mag: q.mag, time: q.time, lat: q.lat, lon: q.lon, radius_km: radiusKm,
      dams_flagged: hit.length,
      downstream_facilities_total: hit.reduce((s, x) => s + (x.d.downstream_facilities || 0), 0),
      desert_pop_exposed_total: hit.reduce((s, x) => s + (x.d.desert_pop_exposed || 0), 0),
      dams: hit.slice(0, 25).map(({ d, km }) => ({
        dam_id: d.dam_id, name: d.name, country: d.country, river: d.river, distance_km: Math.round(km * 10) / 10,
        downstream_facilities: d.downstream_facilities, desert_pop_exposed: d.desert_pop_exposed, gap_pop_exposed: d.gap_pop_exposed,
      })),
      recipe_id: 'caregap-dam-downstream',
      status: ALERT_STATUS,
      generated_at: nowIso,
      caveat: 'Screening flag only: proximity to an M5.5+ quake, not a damage or failure assessment. Human review required.',
    });
  }
  return alerts;
}

async function main() {
  const out = arg('--out') || path.join(OUT_DIR, 'caregap-dam-alerts.json');
  if (!fs.existsSync(DAMS_FILE)) throw new Error(`missing ${DAMS_FILE}; run caregap-research/dams/caregap_dams.py`);
  const [dams, { source, quakes }] = [await loadDams(), loadQuakes()];
  log(`dams with exposure: ${dams.length}; M${MIN_QUAKE_MAG}+ quakes (${source}): ${quakes.length}`);
  const alerts = flagDams(dams, quakes);
  await writeJsonAtomic(out, {
    generated_at: new Date().toISOString(), quake_source: source, radius_km: RADIUS_KM, recent_days: DAYS,
    aggregate_only: true, status: ALERT_STATUS, quakes_checked: quakes.length, alerts_count: alerts.length, alerts,
  });
  log(`alerts: ${alerts.length}; wrote ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error('[caregap:dams] FAILED', e?.message || e); process.exit(1); });
}