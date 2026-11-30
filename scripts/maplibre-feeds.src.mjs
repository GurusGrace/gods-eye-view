/* Live feeds for the MapLibre globe — every dynamic layer the Cesium app has.
 *
 * Every fetcher hits the same endpoints the Cesium app reads (the same-origin
 * /api proxy in the dev/preview server, or the same public feeds), so the two
 * globes show the same world. Returns GeoJSON FeatureCollections ready for
 * MapLibre sources; property `_icon` names the sprite.
 */
import { json2satrec, propagate, eciToGeodetic, gstime } from 'satellite.js';
import { DISASTER_EO, DISASTER_EO_KIND, bearingDeg, swathFootprints } from './disaster-eo-catalog.mjs';
import { nextPassesForListAsync } from './disaster-eo-passes.mjs';

const api = (path, opts) => fetch(path, opts).then((r) => {
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
});

function pickLatLon(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 3) return null;
  for (const [latK, lonK] of [['latitude', 'longitude'], ['lat', 'lon'], ['lat', 'lng']]) {
    if (Number.isFinite(obj[latK]) && Number.isFinite(obj[lonK])) return [obj[lonK], obj[latK]];
  }
  for (const v of Object.values(obj)) {
    const hit = pickLatLon(v, depth + 1);
    if (hit) return hit;
  }
  return null;
}

function fc(features) { return { type: 'FeatureCollection', features }; }
function point(coords, props) {
  return { type: 'Feature', geometry: { type: 'Point', coordinates: coords }, properties: props };
}

/* ------------------------- fires & hazards ------------------------- */
export async function fires() {
  const d = await api('/api/firms');
  const rows = d.fires || [];
  const stride = Math.max(1, Math.ceil(rows.length / 20000)); // cap for the atlas
  const features = [];
  for (let i = 0; i < rows.length; i += stride) {
    const f = rows[i];
    if (!Number.isFinite(f.lat) || !Number.isFinite(f.lon)) continue;
    features.push(point([f.lon, f.lat], {
      name: `${f.satellite} ${f.instrument} FRP ${Math.round(f.frp || 0)}`,
      _icon: 'hazard-fire',
      frp: f.frp, brightness: f.brightness, daynight: f.daynight, satellite: f.satellite, instrument: f.instrument, confidence: f.confidence, version: f.version, acq: `${f.acqDate} ${f.acqTime}`,
    }));
  }
  return { features: fc(features), raw: rows.length, shown: features.length };
}

function coordMean(node, acc, depth = 0) {
  if (!node || depth > 6) return acc;
  if (typeof node[0] === 'number' && typeof node[1] === 'number') {
    acc[0] += node[0]; acc[1] += node[1]; acc[2] += 1;
    return acc;
  }
  if (Array.isArray(node)) for (const child of node) coordMean(child, acc, depth + 1);
  return acc;
}

export async function perimeters() {
  const d = await api('/api/fire-perimeters');
  const rows = d.rows || [];
  const features = [];
  for (const r of rows) {
    const mean = coordMean(r.polygons || r.geometry || r.rings, [0, 0, 0]);
    const c = pickLatLon(r) || (mean[2] ? [mean[0] / mean[2], mean[1] / mean[2]] : null);
    if (!c) continue;
    features.push(point(c, {
      name: r.name || r.stableId,
      _icon: 'hazard-fire',
      acres: r.acres, state: r.state, category: r.category,
      detail: `${r.county ? r.county + ', ' : ''}${r.state || ''} · ${r.acres ?? '?'} acres`,
    }));
  }
  return { features: fc(features), raw: rows.length };
}

export async function cyclones() {
  const d = await api('/api/cyclones');
  const storms = d.storms || [];
  const features = storms.map((s) => point([s.position.longitude, s.position.latitude], {
    name: `${s.classification} ${s.name}`,
    _icon: 'hazard-cyclone',
    detail: `${s.windKt} kt · ${s.pressureHpa} hPa · moving ${s.movement.directionDegrees}° @ ${s.movement.speedKt} kt`,
    advisory: s.advisoryNumber,
  }));
  return { features: fc(features), raw: storms.length };
}

/* ------------------------- space ------------------------- */
export async function launches() {
  const d = await api('/api/launches');
  const features = [];
  for (const r of d.results || []) {
    const c = pickLatLon(r.pad || r.location || r);
    if (!c) continue;
    const when = r.window_start || r.net || '';
    features.push(point(c, {
      name: r.name,
      _icon: 'launch',
      detail: `${r.status?.name || r.status || ''} · ${String(when).slice(0, 16).replace('T', ' ')}`,
    }));
  }
  return { features: fc(features), raw: d.results?.length || 0 };
}

/* Legacy export: used to fetch FORMAT=tle from celestrak.org in the
 * browser and to squash 6-digit NORAD IDs into five-character TLE fields.
 * Everything now goes through /api/celestrak (OMM JSON) and json2satrec,
 * the same path as satellitesCore. */
export async function satellites() {
  return satellitesCore();
}

