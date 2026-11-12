/* Live feeds for the MapLibre globe — every dynamic layer the Cesium app has.
 *
 * Every fetcher hits the same endpoints the Cesium app reads (the same-origin
 * /api proxy in the dev/preview server, or the same public feeds), so the two
 * globes show the same world. Returns GeoJSON FeatureCollections ready for
 * MapLibre sources; property `_icon` names the sprite.
 */
import { twoline2satrec, propagate, eciToGeodetic, gstime } from 'satellite.js';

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
      frp: f.frp, brightness: f.brightness, daynight: f.daynight, acq: `${f.acqDate} ${f.acqTime}`,
    }));
  }
  return { features: fc(features), raw: rows.length };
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

function ommToTle(o) {
  const norad = String(o.NORAD_CAT_ID ?? '').padStart(5, '0');
  const epoch = new Date(o.EPOCH);
  const start = Date.UTC(epoch.getUTCFullYear(), 0, 1);
  const doy = (epoch.getTime() - start) / 86400000 + 1;
  const yy = String(epoch.getUTCFullYear()).slice(2);
  const epochField = yy + doy.toFixed(8).padStart(12, '0');
  const ecc = String(Math.max(0, Math.floor((o.ECCENTRICITY || 0) * 1e7))).padStart(7, '0');
  const f = (v, w, d) => Number(v || 0).toFixed(d).padStart(w, '0');
  const line1 = '1 ' + norad + 'U ' + String(o.OBJECT_ID ?? '').padEnd(8).slice(0, 8) + ' ' + epochField +
    '  .00000000  00000-0  00000-0 0  999';
  const line2 = '2 ' + norad + ' ' + f(o.INCLINATION, 8, 4) + ' ' + f(o.RA_OF_ASC_NODE, 8, 4) + ' ' + ecc +
    ' ' + f(o.ARG_OF_PERICENTER, 8, 4) + ' ' + f(o.MEAN_ANOMALY, 8, 4) + ' ' + f(o.MEAN_MOTION, 11, 8) + '00000';
  return { name: o.OBJECT_NAME, line1, line2 };
}

const TLE_GROUPS = [
  ['stations', 60],      // ISS, stations
  ['gps-ops', 400],      // GPS constellation — the GNSS the user asks about
  ['active', 1500],      // full active catalog (starlink group 502s on the proxy)
];

export async function satellites() {
  const features = [];
  let raw = 0;
  // CelesTrak's TLE text is best; it throttles aggressively, so a partial body
  // (or none at all) falls back to the app's OMM proxy — converted to two-line
  // elements here so satellite.js can propagate both routes identically.
  const parseTle = (body) => {
    const out = [];
    const rows = body.split('\n').map((l) => l.trimEnd()).filter(Boolean);
    for (let i = 0; i + 1 < rows.length; i += 3) {
      const l1 = rows[i + 1] || '', l2 = rows[i + 2] || '';
      if (!/^1 /.test(l1) || !/^2 /.test(l2)) continue;
      const rec = twoline2satrec(l1, l2);
      if (rec) out.push([rows[i], rec]);
    }
    return out;
  };
  for (const [group, cap] of TLE_GROUPS) {
    let satrecs = [];
    try {
      const r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=tle`);
      if (r.ok) satrecs = parseTle(await r.text());
    } catch { /* fall through to proxy */ }
    if (!satrecs.length) {
      try {
        const r2 = await fetch(`/api/celestrak/${group}`);
        if (r2.ok) {
          const body = await r2.text();
          const arr = body.trim().startsWith('[') ? JSON.parse(body) : [];
          const named = [];
          for (const o of arr) { const t = ommToTle(o); named.push(t.name, t.line1, t.line2); }
          satrecs = parseTle(named.join('\n'));
        }
      } catch { continue; }
    }
    raw += satrecs.length;
    const stride = Math.max(1, Math.ceil(satrecs.length / cap));
    const now = new Date();
    const gmst = gstime(now);
    for (let i = 0; i < satrecs.length; i += stride) {
      const [name, rec] = satrecs[i];
      try {
        const pv = propagate(rec, now);
        if (!pv?.position) continue;
        const g = eciToGeodetic(pv.position, gmst);
        const lat = (g.latitude * 180) / Math.PI, lon = (g.longitude * 180) / Math.PI;
        features.push(point([lon, lat], {
          name: name.replace(/^0 /, '').trim(),
          _icon: 'satellite',
          detail: `${group} · ${Math.round(g.height)} km`,
        }));
      } catch { /* decayed element */ }
    }
  }
  return { features: fc(features), raw };
}

/* ------------------------- ground ------------------------- */
export async function cctv() {
  const d = await api('/api/cctv/sources');
  const rows = d.sources || [];
  const features = rows.slice(0, 2500).filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon))
    .map((c) => point([c.lon, c.lat], {
      name: c.name || c.id,
      _icon: 'cctv',
      detail: `${c.city || ''} · ${c.provider || ''}`,
    }));
  return { features: fc(features), raw: rows.length };
}

export async function radio() {
  const d = await api('/api/radio/stations');
  const rows = d.stations || [];
  const features = rows.slice(0, 2500).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon))
    .map((s) => point([s.lon, s.lat], {
      name: s.name,
      _icon: 'radio',
      detail: (s.tags || []).slice(0, 3).join(', '),
    }));
  return { features: fc(features), raw: rows.length };
}

export async function transit() {
  const feeds = (await api('/api/transit/feeds')).feeds || [];
  const features = [];
  let raw = 0;
  for (const feed of feeds.slice(0, 10)) {
    try {
      const d = await api(`/api/transit/vehicles/${encodeURIComponent(feed.id)}`);
      for (const v of d.vehicles || []) {
        if (!Number.isFinite(v.lat) || !Number.isFinite(v.lon)) continue;
        raw++;
        features.push(point([v.lon, v.lat], {
          name: `${feed.name} ${v.label || v.routeId || v.id}`,
          _icon: 'transit',
          detail: `${feed.region || feed.name} · ${v.status || ''}`,
        }));
      }
    } catch { /* one feed down, rest continue */ }
  }
  return { features: fc(features), raw };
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

if (typeof window !== 'undefined') window.__feeds = { fires, perimeters, cyclones, launches, satellites, cctv, radio, transit, bikeshare, vessels, installations, route, bhotePlaces, windArrows };
