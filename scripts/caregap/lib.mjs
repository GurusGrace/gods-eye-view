/**
 * CareGap x God's Eye alert helpers (pure, unit-tested).
 * Aggregate-only: every output is a count / population sum per event.
 * No individual tracking. Every alert carries status 'pending_human_review'
 * and is written to local files only (never published).
 */
export const ALERT_STATUS = 'pending_human_review';
export const MIN_QUAKE_MAG = 5.5;
export const FIRE_BUFFER_KM = 5;
const R_EARTH_KM = 6371.0088;

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Magnitude-scaled impact radius (km). Piecewise-linear heuristic, NOT ShakeMap:
 *   M < 5.5        -> 0 (ignored)
 *   5.5 <= M < 6.5 -> 50 + 100 * (M - 5.5)    (M5.5 = 50 km, M6.5 = 150 km)
 *   6.5 <= M < 7.5 -> 150 + 150 * (M - 6.5)   (M7.0 = 225 km, M7.5 = 300 km)
 *   M >= 7.5       -> 300 (cap)
 * Depth is not used; deep quakes are therefore over-estimated.
 */
export function quakeRadiusKm(mag) {
  const m = Number(mag);
  if (!Number.isFinite(m) || m < MIN_QUAKE_MAG) return 0;
  if (m < 6.5) return 50 + 100 * (m - 5.5);
  if (m < 7.5) return 150 + 150 * (m - 6.5);
  return 300;
}