/* ------------------------- ground ------------------------- */
export async function cctv() {
  const d = await api('/api/cctv/sources');
  const rows = d.sources || [];
  const features = rows.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon))
    .map((c) => point([c.lon, c.lat], {
      name: c.name || c.id,
      _icon: 'cctv',
      camera_id: c.id, feed_type: c.feedType || '', license: c.license || '',
      heading: Number.isFinite(Number(c.headingDeg)) ? Number(c.headingDeg) : null,
      fov: Number.isFinite(Number(c.fovDeg)) ? Number(c.fovDeg) : 70,
      range_m: Number.isFinite(Number(c.rangeM)) ? Number(c.rangeM) : 250,
      city: c.city || '',
      provider: c.provider || '',
      detail: `${c.city || ''} · ${c.provider || ''}`,
    }));
  return { features: fc(features), raw: rows.length };
}

export async function radio() {
  const d = await api('/api/radio/stations');
  const rows = d.stations || [];
  const features = rows.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon))
    .map((s) => point([s.lon, s.lat], {
      name: s.name,
      _icon: 'radio',
      stream_url: s.streamUrl || '', homepage: s.homepage || '', country: s.country || '', codec: s.codec || '', bitrate: s.bitrate || '',
      detail: (s.tags || []).slice(0, 3).join(', '),
    }));
  return { features: fc(features), raw: rows.length };
}

let cachedTransitCatalog = null;
let transitCatalogAt = 0;
const transitByFeed = new Map(); // feedId -> { at: number, features: Feature[] }
let transitRoundRobin = 0;

function haversineKmFeed(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function transitNeedsViewportFetch(lat, lon) {
  if (!Array.isArray(cachedTransitCatalog) || !cachedTransitCatalog.length) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  const now = Date.now();
  for (const feed of cachedTransitCatalog) {
    const c = feed?.center;
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) continue;
    const km = haversineKmFeed(lat, lon, c.lat, c.lon);
    if (km <= (Number(feed.loadRadiusKm) || 150) + 280) {
      const prev = transitByFeed.get(feed.id);
      if (!prev || now - prev.at > 14000) return true;
    }
  }
  return false;
}

const FLAGSHIP_TRANSIT_IDS = [
  'mbta', 'capmetro-austin', 'ttc-toronto', 'ovapi-nl', 'hsl-helsinki',
  'entur-norway', 'roma-mobilita', 'smtr-rio-onibus', 'pid-praha',
  'ztm-warszawa', 'translink-seq', 'sendai-city-bus', 'marta-atlanta', 'rtd-denver',
];

export async function transit(viewCtx = {}) {
  const now = Date.now();
  if (!cachedTransitCatalog || now - transitCatalogAt > 300000) {
    cachedTransitCatalog = (await api('/api/transit/feeds', { signal: AbortSignal.timeout(6000) })).feeds || [];
    transitCatalogAt = now;
  }
  const feeds = cachedTransitCatalog;
  const vLat = Number(viewCtx?.lat);
  const vLon = Number(viewCtx?.lon);
  const hasCenter = Number.isFinite(vLat) && Number.isFinite(vLon);

  const chosen = [];
  const chosenIds = new Set();
  if (hasCenter) {
    const near = feeds
      .filter((f) => f?.center && Number.isFinite(f.center.lat) && Number.isFinite(f.center.lon))
      .map((f) => ({ f, km: haversineKmFeed(vLat, vLon, f.center.lat, f.center.lon) }))
      .filter(({ f, km }) => km <= (Number(f.loadRadiusKm) || 150) + 550)
      .sort((a, b) => a.km - b.km);
    for (const { f } of near) {
      if (chosen.length >= 6) break;
      chosen.push(f);
      chosenIds.add(f.id);
    }
  }

  const byId = new Map(feeds.map((f) => [f.id, f]));
  for (let k = 0; k < FLAGSHIP_TRANSIT_IDS.length && chosen.length < 6; k++) {
    const fid = FLAGSHIP_TRANSIT_IDS[(transitRoundRobin + k) % FLAGSHIP_TRANSIT_IDS.length];
    const f = byId.get(fid);
    if (!f || chosenIds.has(f.id)) continue;
    const prev = transitByFeed.get(f.id);
    if (prev && now - prev.at < 22000) continue;
    chosen.push(f);
    chosenIds.add(f.id);
  }
  transitRoundRobin = (transitRoundRobin + 3) % Math.max(1, FLAGSHIP_TRANSIT_IDS.length);

  if (!chosen.length && feeds.length) {
    for (const f of feeds.slice(0, 6)) chosen.push(f);
  }

  const settled = await Promise.allSettled(
    chosen.map((feed) =>
      api(`/api/transit/vehicles/${encodeURIComponent(feed.id)}`, { signal: AbortSignal.timeout(6500) })
        .then((d) => ({ feed, vehicles: d.vehicles || [] })),
    ),
  );
  const fetchedAt = Date.now();
  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    const { feed, vehicles } = res.value;
    const feedFeats = [];
    for (const v of vehicles) {
      if (!Number.isFinite(v.lat) || !Number.isFinite(v.lon)) continue;
      const route = String(v.routeLabel || v.routeId || '').trim();
      const lbl = String(v.label || '').trim();
      const badge = (route && !/^shuttle-generic$/i.test(route) ? route : (lbl || route || String(v.id || ''))).slice(0, 14);
      feedFeats.push(point([v.lon, v.lat], {
        name: `${feed.name} ${v.label || route || v.id}`,
        _icon: 'transit',
        id: v.id,
        feedId: feed.id,
        vehicleKey: `${feed.id}:${v.id}`,
        routeId: v.routeId || '',
        label: v.label || '',
        badge,
        rotate: Number.isFinite(Number(v.bearing)) ? Number(v.bearing) : 0,
        speedMps: Number.isFinite(Number(v.speedMps)) ? Number(v.speedMps) : 0,
        timestamp: v.timestamp ?? null,
        status: v.status || '',
        detail: `${feed.region || feed.name} · ${v.status || ''}`,
      }));
    }
    transitByFeed.set(feed.id, { at: fetchedAt, features: feedFeats });
  }

  // Prune stale feeds (> 3.5 min) and merge active vehicles across all cached cities
  const features = [];
  for (const [fid, entry] of transitByFeed.entries()) {
    if (fetchedAt - entry.at > 210000) {
      transitByFeed.delete(fid);
      continue;
    }
    for (const feat of entry.features) features.push(feat);
  }
  return { features: fc(features), raw: features.length, feeds: feeds.length };
}

