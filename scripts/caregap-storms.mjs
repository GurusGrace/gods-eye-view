#!/usr/bin/env node
// npm run caregap:storms  -> one pass: GDACS TC/FL (+ NOAA NHC via the existing proxy) x CareGap layers.
// Writes alerts/caregap-storm-alerts.json and src/scenes/caregapStormLatest.generated.js, then exits.
// Aggregate output only; every alert status = pending_human_review. No scanning of any host.
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cycloneProxy } from '../server/providers/cyclones.js';
import { GDACS_SEARCH_URL, parseGdacsEvents } from '../src/caregap/storms/gdacs.js';
import {
  aggregateExposure, bboxIntersects, buildAlert, buildStormRecipe, finalizeFootprint, flFootprintFromGdacs,
  forecastWindow, haversineKm, nhcAlertLevel, nhcPoint, nhcShapes, rankAlerts, tcFootprintFromGdacs, unionBbox,
} from '../src/caregap/storms/stormExposure.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Map(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || 'true']; }));
const HOSP = path.resolve(args.get('data') || path.join(ROOT, 'src/data/local_data/hospitals'));
const OUT_DIR = path.resolve(args.get('out') || path.join(ROOT, 'alerts'));
const RECIPE_OUT = path.resolve(args.get('recipe-out') || path.join(ROOT, 'src/scenes/caregapStormLatest.generated.js'));
const MAX_EVENTS = Number(args.get('max-events') || 60);
const NO_NHC = args.has('no-nhc');
const UA = 'Gods Eye View CareGap (public GDACS/NOAA context; aggregate only)';

for (const p of [OUT_DIR, RECIPE_OUT]) {
  if (/^[cC]:/.test(p)) throw new Error(`Refusing to write to C: (${p})`);
}

async function getJson(url, timeoutMs = 25_000, capBytes = 40 * 1024 * 1024) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: 'application/json', 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const text = await res.text();
  if (text.length > capBytes) throw new Error(`payload too large ${url}`);
  return JSON.parse(text);
}

async function readNhcStorms() {
  // Reuse the app's NOAA NHC proxy (server/providers/cyclones.js) in-process.
  // cycloneProxy() is a Vite plugin; capture its /api/cyclones middleware.
  let handler = null;
  cycloneProxy({ timeoutMs: 20_000 }).configureServer({ middlewares: { use: (_route, h) => { handler = h; } } });
  if (typeof handler !== 'function') return null;
  return new Promise((resolve) => {
    let status = 0;
    const res = { once() {}, writeHead(s) { status = s; }, end(body) { try { resolve(status === 200 ? JSON.parse(body) : null); } catch { resolve(null); } } };
    Promise.resolve(handler({ method: 'GET', url: '/' }, res)).catch(() => resolve(null));
  });
}

async function* lines(file) {
  const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim()) yield line;
}

function centroidOf(g) {
  if (g?.type === 'Point') return g.coordinates;
  const ring = g?.type === 'Polygon' ? g.coordinates[0] : g?.type === 'MultiPolygon' ? g.coordinates[0][0] : null;
  if (!ring) return null;
  let x = 0, y = 0; const n = ring.length - 1 || 1;
  for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; }
  return [x / n, y / n];
}

// Grid files: base access-gap-<ISO>-pop only (merged variants would double count).
function gridFiles() {
  const fs = (existsSync(HOSP) ? readdirSync(HOSP) : []).filter((n) => /^access-gap-[A-Z]{3}-pop\.geojsonl$/.test(n));
  return Object.fromEntries(fs.map((n) => [n.slice(11, 14), path.join(HOSP, n)]));
}

function facilityFiles() {
  const out = {};
  const npl = path.join(HOSP, 'hospitals.geojsonl');
  if (existsSync(npl)) out.NPL = [{ file: npl, layer: 'local-hospitals (OSM/HOT NPL)' }];
  const ssa = path.join(HOSP, 'ssa-by-country');
  if (existsSync(ssa)) for (const n of readdirSync(ssa)) {
    const m = /^([A-Z]{3})\.geojsonl$/.exec(n);
    if (m) (out[m[1]] ||= []).push({ file: path.join(ssa, n), layer: 'ssa-public-health-facilities (MFL)' });
  }
  return out;
}

