/** Local CareGap data loaders with a D-drive (.gev-cache) index cache. */
import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const HOSPITALS_DIR = path.join(REPO_ROOT, 'src', 'data', 'local_data', 'hospitals');
export const OUT_DIR = path.join(REPO_ROOT, 'src', 'data', 'local_data', 'caregap-alerts');
export const CACHE_DIR = path.join(REPO_ROOT, '.gev-cache');
const FACILITY_FILES = ['hospitals.geojsonl', 'kathmandu-hospitals.geojsonl', 'ssa-public-health-facilities.geojsonl'];

/**
 * One access-gap file per ISO3 to avoid double counting:
 * prefer -accel-pop > -overture-merged-pop > -pop > any other suffix (e.g. the
 * in-progress -cnes / -gov registry merges, used only if nothing else exists). caregap-deserts-pop.geojsonl
 * (a top-N summary of the same cells) is only used for ISO3s with no access-gap file.
 */
export function pickCellFiles(names) {
  const rank = (n) => (/-accel-pop\./.test(n) ? 3 : /-overture-merged-pop\./.test(n) ? 2 : /^access-gap-[A-Z]{3}-pop\./.test(n) ? 1 : 0);
  const best = new Map();
  for (const n of names) {
    const m = /^access-gap-([A-Z]{3})(?:-[a-z-]+)?-pop\.geojsonl$/.exec(n);
    if (!m) continue;
    const cur = best.get(m[1]);
    if (!cur || rank(n) > rank(cur)) best.set(m[1], n);
  }
  return best;
}

function centroid(geom) {
  if (!geom) return null;
  if (geom.type === 'Point') return geom.coordinates;
  const ring = geom.type === 'Polygon' ? geom.coordinates?.[0] : geom.type === 'MultiPolygon' ? geom.coordinates?.[0]?.[0] : null;
  if (!ring?.length) return null;
  let x = 0, y = 0;
  for (const [a, b] of ring) { x += a; y += b; }
  return [x / ring.length, y / ring.length];
}

async function eachLine(file, fn) {
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    let f;
    try { f = JSON.parse(line); } catch { continue; }
    fn(f);
  }
}

async function fingerprint(files) {
  const parts = [];
  for (const f of files) {
    const s = await fsp.stat(f);
    parts.push(`${path.basename(f)}:${s.size}:${s.mtimeMs}`);
  }
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex');
}

/** Gap/desert cells as [{lat, lon, pop, band, iso3}], cached in .gev-cache. */
export async function loadCells({ dir = HOSPITALS_DIR, log = () => {} } = {}) {
  const names = await fsp.readdir(dir);
  const picked = pickCellFiles(names);
  const files = [...picked.values()].map((n) => path.join(dir, n));
  const desertsFile = path.join(dir, 'caregap-deserts-pop.geojsonl');
  const allFiles = fs.existsSync(desertsFile) ? [...files, desertsFile] : files;
  const fp = await fingerprint(allFiles);
  const cachePath = path.join(CACHE_DIR, 'caregap-cells.json');
  try {
    const c = JSON.parse(await fsp.readFile(cachePath, 'utf8'));
    if (c.fp === fp) { log(`cells: cache hit (${c.lat.length})`); return expand(c); }
  } catch { /* rebuild */ }
  const col = { lat: [], lon: [], pop: [], band: [], iso3: [] };
  const push = (f, isoFallback) => {
    const p = f?.properties || {};
    if (p.access_band !== 'gap' && p.access_band !== 'desert') return;
    const pop = Number(p.pop);
    if (!Number.isFinite(pop) || pop <= 0) return;
    const c = centroid(f.geometry);
    if (!c) return;
    col.lon.push(Math.round(c[0] * 1e4) / 1e4);
    col.lat.push(Math.round(c[1] * 1e4) / 1e4);
    col.pop.push(Math.round(pop * 10) / 10);
    col.band.push(p.access_band === 'desert' ? 1 : 0);
    col.iso3.push(p.iso3 || isoFallback || '');
  };
  for (const [iso, n] of picked) { log(`cells: reading ${n}`); await eachLine(path.join(dir, n), (f) => push(f, iso)); }
  if (fs.existsSync(desertsFile)) {
    await eachLine(desertsFile, (f) => { if (!picked.has(f?.properties?.iso3)) push(f); });
  }
  await fsp.mkdir(CACHE_DIR, { recursive: true });
  await fsp.writeFile(cachePath, JSON.stringify({ fp, ...col }));
  log(`cells: built index (${col.lat.length}) from ${allFiles.length} files`);
  return expand(col);
}

function expand(c) {
  const out = new Array(c.lat.length);
  for (let i = 0; i < c.lat.length; i++) out[i] = { lat: c.lat[i], lon: c.lon[i], pop: c.pop[i], band: c.band[i] ? 'desert' : 'gap', iso3: c.iso3[i] };
  return out;
}

/** Facilities as [{lat, lon, country}], deduped by id. Names are not kept. */
export async function loadFacilities({ dir = HOSPITALS_DIR } = {}) {
  const seen = new Set();
  const out = [];
  for (const n of FACILITY_FILES) {
    const file = path.join(dir, n);
    if (!fs.existsSync(file)) continue;
    await eachLine(file, (f) => {
      const c = centroid(f?.geometry);
      if (!c) return;
      const p = f.properties || {};
      const key = p.id || `${c[0].toFixed(5)},${c[1].toFixed(5)}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ lat: c[1], lon: c[0], country: p.adm0_pcode || p.iso3 || p.adm0_name || null });
    });
  }
  return out;
}

export async function writeJsonAtomic(file, obj) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2));
  await fsp.rename(tmp, file);
}

export function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}