export async function bikeshare() {
  // Reuse the Cesium app's own city registry (same systems, same GBFS URLs).
  const registry = await import('../src/layers/bikeshare/registry.js');
  const cities = registry.GBFS_CITY_REGISTRY || [];
  const features = [];
  let raw = 0;
  for (const city of cities.slice(0, 8)) {
    const infoUrl = city.stationInformationUrl || city.infoUrl;
    if (!infoUrl) continue;
    try {
      const d = await api('/api/gbfs/' + encodeURIComponent(infoUrl));
      const stations = d?.data?.stations || d?.stations || [];
      for (const s of stations) {
        if (!Number.isFinite(s.lat) && !Number.isFinite(s.latitude)) continue;
        raw++;
        const lat = s.lat ?? s.latitude, lon = s.lon ?? s.longitude;
        features.push(point([lon, lat], {
          name: s.name || s.station_name || city.id,
          _icon: 'bike',
          detail: city.id || '',
        }));
      }
    } catch { /* one system down, rest continue */ }
  }
  return { features: fc(features), raw };
}

export async function vessels() {
  const d = await api('/api/vessels');
  const rows = d.rows || d.vessels || d || [];
  const features = [];
  for (const v of (Array.isArray(rows) ? rows : [])) {
    const c = pickLatLon(v);
    if (!c) continue;
    features.push(point(c, {
      name: v.name || v.mmsi || v.reference,
      _icon: 'vessel',
      detail: `${v.type || ''} · ${v.destination || ''}`,
    }));
  }
  return { features: fc(features), raw: features.length };
}

export async function installations(rawBox) {
  const cx = Number.isFinite(rawBox.west) && Number.isFinite(rawBox.east) ? (rawBox.west + rawBox.east) / 2 : 0;
  const cy = Number.isFinite(rawBox.south) && Number.isFinite(rawBox.north) ? (rawBox.south + rawBox.north) / 2 : 30;
  const bbox = {
    // The endpoint accepts small boxes (verified 2 deg); a 10 deg box is refused.
    west: cx - 2.5, east: cx + 2.5,
    south: cy - 2.5, north: cy + 2.5,
  };
  const q = new URLSearchParams(Object.entries({
    south: bbox.south.toFixed(5), west: bbox.west.toFixed(5),
    north: bbox.north.toFixed(5), east: bbox.east.toFixed(5),
  }));
  const d = await api(`/api/military-installations?${q}`);
  if (d.error) return { features: fc([]), raw: 0, note: String(d.error).slice(0, 40) };
  const rows = d.rows || d.sites || d.results || [];
  const features = [];
  for (const r of (Array.isArray(rows) ? rows : [])) {
    const c = pickLatLon(r);
    if (!c) continue;
    features.push(point(c, { name: r.name || r.id, _icon: 'install', detail: r.type || '' }));
  }
  return { features: fc(features), raw: rows.length };
}

export async function route(a, b, profile = 'driving') {
  const coords = `${a[0].toFixed(5)},${a[1].toFixed(5)};${b[0].toFixed(5)},${b[1].toFixed(5)}`;
  return api(`/api/route?profile=${encodeURIComponent(profile)}&coords=${encodeURIComponent(coords)}&steps=1`);
}

/* Bhote Koshi event places — the same bundled records the locator layer uses. */
export async function bhotePlaces() {
  const mod = await import('../src/data/bhoteKoshiIncidentPlaces.js');
  const list = mod.INCIDENT_OVERVIEW_PLACES || [];
  const features = [];
  for (const p of list) {
    const c = Number.isFinite(p.lat) && Number.isFinite(p.lon) ? [p.lon, p.lat] : pickLatLon(p);
    if (!c) continue;
    features.push(point(c, { name: p.title || p.id, _icon: 'launch', detail: 'Bhote Koshi' }));
  }
  return { features: fc(features), raw: list.length };
}

