// CareGap Nepal phone API — read-only, GET only, binds 127.0.0.1 by default.
// Env: CAREGAP_PORT (8787), CAREGAP_HOST (127.0.0.1), CAREGAP_TOKEN (required if host != 127.0.0.1), OSRM_URL
import http from 'node:http';
import fs from 'node:fs';
import readline from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAC = process.env.CAREGAP_FAC || path.join(ROOT, 'src/data/local_data/hospitals/facility-network-context-NPL.geojsonl');
const GAP = process.env.CAREGAP_GAP || path.join(ROOT, 'src/data/local_data/hospitals/access-gap-NPL-pop.geojsonl');
const FIRMS = process.env.CAREGAP_FIRMS || path.join(ROOT, '.gev-cache/firms.json');
const OSRM = process.env.OSRM_URL || 'http://127.0.0.1:5000';
const HOST = process.env.CAREGAP_HOST || '127.0.0.1';
const PORT = Number(process.env.CAREGAP_PORT || 8787);
const TOKEN = process.env.CAREGAP_TOKEN || '';
const NPL = { minLon: 79.9, maxLon: 88.3, minLat: 26.3, maxLat: 30.5 };
if (HOST !== '127.0.0.1' && HOST !== 'localhost' && TOKEN.length < 24) {
  console.error('Refusing to bind non-loopback without CAREGAP_TOKEN (>=24 chars).'); process.exit(1);
}

// --- tiny grid index (0.1 deg cells) ---
const CELL = 0.1;
const key = (lon, lat) => `${Math.floor(lon / CELL)}:${Math.floor(lat / CELL)}`;
function makeIndex() { return new Map(); }
function put(ix, lon, lat, item) { const k = key(lon, lat); (ix.get(k) || ix.set(k, []).get(k)).push(item); }
function query(ix, lon, lat, km) {
  const dLat = km / 111, dLon = km / (111 * Math.cos(lat * Math.PI / 180));
  const out = [];
  for (let x = Math.floor((lon - dLon) / CELL); x <= Math.floor((lon + dLon) / CELL); x++)
    for (let y = Math.floor((lat - dLat) / CELL); y <= Math.floor((lat + dLat) / CELL); y++)
      for (const it of ix.get(`${x}:${y}`) || []) { const d = hav(lon, lat, it.lon, it.lat); if (d <= km) out.push({ ...it, km: +d.toFixed(2) }); }
  return out.sort((a, b) => a.km - b.km);
}
function hav(lon1, lat1, lon2, lat2) {
  const r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

const facIx = makeIndex(), fireIx = makeIndex(), gapIx = makeIndex();
const stats = { facilities: 0, fires_npl: 0, fires_total: 0, gap_cells: 0, firms_at: null, load_ms: 0 };

async function loadLines(file, fn) {
  if (!fs.existsSync(file)) { console.warn('missing', file); return; }
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) { if (!line.trim()) continue; try { fn(JSON.parse(line)); } catch {} }
}
async function load() {
  const t = Date.now();
  await loadLines(FAC, f => {
    const [lon, lat] = f.geometry?.coordinates || []; if (lon == null) return; const p = f.properties || {};
    put(facIx, lon, lat, { lon, lat, id: p.facility_id, name: p.name || null, admin1: p.admin1, adm2: p.adm2_name, status: p.facility_status });
    stats.facilities++;
  });
  await loadLines(GAP, f => {
    const ring = f.geometry?.coordinates?.[0]; if (!ring) return; const p = f.properties || {};
    const lon = (ring[0][0] + ring[2][0]) / 2, lat = (ring[0][1] + ring[2][1]) / 2;
    put(gapIx, lon, lat, { lon, lat, pop: Math.round(p.pop), dist_km: p.dist_km, band: p.access_band, fac10: p.facilities_within_10km });
    stats.gap_cells++;
  });
  if (fs.existsSync(FIRMS)) {
    const j = JSON.parse(fs.readFileSync(FIRMS, 'utf8')); // ~27MB global; keep Nepal+buffer only, then drop
    stats.firms_at = j.at ? new Date(j.at).toISOString() : null; stats.fires_total = j.fires?.length || 0;
    for (const f of j.fires || []) if (f.lon >= NPL.minLon - 1 && f.lon <= NPL.maxLon + 1 && f.lat >= NPL.minLat - 1 && f.lat <= NPL.maxLat + 1) {
      put(fireIx, f.lon, f.lat, { lon: f.lon, lat: f.lat, frp: f.frp, conf: f.confidence, date: f.acqDate, time: f.acqTime, sat: f.satellite }); stats.fires_npl++;
    }
  }
  stats.load_ms = Date.now() - t;
}