async function gridBboxIndex(grids) {
  const cacheFile = path.join(OUT_DIR, '.caregap-grid-bbox-index.json');
  let cache = {};
  try { cache = JSON.parse(readFileSync(cacheFile, 'utf8')); } catch {}
  let dirty = false;
  for (const [iso, file] of Object.entries(grids)) {
    const st = statSync(file); const key = `${st.size}:${st.mtimeMs}`;
    if (cache[iso]?.key === key) continue;
    let bbox = null;
    for await (const line of lines(file)) {
      const m = line.match(/"coordinates":\s*\[\[\[\s*(-?[\d.]+),\s*(-?[\d.]+)/);
      if (m) { const x = +m[1], y = +m[2]; bbox = unionBbox(bbox, [x, y, x + 0.05, y + 0.05]); }
    }
    cache[iso] = { key, bbox }; dirty = true;
  }
  if (dirty) writeFileSync(cacheFile, JSON.stringify(cache));
  return Object.fromEntries(Object.entries(cache).map(([k, v]) => [k, v.bbox]));
}

async function loadCells(iso, file, bbox) {
  const cells = [];
  for await (const line of lines(file)) {
    if (!line.includes('"gap"') && !line.includes('"desert"')) continue;
    const f = JSON.parse(line); const p = f.properties || {};
    const c = centroidOf(f.geometry);
    if (!c || c[0] < bbox[0] || c[0] > bbox[2] || c[1] < bbox[1] || c[1] > bbox[3]) continue;
    cells.push({ c, pop: Number(p.pop) || 0, band: p.access_band, iso3: iso });
  }
  return cells;
}

async function loadPoints(file, bbox, map) {
  const pts = [];
  for await (const line of lines(file)) {
    const f = JSON.parse(line); const c = f.geometry?.type === 'Point' ? f.geometry.coordinates : null;
    if (!c || c[0] < bbox[0] || c[0] > bbox[2] || c[1] < bbox[1] || c[1] > bbox[3]) continue;
    pts.push(map(f, c));
  }
  return pts;
}

async function main() {
  const startedAt = new Date().toISOString();
  mkdirSync(OUT_DIR, { recursive: true });
  const notes = [];
  const listing = await getJson(GDACS_SEARCH_URL);
  const gdacs = parseGdacsEvents(listing).slice(0, MAX_EVENTS);
  const events = [];
  for (const ev of gdacs) {
    let col = null;
    try { col = await getJson(ev.geometryUrl); } catch (e) { notes.push(`${ev.id}: geometry unavailable (${e.message}); centroid fallback`); }
    const footprint = ev.type === 'TC' ? tcFootprintFromGdacs(col, ev.alertLevel, ev.centroid) : flFootprintFromGdacs(col, ev.centroid);
    events.push({ ...ev, footprint, window: forecastWindow(ev.props, col) });
    await new Promise((r) => setTimeout(r, 250)); // polite to the public API
  }
  let nhcCount = 0;
  if (!NO_NHC) {
    const nhc = await readNhcStorms();
    if (!nhc || nhc.unavailable) notes.push('NOAA NHC: unavailable this run');
    for (const storm of nhc?.storms || []) {
      nhcCount++;
      const level = nhcAlertLevel(storm.windKt || 0);
      const pt = nhcPoint(storm.position);
      const match = events.find((e) => e.type === 'TC' && e.centroid && pt && haversineKm(e.centroid, pt) < 600);
      const shapes = nhcShapes(storm, level);
      if (match) {
        match.footprint = finalizeFootprint([...match.footprint.shapes, ...shapes], `${match.footprint.method}+nhc`);
        match.nhcId = storm.id;
      } else if (shapes.length) {
        const last = storm.forecastPoints?.at(-1);
        events.push({
          id: `NHC-${storm.id}`, source: 'NOAA NHC', type: 'TC', name: storm.name, alertLevel: level, countries: [],
          centroid: pt, footprint: finalizeFootprint(shapes, storm.cone ? 'nhc_cone' : 'nhc_track_buffer'),
          window: { start: storm.positionAt, end: last ? new Date(Date.parse(storm.issuedAt) + last.tauHours * 3600_000).toISOString() : null, basis: 'nhc_forecast_points' },
          reportUrl: storm.advisoryUrl,
        });
      }
    }
  }

  const grids = gridFiles();
  const gridBboxes = await gridBboxIndex(grids);
  const facFiles = facilityFiles();
  // countries per event = GDACS affected countries + any grid whose bbox meets the footprint.
  for (const e of events) {
    const iso = new Set(e.countries.filter((c) => grids[c] || facFiles[c]));
    for (const [c, b] of Object.entries(gridBboxes)) if (bboxIntersects(b, e.footprint.bbox)) iso.add(c);
    e.checkIso = [...iso].sort();
  }
  const need = {};
  for (const e of events) for (const c of e.checkIso) need[c] = unionBbox(need[c], e.footprint.bbox);
  const cellsBy = {}, facBy = {};
  for (const [c, b] of Object.entries(need)) {
    if (!b) continue;
    if (grids[c]) cellsBy[c] = await loadCells(c, grids[c], b);
    for (const ff of facFiles[c] || []) (facBy[c] ||= []).push(...await loadPoints(ff.file, b, (_f, pt) => ({ c: pt, iso3: c, layer: ff.layer })));
  }
  let allBbox = null; for (const e of events) allBbox = unionBbox(allBbox, e.footprint.bbox);
  const desertFile = path.join(HOSP, 'caregap-deserts-pop.geojsonl');
  const desertPoints = allBbox && existsSync(desertFile)
    ? await loadPoints(desertFile, allBbox, (f, c) => ({ c, pop: f.properties?.pop, band: f.properties?.access_band, iso3: f.properties?.iso3 }))
    : [];

  const generatedAt = new Date().toISOString();
  const alerts = rankAlerts(events.map((e) => {
    const cells = e.checkIso.flatMap((c) => cellsBy[c] || []);
    const facilities = e.checkIso.flatMap((c) => facBy[c] || []);
    const exposure = aggregateExposure(e.footprint, { cells, desertPoints, facilities });
    return buildAlert({
      event: e, footprint: e.footprint, exposure, window: e.window,
      gridCountries: e.checkIso.filter((c) => grids[c]), facilityCountries: e.checkIso.filter((c) => facFiles[c]), generatedAt,
    });
  }));
  const doc = {
    schema: 'caregap-storm-alerts/1',
    generated_at: generatedAt,
    started_at: startedAt,
    sources: {
      gdacs: { url: GDACS_SEARCH_URL, attribution: 'GDACS (EC JRC / UN OCHA)', events_current: gdacs.length },
      nhc: { attribution: 'NOAA/NWS NHC/CPHC via server/providers/cyclones.js', storms: nhcCount, enabled: !NO_NHC },
      population: 'WorldPop 2020 1km UN-adj (CC BY 4.0) in access-gap-<ISO>-pop 0.05deg cells',
      facilities: 'OSM/HOT (ODbL) NPL; WHO-GMP/KEMRI SSA MFL (CC0). facility_status unknown',
    },
    method_notes: [
      'Estimates only. Cells are counted when their centroid falls in the footprint; straight-line access bands, not travel time.',
      'TC footprint: GDACS wind-buffer polygons (60/90/120 km/h incl. forecast) + uncertainty cone, plus NHC cone where matched; else track buffered by alert-level radius (Green 100 / Orange 200 / Red 300 km).',
      'FL footprint: GDACS affected-area polygon; else 50 km centroid buffer.',
      'Countries without an access-gap grid (e.g. USA, CHN, ITA) contribute 0; see detail.grid_countries_checked.',
      'Facility counts only cover countries with a facility point layer (NPL + SSA); see detail.facility_layer_countries.',
    ],
    notes,
    counts: {
      events: alerts.length,
      tc: alerts.filter((a) => a.type === 'TC').length,
      fl: alerts.filter((a) => a.type === 'FL').length,
      with_exposure: alerts.filter((a) => a.people_in_desert + a.people_in_gap + a.facilities_exposed > 0).length,
    },
    alerts,
  };
  const outFile = path.join(OUT_DIR, 'caregap-storm-alerts.json');
  writeFileSync(`${outFile}.tmp`, JSON.stringify(doc, null, 2)); renameSync(`${outFile}.tmp`, outFile);
  // Persist footprint shapes so downstream joins (hazard_capacity) can do point-in-polygon.
  const fpFeatures = [];
  for (const e of events) {
    for (const sh of e.footprint.shapes) {
      const geometry = sh.kind === 'polygon' ? sh.geometry
        : { type: 'MultiLineString', coordinates: sh.lines.map((l) => (l.length === 1 ? [l[0], l[0]] : l)) };
      fpFeatures.push({ type: 'Feature', geometry, properties: {
        event_id: e.id ?? e.event_id ?? null, type: e.type, name: e.name ?? null, alert_level: e.alertLevel ?? null,
        countries: e.checkIso, kind: sh.kind, radius_km: sh.kind === 'buffer' ? sh.radiusKm : null,
        source: sh.source, method: e.footprint.method, bbox: sh.bbox,
        window_start: e.window?.start ?? null, window_end: e.window?.end ?? null } });
    }
  }
  const fpFile = path.join(OUT_DIR, 'caregap-storm-footprints.geojson');
  writeFileSync(`${fpFile}.tmp`, JSON.stringify({ type: 'FeatureCollection', generated_at: generatedAt,
    schema: 'caregap-storm-footprints/1', note: 'kind=buffer: geometry is centre line(s); exposure = within radius_km. Estimates only.',
    features: fpFeatures }));
  renameSync(`${fpFile}.tmp`, fpFile);
  const recipe = buildStormRecipe(alerts);
  writeFileSync(`${RECIPE_OUT}.tmp`,
    `// GENERATED by scripts/caregap-storms.mjs at ${generatedAt}. Do not edit by hand.\n` +
    `// Aggregate estimates; alerts are pending_human_review.\n` +
    `export const CAREGAP_STORM_LATEST_RECIPE = Object.freeze(${JSON.stringify(recipe, null, 2)});\n`);
  renameSync(`${RECIPE_OUT}.tmp`, RECIPE_OUT);
  console.log(JSON.stringify({ out: outFile, recipe: RECIPE_OUT, ...doc.counts, nhc_storms: nhcCount, notes: notes.length }));
}

main().then(() => process.exit(0), (e) => { console.error(`[caregap:storms] ${e.stack || e}`); process.exit(1); });