/* Wind: manifest gives the cycle; the grid is a packed u/v field. Sampled into
 * arrows. Format-guarded: if the bytes don't match the manifest dimensions the
 * layer reports 'format' rather than drawing nonsense. */
export async function windArrows() {
  const m = await api('/api/wind/manifest?model=gfs');
  const G = m.grid || {};
  const width = G.nx || m.width || m.cols || 0;
  const height = G.ny || m.height || m.rows || 0;
  if (!width || !height || !m.gridUrl) return { features: fc([]), raw: 0, note: 'no grid' };
  const buf = await (await fetch(m.gridUrl)).arrayBuffer();
  const expected = width * height * 2;
  if (buf.byteLength !== expected * 4 && buf.byteLength !== expected * 2) {
    return { features: fc([]), raw: 0, note: `format ${buf.byteLength}!=${expected * 4}` };
  }
  const f32 = buf.byteLength === expected * 4 ? new Float32Array(buf) : null;
  const i16 = f32 ? null : new Int16Array(buf);
  const scale = i16 ? 0.01 : 1;
  const features = [];
  for (let y = 0; y < height; y += Math.ceil(height / 30)) {
    for (let x = 0; x < width; x += Math.ceil(width / 60)) {
      const i = (y * width + x) * 2;
      const u = (f32 ? f32[i] : i16[i]) * scale;
      const v = (f32 ? f32[i + 1] : i16[i + 1]) * scale;
      if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
      const lon = (G.lo1 ?? 0) + x * (G.dx ?? 1);
      const lat = (G.la1 ?? 90) - y * (G.dy ?? 1);
      const dir = (Math.atan2(u, v) * 180) / Math.PI;
      features.push(point([lon, lat], {
        _icon: 'wind',
        rotate: (dir + 360) % 360,
        speed: Math.round(Math.hypot(u, v) * 10) / 10,
        detail: `${m.cycle?.validIso || ''}`,
      }));
    }
  }
  return { features: fc(features), raw: features.length };
}


/* ===================================================================== */
/* Layers added 2026-11-13 so the hybrid carries the full Cesium catalog. */
/* ===================================================================== */

/* Military aircraft — the same /api/military feed the Cesium layer reads
 * (ADS-B records flagged military). Only what the record says is shown. */
export async function military() {
  const d = await api('/api/military');
  const rows = d.ac || d.aircraft || [];
  const features = [];
  for (const a of rows) {
    if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon)) continue;
    features.push(point([a.lon, a.lat], {
      name: String(a.flight || a.r || a.hex || '').trim() || 'Military aircraft',
      _icon: 'aircraft-mil',
      rotate: Number.isFinite(a.track) ? a.track : 0,
      type: a.t || '',
      altitude_ft: a.alt_baro ?? '',
      speed_kt: a.gs ?? '',
      hex: a.hex || '',
      detail: `${a.t || 'type not reported'} · ${a.alt_baro ?? '?'} ft · ${a.gs ?? '?'} kt`,
    }));
  }
  return { features: fc(features), raw: rows.length };
}

/* Satellites — exactly the Cesium layer's core catalog (src/layers/satellites/
 * policy.js CATALOG_GROUPS, same /api/celestrak/<group> OMM proxy, NORAD de-dupe
 * where the first, most specific group wins). Starlink is the separate dense
 * catalog, as in the original. Records are cached and re-propagated on a timer
 * so the dots move, instead of a single snapshot. */
export const SATELLITE_GROUPS = Object.freeze([
  { tag: 'stations', path: 'stations' },
  { tag: 'visual', path: 'visual' },
  { tag: 'gps-ops', path: 'gps-ops' },
  { tag: 'glonass', path: 'glo-ops' },
  { tag: 'galileo', path: 'galileo' },
  { tag: 'geo', path: 'geo' },
]);
const satCache = { core: null, dense: null, disaster: null };

async function readGroups(groups) {
  const out = [];
  const seen = new Set();
  const perGroup = {};
  const results = await Promise.all(groups.map(async (g) => {
    try {
      const r = await fetch(`/api/celestrak/${g.path}`);
      if (!r.ok) return { g, rows: [] };
      const body = await r.text();
      return { g, rows: body.trim().startsWith('[') ? JSON.parse(body) : [] };
    } catch { return { g, rows: [] }; }
  }));
  for (const { g, rows } of results) {
    perGroup[g.tag] = rows.length;
    for (const o of rows) {
      const id = Number(o.NORAD_CAT_ID);
      if (!Number.isFinite(id) || seen.has(id)) continue;
      let rec = null;
      try { rec = json2satrec(o); } catch { rec = null; }
      if (!rec || rec.error) continue;
      seen.add(id);
      out.push({ id, name: String(o.OBJECT_NAME || id), group: g.tag, rec, intl: o.OBJECT_ID || '' });
    }
  }
  return { list: out, perGroup };
}