function send(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(obj));
}
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const pt = s => { const [a, b] = String(s || '').split(',').map(Number); return num(a, 79, 89) != null && num(b, 26, 31) != null ? [a, b] : null; };
const hits = new Map(); // naive per-IP rate limit: 60 req/min
function limited(ip) { const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h); return h.length > 60; }

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization', 'access-control-allow-methods': 'GET' }); return res.end(); }
  if (req.method !== 'GET') return send(res, 405, { error: 'read-only' });
  const u = new URL(req.url, 'http://x');
  if (limited(req.headers['cf-connecting-ip'] || req.socket.remoteAddress)) return send(res, 429, { error: 'rate limited' });
  if (TOKEN && u.pathname !== '/health') {
    const got = (req.headers.authorization || '').replace(/^Bearer /, '') || u.searchParams.get('token');
    if (got !== TOKEN) return send(res, 401, { error: 'token required' });
  }
  try {
    if (u.pathname === '/health') {
      let osrm = false; try { const r = await fetch(`${OSRM}/nearest/v1/driving/85.324,27.7172`, { signal: AbortSignal.timeout(3000) }); osrm = r.ok; } catch {}
      return send(res, 200, { ok: true, osrm, ...stats, rss_mb: Math.round(process.memoryUsage().rss / 1048576) });
    }
    if (u.pathname === '/route') {
      const a = pt(u.searchParams.get('from')), b = pt(u.searchParams.get('to'));
      if (!a || !b) return send(res, 400, { error: 'from/to = lon,lat inside Nepal' });
      const r = await fetch(`${OSRM}/route/v1/driving/${a.join(',')};${b.join(',')}?overview=${u.searchParams.get('geom') === '1' ? 'simplified&geometries=geojson' : 'false'}`, { signal: AbortSignal.timeout(10000) });
      const j = await r.json(); const rt = j.routes?.[0];
      if (!rt) return send(res, 502, { error: 'no route', code: j.code });
      return send(res, 200, { km: +(rt.distance / 1000).toFixed(1), minutes: Math.round(rt.duration / 60), geometry: rt.geometry || undefined, note: 'OSRM car profile; ignores landslides/closures' });
    }
    const lon = num(u.searchParams.get('lon'), 79, 89), lat = num(u.searchParams.get('lat'), 26, 31);
    const km = num(u.searchParams.get('km') ?? 10, 0.1, 100);
    const lim = num(u.searchParams.get('limit') ?? 10, 1, 50);
    if (['/nearby', '/fires', '/gap', '/check'].includes(u.pathname) && (lon == null || lat == null || km == null || lim == null)) return send(res, 400, { error: 'lon,lat inside Nepal; km 0.1-100; limit 1-50' });
    if (u.pathname === '/nearby') { const r = query(facIx, lon, lat, km); return send(res, 200, { count: r.length, facilities: r.slice(0, lim) }); }
    if (u.pathname === '/fires') { const r = query(fireIx, lon, lat, km); return send(res, 200, { firms_at: stats.firms_at, count: r.length, fires: r.slice(0, lim) }); }
    if (u.pathname === '/gap') { const r = query(gapIx, lon, lat, Math.max(km, 4)); return send(res, 200, { cell: r[0] || null }); }
    if (u.pathname === '/check') { // one-shot for phones: nearest facilities + drive time to closest + fires + gap cell
      const fac = query(facIx, lon, lat, km).slice(0, 3), fires = query(fireIx, lon, lat, km);
      let drive = null;
      if (fac[0]) try { const r = await fetch(`${OSRM}/route/v1/driving/${lon},${lat};${fac[0].lon},${fac[0].lat}?overview=false`, { signal: AbortSignal.timeout(8000) }); const rt = (await r.json()).routes?.[0]; if (rt) drive = { km: +(rt.distance / 1000).toFixed(1), minutes: Math.round(rt.duration / 60) }; } catch {}
      return send(res, 200, { nearest: fac, drive_to_nearest: drive, fires_within_km: fires.length, max_frp: fires.reduce((m, f) => Math.max(m, f.frp || 0), 0), gap_cell: query(gapIx, lon, lat, 4)[0] || null, firms_at: stats.firms_at });
    }
    send(res, 404, { error: 'routes: /health /route /nearby /fires /gap /check' });
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
});

await load();
if (global.gc) global.gc();
server.listen(PORT, HOST, () => console.log(`caregap-phone-api on http://${HOST}:${PORT}`, JSON.stringify(stats), 'rss_mb', Math.round(process.memoryUsage().rss / 1048576), TOKEN ? 'token=ON' : 'token=OFF(loopback only)'));