/** Turn USGS GeoJSON feeds into unique M5.5+ quakes. */
export function extractQuakes(feeds, minMag = MIN_QUAKE_MAG) {
  const byId = new Map();
  for (const feed of feeds) {
    for (const f of feed?.features || []) {
      const p = f?.properties || {};
      const [lon, lat, depth] = f?.geometry?.coordinates || [];
      const mag = Number(p.mag);
      if (!f?.id || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      if (!Number.isFinite(mag) || mag < minMag) continue;
      byId.set(f.id, {
        id: f.id,
        mag,
        place: p.place || null,
        time: Number.isFinite(p.time) ? new Date(p.time).toISOString() : null,
        lat,
        lon,
        depth_km: Number.isFinite(depth) ? depth : null,
        url: p.url || null,
      });
    }
  }
  return [...byId.values()].sort((a, b) => String(b.time).localeCompare(String(a.time)));
}

/** Simple grid bucket index over points {lat, lon, ...}. */
export function buildGridIndex(points, cellDeg = 1) {
  const grid = new Map();
  for (const pt of points) {
    const key = `${Math.floor(pt.lat / cellDeg)}:${Math.floor(pt.lon / cellDeg)}`;
    let arr = grid.get(key);
    if (!arr) grid.set(key, (arr = []));
    arr.push(pt);
  }
  return { grid, cellDeg };
}

export function queryRadius(index, lat, lon, radiusKm) {
  const { grid, cellDeg } = index;
  const dLat = radiusKm / 111.32;
  const cosLat = Math.max(0.01, Math.cos((lat * Math.PI) / 180));
  const dLon = Math.min(180, radiusKm / (111.32 * cosLat));
  const out = [];
  const span = Math.round(360 / cellDeg);
  const minC = Math.floor(-180 / cellDeg);
  const r0 = Math.floor((lat - dLat) / cellDeg), r1 = Math.floor((lat + dLat) / cellDeg);
  const c0 = Math.floor((lon - dLon) / cellDeg), c1 = Math.floor((lon + dLon) / cellDeg);
  const seen = new Set();
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      let cc = c;
      while (cc < minC) cc += span;
      while (cc >= minC + span) cc -= span;
      const key = `${r}:${cc}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const arr = grid.get(key);
      if (!arr) continue;
      for (const pt of arr) {
        if (haversineKm(lat, lon, pt.lat, pt.lon) <= radiusKm) out.push(pt);
      }
    }
  }
  return out;
}

/**
 * Aggregate exposure for one quake.
 * cells: {lat, lon, pop, band:'gap'|'desert', iso3}; facilities: {lat, lon, country}
 */
export function computeQuakeAlert(quake, cellIndex, facilityIndex, nowIso = new Date().toISOString()) {
  const radius_km = Math.round(quakeRadiusKm(quake.mag) * 10) / 10;
  let people_in_desert = 0, people_in_gap = 0, cells_in_radius = 0;
  const countries = new Set();
  for (const c of queryRadius(cellIndex, quake.lat, quake.lon, radius_km)) {
    cells_in_radius++;
    if (c.band === 'desert') people_in_desert += c.pop;
    else if (c.band === 'gap') people_in_gap += c.pop;
    if (c.iso3) countries.add(c.iso3);
  }
  const fac = queryRadius(facilityIndex, quake.lat, quake.lon, radius_km);
  for (const f of fac) if (f.country) countries.add(f.country);
  return {
    event_id: quake.id,
    mag: quake.mag,
    place: quake.place,
    time: quake.time,
    lat: quake.lat,
    lon: quake.lon,
    depth_km: quake.depth_km,
    usgs_url: quake.url,
    radius_km,
    radius_model: 'piecewise-linear magnitude heuristic (scripts/caregap/lib.mjs quakeRadiusKm)',
    people_in_desert: Math.round(people_in_desert),
    people_in_gap: Math.round(people_in_gap),
    cells_in_radius,
    facilities_in_radius: fac.length,
    countries: [...countries].sort(),
    in_caregap_coverage: cells_in_radius > 0 || fac.length > 0,
    recipe_id: `caregap-quake-${quake.id}`,
    status: ALERT_STATUS,
    generated_at: nowIso,
  };
}

/**
 * Fires x facility buffers, aggregated by country (counts only, no facility
 * names) plus desert/gap population within the buffer of any hotspot.
 */
/** Facility files carry country *names* (SSA) or ISO3 (NPL); population cells carry ISO3.
 * Normalise facility countries to ISO3 so facility counts and desert/gap population
 * aggregate into the same row (previously "Tanzania" vs "TZA" split rows -> pop 0). */
export const COUNTRY_NAME_TO_ISO3 = {
  'angola':'AGO','benin':'BEN','botswana':'BWA','burkina faso':'BFA','burundi':'BDI','cameroon':'CMR','cape verde':'CPV','cabo verde':'CPV',
  'central african republic':'CAF','chad':'TCD','comoros':'COM','congo':'COG','republic of the congo':'COG',"cote d'ivoire":'CIV',"côte d'ivoire":'CIV',
  'democratic republic of the congo':'COD','djibouti':'DJI','equatorial guinea':'GNQ','eritrea':'ERI','eswatini':'SWZ','swaziland':'SWZ','ethiopia':'ETH',
  'gabon':'GAB','gambia':'GMB','the gambia':'GMB','ghana':'GHA','guinea':'GIN','guinea bissau':'GNB','guinea-bissau':'GNB','kenya':'KEN','lesotho':'LSO',
  'liberia':'LBR','madagascar':'MDG','malawi':'MWI','mali':'MLI','mauritania':'MRT','mauritius':'MUS','mozambique':'MOZ','namibia':'NAM','niger':'NER',
  'nigeria':'NGA','rwanda':'RWA','sao tome and principe':'STP','senegal':'SEN','seychelles':'SYC','sierra leone':'SLE','somalia':'SOM','south africa':'ZAF',
  'south sudan':'SSD','sudan':'SDN','tanzania':'TZA','united republic of tanzania':'TZA','zanzibar':'TZA','togo':'TGO','uganda':'UGA','zambia':'ZMB','zimbabwe':'ZWE',
  'nepal':'NPL','egypt':'EGY','yemen':'YEM','afghanistan':'AFG','pakistan':'PAK','india':'IND','bangladesh':'BGD','indonesia':'IDN','philippines':'PHL',
  'thailand':'THA','vietnam':'VNM','viet nam':'VNM','brazil':'BRA','colombia':'COL','peru':'PER','mexico':'MEX',
};
export function toIso3(country) {
  if (country == null) return 'UNK';
  const s = String(country).trim();
  if (!s) return 'UNK';
  if (/^[A-Za-z]{3}$/.test(s)) return s.toUpperCase();
  return COUNTRY_NAME_TO_ISO3[s.toLowerCase()] || s;
}

export function computeFireAlerts(fires, facilityIndex, cellIndex, { bufferKm = FIRE_BUFFER_KM, nowIso = new Date().toISOString() } = {}) {
  const valid = fires.filter((f) => Number.isFinite(f.lat) && Number.isFinite(f.lon));
  const fireIndex = buildGridIndex(valid, 0.5);
  const byCountry = new Map();
  const get = (k) => {
    let v = byCountry.get(k);
    if (!v) byCountry.set(k, (v = { country: k, facilities_within_buffer: 0, hotspots_near_facilities: 0, desert_pop_near_hotspots: 0, gap_pop_near_hotspots: 0 }));
    return v;
  };
  const hitFacilities = new Set();
  const hotHit = new Map();
  for (const h of valid) {
    const near = queryRadius(facilityIndex, h.lat, h.lon, bufferKm);
    if (!near.length) continue;
    hotHit.set(h, toIso3(near[0].country));
    for (const f of near) {
      if (hitFacilities.has(f)) continue;
      hitFacilities.add(f);
      get(toIso3(f.country)).facilities_within_buffer++;
    }
  }
  for (const country of hotHit.values()) get(country).hotspots_near_facilities++;
  const seenCells = new Set();
  for (const h of valid) {
    for (const c of queryRadius(cellIndex, h.lat, h.lon, bufferKm)) {
      if (seenCells.has(c)) continue;
      seenCells.add(c);
      const row = get(toIso3(c.iso3));
      if (c.band === 'desert') row.desert_pop_near_hotspots += c.pop;
      else if (c.band === 'gap') row.gap_pop_near_hotspots += c.pop;
    }
  }
  const countries = [...byCountry.values()]
    .map((r) => ({ ...r, desert_pop_near_hotspots: Math.round(r.desert_pop_near_hotspots), gap_pop_near_hotspots: Math.round(r.gap_pop_near_hotspots), status: ALERT_STATUS }))
    .filter((r) => r.facilities_within_buffer > 0 || r.desert_pop_near_hotspots > 0 || r.gap_pop_near_hotspots > 0)
    .sort((a, b) => b.facilities_within_buffer - a.facilities_within_buffer || b.desert_pop_near_hotspots - a.desert_pop_near_hotspots);
  return {
    buffer_km: bufferKm,
    hotspots_considered: valid.length,
    facilities_within_buffer: hitFacilities.size,
    countries,
    status: ALERT_STATUS,
    generated_at: nowIso,
  };
}

/** Build a Director recipe object (fly to epicentre) for one quake alert. */
export function buildCaregapQuakeRecipe(alert, id = alert?.recipe_id || 'caregap-quake-latest') {
  const alt = Math.max(250000, Math.round((alert?.radius_km || 150) * 4000));
  return {
    id,
    title: `CareGap Impact: M${alert.mag} ${alert.place || alert.event_id} (pending human review)`,
    durationSec: 18,
    style: 'normal',
    ui: { hidePanels: true, hudMode: 'minimal', safeFrame: '16:9' },
    layers: {
      flights: false, satellites: false, traffic: false,
      earthquakes: true, 'local-hospitals': true, 'local-caregap': false, 'local-caregap-pop': true,
    },
    post: { bloom: 28, sharpen: true, detectionMode: 'OFF', mapStack: 'photoreal' },
    cameraPath: [
      { title: 'Regional context', lat: alert.lat, lon: alert.lon, alt: alt * 4, heading: 0, pitch: -85, roll: 0, duration: 5, hold: 1 },
      { title: `Epicentre M${alert.mag}`, lat: alert.lat, lon: alert.lon, alt, heading: 15, pitch: -55, roll: 0, duration: 7, hold: 3 },
    ],
  };
}