/* Same table as src/data/satelliteClass.js + layers/satellites/policy.js
 * POINT_STYLES, so dot colour, size and card class match the Cesium layer. */
export const SATELLITE_CLASS = Object.freeze({
  stations: { klass: 'STATION', color: '#fff6e5', size: 9 },
  visual: { klass: 'VISUAL', color: '#9fb3c4', size: 7 },
  'gps-ops': { klass: 'NAV · GPS', color: '#4fd8ff', size: 7 },
  glonass: { klass: 'NAV · GLONASS', color: '#4fd8ff', size: 7 },
  galileo: { klass: 'NAV · GALILEO', color: '#4fd8ff', size: 7 },
  geo: { klass: 'GEO', color: '#c89bff', size: 7 },
  starlink: { klass: 'COMMS · STARLINK', color: '#54697f', size: 3 },
});
const ISS_NORAD = 25544;
function satFeatures(list, now = new Date()) {
  const gmst = gstime(now);
  const features = [];
  for (const s of list) {
    try {
      const pv = propagate(s.rec, now);
      if (!pv?.position) continue;
      const g = eciToGeodetic(pv.position, gmst);
      const iss = Number(s.id) === ISS_NORAD;
      const cls = iss ? { klass: 'STATION · ISS', color: '#ff4444', size: 14 } : (SATELLITE_CLASS[s.group] || SATELLITE_CLASS.visual);
      features.push(point([(g.longitude * 180) / Math.PI, (g.latitude * 180) / Math.PI], {
        name: s.name, _icon: 'satellite', norad: s.id, group: s.group, class_label: cls.klass,
        _color: cls.color, _size: cls.size, _iss: iss ? 1 : 0,
        altitude_km: Math.round(g.height), intl_designator: s.intl || '',
        detail: `${cls.klass} · ${Math.round(g.height)} km · NORAD ${s.id}`,
      }));
    } catch { /* decayed element */ }
  }
  return fc(features);
}

export async function satellitesCore() {
  if (!satCache.core) satCache.core = await readGroups(SATELLITE_GROUPS);
  return { features: satFeatures(satCache.core.list), raw: satCache.core.list.length, perGroup: satCache.core.perGroup };
}
export function satellitesCoreTick() { return satCache.core ? satFeatures(satCache.core.list) : null; }
export function satellitesCoreRefresh() { satCache.core = null; }

export async function satellitesDense() {
  if (!satCache.dense) satCache.dense = await readGroups([{ tag: 'starlink', path: 'starlink' }]);
  return { features: satFeatures(satCache.dense.list), raw: satCache.dense.list.length };
}
export function satellitesDenseTick() { return satCache.dense ? satFeatures(satCache.dense.list) : null; }

/* "Global Satellites" — the gold CareGap panel's Golden-Hour Triage tab
 * (src/caregap/caregapPanel.js, liveSatelliteItems): derived from the live
 * hourly hazard model's top facilities exactly as Cesium does it — wildfire
 * noise filter, first 25, one per country, first 12. Each site's satellites are
 * the live N2YO overhead sweep (/api/n2yo/above, server-side key). */
const HAZARD_SUMMARY = '/src/data/local_data/hospitals/global/caregap-hazard-global.summary.json';
export async function globalSatellites() {
  const r = await fetch(HAZARD_SUMMARY, { cache: 'no-cache' });
  const t = await r.text();
  if (!r.ok || !t.trimStart().startsWith('{')) throw new Error('hazard summary unavailable');
  const hz = JSON.parse(t);
  const raw = Array.isArray(hz.top_facilities_diverse) && hz.top_facilities_diverse.length ? hz.top_facilities_diverse
    : Array.isArray(hz.top_facilities) ? hz.top_facilities : [];
  const corridors = raw.filter((f) => {
    if (!f || !Number.isFinite(Number(f.lat)) || !Number.isFinite(Number(f.lon))) return false;
    if (f.hazard === 'wildfire') {
      const sev = Number(f.severity) || 0;
      const ev = String(f.event || '');
      const near5 = Number((ev.match(/(\d+)\s*fires<=5km/) || [])[1]) || 0;
      const near25 = Number((ev.match(/(\d+)<=25km/) || [])[1]) || 0;
      if (sev < 0.25 && near5 < 2 && near25 < 5) return false;
    }
    return true;
  }).slice(0, 25);
  const seen = new Set();
  const items = corridors.filter((c) => { const k = c.iso2 || '—'; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  const features = items.map((c, i) => point([Number(c.lon), Number(c.lat)], {
    name: c.name || 'Healthcare facility', rank: i + 1, iso2: c.iso2 || '—', hazard: c.hazard || 'hazard',
    severity: Number(c.severity) || 0, event: `${c.event || ''} · live N2YO all-catalog sweep on open`,
    _icon: 'satellite', site_id: `sat-${c.id || i}`,
  }));
  return { features: fc(features), raw: features.length, items: features.map((f) => ({ ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })), generatedAt: hz.generated_at || null };
}
export async function n2yoAbove(lat, lon) {
  return api(`/api/n2yo/above?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
}

/* Ground tracks — one orbital period ahead for the crewed stations group and
 * the GNSS constellations (the orbits the original draws on selection). */
export async function satelliteOrbits() {
  if (!satCache.core) satCache.core = await readGroups(SATELLITE_GROUPS);
  const pick = satCache.core.list.filter((s) => s.group === 'stations' || s.group === 'gps-ops' || s.group === 'galileo' || s.group === 'glonass');
  const features = [];
  const now = Date.now();
  for (const s of pick) {
    const periodMin = (2 * Math.PI) / (s.rec.no || 0.06); // rec.no is rad/min
    const steps = 120;
    let seg = [];
    let prevLon = null;
    for (let i = 0; i <= steps; i++) {
      const t = new Date(now + (i / steps) * periodMin * 60000);
      try {
        const pv = propagate(s.rec, t);
        if (!pv?.position) continue;
        const g = eciToGeodetic(pv.position, gstime(t));
        const lon = (g.longitude * 180) / Math.PI, lat = (g.latitude * 180) / Math.PI;
        if (prevLon !== null && Math.abs(lon - prevLon) > 180) {
          if (seg.length > 1) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: seg }, properties: { name: s.name, group: s.group, norad: s.id } });
          seg = [];
        }
        seg.push([lon, lat]);
        prevLon = lon;
      } catch { break; }
    }
    if (seg.length > 1) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: seg }, properties: { name: s.name, group: s.group, norad: s.id } });
  }
  return { features: fc(features), raw: pick.length };
}

/* Curated disaster-response EO satellites + instantaneous nadir swath
 * footprints. Elements come from the allowlisted CelesTrak resource / weather
 * / sar groups; anything not in DISASTER_EO is dropped. Written fresh. */
const DISASTER_EO_GROUPS = Object.freeze([
  { tag: 'sar', path: 'sar' },
  { tag: 'resource', path: 'resource' },
  { tag: 'weather', path: 'weather' },
]);

function disasterEoCollection(list, now = new Date()) {
  const later = new Date(now.getTime() + 30_000);
  const points = [];
  const footprints = [];
  for (const s of list) {
    try {
      const pv = propagate(s.rec, now);
      if (!pv?.position) continue;
      const g = eciToGeodetic(pv.position, gstime(now));
      const lat = (g.latitude * 180) / Math.PI;
      const lon = (g.longitude * 180) / Math.PI;
      let heading = 0;
      try {
        const pv2 = propagate(s.rec, later);
        if (pv2?.position) {
          const g2 = eciToGeodetic(pv2.position, gstime(later));
          heading = bearingDeg(lat, lon, (g2.latitude * 180) / Math.PI, (g2.longitude * 180) / Math.PI);
        }
      } catch { /* keep heading 0 */ }
      const kind = DISASTER_EO_KIND[s.kind] || DISASTER_EO_KIND.optical;
      const props = {
        name: s.name, _icon: 'satellite', norad: s.id, kind: s.kind,
        class_label: kind.label, _color: kind.color, _fill: kind.fill,
        swath_km: s.swathKm, agency: s.agency || '',
        altitude_km: Math.round(g.height),
        detail: `${kind.label} · ${s.swathKm} km swath · ${Math.round(g.height)} km · NORAD ${s.id}`,
      };
      points.push(point([lon, lat], props));
      for (const f of swathFootprints(lat, lon, heading, s.swathKm, props)) {
        f.id = s.id;
        footprints.push(f);
      }
    } catch { /* decayed element */ }
  }
  return { points: fc(points), footprints: fc(footprints) };
}

export async function disasterEo() {
  if (!satCache.disaster) {
    const packed = await readGroups(DISASTER_EO_GROUPS);
    const want = new Set(DISASTER_EO.map((s) => s.norad));
    const meta = new Map(DISASTER_EO.map((s) => [s.norad, s]));
    const list = packed.list.filter((s) => want.has(s.id)).map((s) => ({ ...meta.get(s.id), ...s }));
    satCache.disaster = { list, perGroup: packed.perGroup };
  }
  const col = disasterEoCollection(satCache.disaster.list);
  return { ...col, raw: satCache.disaster.list.length, curated: DISASTER_EO.length, perGroup: satCache.disaster.perGroup };
}
export function disasterEoTick() {
  return satCache.disaster ? disasterEoCollection(satCache.disaster.list) : null;
}
export function disasterEoRefresh() { satCache.disaster = null; }
export function disasterEoList() { return satCache.disaster?.list || null; }
export async function disasterEoNextPasses(lat, lon, now = new Date(), opts = {}) {
  const list = satCache.disaster?.list;
  if (!list) return { ready: false, passes: [] };
  const yieldFn = opts.yieldFn || (() => new Promise((r) => setTimeout(r, 0)));
  const passes = await nextPassesForListAsync(list, lat, lon, now, opts, yieldFn);
  return { ready: true, passes, count: list.length };
}

/* Fire perimeters as the real polygons (WFIGS/NIFC), not only centroids. */
function ringsFrom(node) {
  // Accept [[lon,lat],...] ring, [ring,...] polygon, or [polygon,...].
  if (!Array.isArray(node) || !node.length) return [];
  if (typeof node[0]?.[0] === 'number') return [[node]];
  if (typeof node[0]?.[0]?.[0] === 'number') return [node];
  if (typeof node[0]?.[0]?.[0]?.[0] === 'number') return node;
  return [];
}
const _perimSnap = { stamps: null };

export async function perimeterPolygons({ signal } = {}) {
  const d = await api('/api/fire-perimeters', signal ? { signal } : undefined);
  const rows = d.rows || [];
  const polys = [];
  const pts = [];
  for (const r of rows) {
    const id = String(r.stableId || r.name || '');
    const props = {
      name: r.name || r.stableId, acres: r.acres ?? null, contained_pct: r.containedPct ?? null,
      state: r.state || '', county: r.county || '', category: r.category || '', cause: r.cause || '',
      stableId: id,
      discovered: r.discoveredTime ? new Date(r.discoveredTime).toISOString().slice(0, 10) : '',
      updated: r.updatedTime ? new Date(r.updatedTime).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '',
      _icon: 'hazard-fire',
      detail: `${r.county ? r.county + ', ' : ''}${r.state || ''} · ${r.acres ?? 'acres not reported'} acres · ${r.containedPct ?? '?'}% contained`,
    };
    const geo = ringsFrom(r.polygons || r.rings || []);
    if (geo.length) {
      polys.push({ type: 'Feature', id, geometry: { type: 'MultiPolygon', coordinates: geo }, properties: props });
    }
    const mean = coordMean(r.polygons || r.rings, [0, 0, 0]);
    if (mean[2]) pts.push({ ...point([mean[0] / mean[2], mean[1] / mean[2]], props), id });
  }
  const diff = perimeterSnapshotDiff(_perimSnap.stamps, rows);
  _perimSnap.stamps = diff.stamps;
  return {
    polygons: fc(polys),
    points: fc(pts),
    raw: rows.length,
    fingerprint: diff.fingerprint,
    changed: diff.mutated,
    added: diff.added.length,
    removed: diff.removed.length,
    updated: diff.changed.length,
  };
}

/* Cyclones with the NHC forecast track, the uncertainty cone and forecast
 * points — the same /api/cyclones snapshot the Cesium layer validates. */
export async function cyclonesFull() {
  const d = await api('/api/cyclones');
  const storms = d.storms || [];
  const centers = [], tracks = [], cones = [], fpts = [];
  for (const s of storms) {
    const nm = `${s.classification || ''} ${s.name || ''}`.trim();
    if (s.position) centers.push(point([s.position.longitude, s.position.latitude], {
      name: nm, _icon: 'hazard-cyclone', advisory: s.advisoryNumber ?? '',
      detail: `${s.windKt ?? '?'} kt · ${s.pressureHpa ?? '?'} hPa · moving ${s.movement?.directionDegrees ?? '?'}° @ ${s.movement?.speedKt ?? '?'} kt`,
    }));
    if (s.track) tracks.push({ type: 'Feature', geometry: s.track, properties: { name: nm } });
    if (s.cone) cones.push({ type: 'Feature', geometry: s.cone, properties: { name: nm, note: 'Forecast center-track uncertainty, not storm size' } });
    for (const p of s.forecastPoints || []) {
      const c = pickLatLon(p) || (Array.isArray(p.coordinates) ? p.coordinates : null);
      if (c) fpts.push(point(c, { name: `${nm} +${p.leadHours ?? p.tau ?? '?'} h`, _icon: 'hazard-cyclone', detail: p.label || '' }));
    }
  }
  return { centers: fc(centers), tracks: fc(tracks), cones: fc(cones), forecast: fc(fpts), raw: storms.length, coverage: d.coverage || '' };
}

/* Wind streamlines traced through the GFS 10 m grid (RK2), as polylines. */
export async function windStreamlines() {
  const m = await api('/api/wind/manifest?model=gfs');
  const G = m.grid || {};
  const W = G.nx || 0, H = G.ny || 0;
  if (!W || !H || !m.gridUrl) return { features: fc([]), raw: 0, note: 'no grid' };
  const buf = await (await fetch(m.gridUrl)).arrayBuffer();
  const n = W * H * 2;
  const f32 = buf.byteLength === n * 4 ? new Float32Array(buf) : null;
  const i16 = !f32 && buf.byteLength === n * 2 ? new Int16Array(buf) : null;
  if (!f32 && !i16) return { features: fc([]), raw: 0, note: 'format' };
  const sc = i16 ? 0.01 : 1;
  const lo1 = G.lo1 ?? 0, la1 = G.la1 ?? 90, dx = G.dx ?? 1, dy = G.dy ?? 1;
  const uv = (lon, lat) => {
    let x = ((((lon - lo1) % 360) + 360) % 360) / dx;
    const y = (la1 - lat) / dy;
    if (y < 0 || y > H - 1) return null;
    const x0 = Math.floor(x) % W, y0 = Math.floor(y), x1 = (x0 + 1) % W, y1 = Math.min(H - 1, y0 + 1);
    const fx = x - Math.floor(x), fy = y - y0;
    const at = (xx, yy, k) => (f32 ? f32[(yy * W + xx) * 2 + k] : i16[(yy * W + xx) * 2 + k]) * sc;
    const lerp = (k) => (at(x0, y0, k) * (1 - fx) + at(x1, y0, k) * fx) * (1 - fy) + (at(x0, y1, k) * (1 - fx) + at(x1, y1, k) * fx) * fy;
    const u = lerp(0), v = lerp(1);
    return Number.isFinite(u) && Number.isFinite(v) ? [u, v] : null;
  };
  const features = [];
  for (let lat = -70; lat <= 70; lat += 5) {
    for (let lon = -180; lon < 180; lon += 6) {
      const line = [[lon, lat]];
      let p = [lon, lat], speedSum = 0;
      for (let k = 0; k < 18; k++) {
        const a = uv(p[0], p[1]); if (!a) break;
        const h = 0.35; // degrees per (m/s) step scale
        const mid = [p[0] + (a[0] * h) / Math.max(0.2, Math.cos((p[1] * Math.PI) / 180)) / 2, p[1] + (a[1] * h) / 2];
        const b = uv(mid[0], mid[1]); if (!b) break;
        const q = [p[0] + (b[0] * h) / Math.max(0.2, Math.cos((p[1] * Math.PI) / 180)), p[1] + b[1] * h];
        if (Math.abs(q[0] - p[0]) > 20) break;
        speedSum += Math.hypot(b[0], b[1]);
        line.push(q); p = q;
      }
      if (line.length > 3) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: line },
        properties: { speed: Math.round((speedSum / (line.length - 1)) * 10) / 10, valid: m.cycle?.validIso || '' } });
    }
  }
  return { features: fc(features), raw: features.length, valid: m.cycle?.validIso || '' };
}

/* Bhote Koshi 2026 — the bundled event record (public/events/bhote-koshi-2026
 * /event.json): schematic corridor, geoconfirmed witness anchors, the 16-step
 * evidence spine and the before/after imagery rectangle. */
export async function bhoteEvent() {
  const e = await (await fetch('/events/bhote-koshi-2026/event.json')).json();
  const corridor = (e.reconstruction?.corridor || []).filter((c) => Number.isFinite(c.lon) && Number.isFinite(c.lat)).map((c) => [c.lon, c.lat]);
  const lines = corridor.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: corridor },
    properties: { name: e.reconstruction?.label || 'Schematic downstream progression', note: e.reconstruction?.caveat || '' } }] : [];
  const pts = [];
  for (const w of e.witnessAnchors || []) {
    if (Number.isFinite(w.lat) && Number.isFinite(w.lon)) pts.push(point([w.lon, w.lat], {
      name: w.title, _icon: 'bhote', url: w.sourceUrl || '', provenance: w.provenance || '', detail: (w.details || []).join(' · ') }));
  }
  for (const s of e.evidenceSpine || []) {
    if (Number.isFinite(s.lat) && Number.isFinite(s.lon)) pts.push(point([s.lon, s.lat], {
      name: `${s.sequence ?? ''}. ${s.title || s.id}`.trim(), _icon: 'bhote', phase: s.phase || '',
      url: s.sourceUrl || s.url || s.media?.url || '', detail: s.summary || '',
      captured: s.timing?.capturedAt || 'Not reported' }));
  }
  return { lines: fc(lines), points: fc(pts), imagery: e.imagery || null, title: e.title, observedDate: e.observedDate, raw: pts.length };
}

/* Bhote Koshi locator — published river centreline (GeoPera, CC BY-NC 4.0)
 * plus the incident overview places used by the Cesium locator layer. */
export async function bhoteLocator() {
  const fp = await import('../src/data/bhoteKoshiFloodPath.js');
  const places = await bhotePlaces();
  const path = (fp.BHOTE_KOSHI_FLOOD_PATH || []).map((p) => [p[0], p[1]]);
  for (const f of places.features.features) f.properties._icon = 'bhote';
  return { line: fc(path.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: path },
    properties: { name: 'Bhote Koshi river centreline (GeoPera, CC BY-NC 4.0)' } }] : []), points: places.features, raw: places.raw };
}

/* Fresh-data probe: the dev server serves src/, where the hourly hazard
 * refresh writes. Use it when it is reachable and really GeoJSON-lines. */
export async function freshAsset(path) {
  try {
    const r = await fetch(path, { method: 'HEAD', cache: 'no-cache' });
    const type = r.headers.get('content-type') || '';
    if (r.ok && !/text\/html/i.test(type)) return path;
  } catch { /* not served here */ }
  return null;
}

if (typeof window !== 'undefined') window.__feeds = { fires, perimeters, cyclones, launches, satellites, cctv, radio, transit, bikeshare, vessels, installations, route, bhotePlaces, windArrows, military, satellitesCore, satellitesDense, satelliteOrbits, perimeterPolygons, cyclonesFull, windStreamlines, bhoteEvent, bhoteLocator, globalSatellites, n2yoAbove, disasterEo, disasterEoTick, disasterEoRefresh, disasterEoList, disasterEoNextPasses };
