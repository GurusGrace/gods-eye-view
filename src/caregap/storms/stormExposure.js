// CareGap item 2: cyclone/flood footprints x access-gap grids x desert cells x facilities.
// Pure geometry + aggregation. Outputs are aggregate counts only (no facility names/ids).
// Every alert is created with status 'pending_human_review'.

export const STATUS_PENDING = 'pending_human_review';

/** Heuristic buffer radius (km) around a cyclone track when GDACS gives no wind-buffer polygons. */
export const TC_ALERT_RADIUS_KM = Object.freeze({ Green: 100, Orange: 200, Red: 300 });
/** Heuristic radius (km) around a flood centroid when GDACS gives no affected-area polygon. */
export const FL_CENTROID_RADIUS_KM = 50;

const KM_PER_DEG = 111.32;

export function normalizeAlertLevel(value) {
  const v = String(value || '').trim().toLowerCase();
  if (v === 'red') return 'Red';
  if (v === 'orange') return 'Orange';
  return 'Green';
}

function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function polygonContains(rings, x, y) {
  if (!rings?.length || !ringContains(rings[0], x, y)) return false;
  for (let h = 1; h < rings.length; h++) if (ringContains(rings[h], x, y)) return false;
  return true;
}

export function geometryContains(geometry, [x, y]) {
  if (!geometry) return false;
  if (geometry.type === 'Polygon') return polygonContains(geometry.coordinates, x, y);
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.some((p) => polygonContains(p, x, y));
  return false;
}

function eachCoord(geometry, fn) {
  const walk = (c) => {
    if (typeof c[0] === 'number') fn(c);
    else for (const part of c) walk(part);
  };
  if (geometry?.coordinates) walk(geometry.coordinates);
}

export function geometryBbox(geometry) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  eachCoord(geometry, ([x, y]) => {
    if (x < b[0]) b[0] = x;
    if (y < b[1]) b[1] = y;
    if (x > b[2]) b[2] = x;
    if (y > b[3]) b[3] = y;
  });
  return Number.isFinite(b[0]) ? b : null;
}

export function expandBbox(b, km) {
  const midLat = (b[1] + b[3]) / 2;
  const dLat = km / KM_PER_DEG;
  const dLon = km / (KM_PER_DEG * Math.max(0.1, Math.cos((midLat * Math.PI) / 180)));
  return [b[0] - dLon, b[1] - dLat, b[2] + dLon, b[3] + dLat];
}

export function unionBbox(a, b) {
  if (!a) return b ? [...b] : null;
  if (!b) return [...a];
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

export function bboxIntersects(a, b) {
  return !!a && !!b && a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

export function bboxContains(b, [x, y]) {
  return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
}

/** Distance (km) from point p to segment a-b, local equirectangular approximation. */
export function pointSegmentKm(p, a, b) {
  const lat0 = (p[1] * Math.PI) / 180;
  const kx = KM_PER_DEG * Math.cos(lat0);
  const ky = KM_PER_DEG;
  let ax = (a[0] - p[0]) * kx;
  let bx = (b[0] - p[0]) * kx;
  // wrap across the antimeridian
  if (ax > 180 * kx) ax -= 360 * kx;
  if (ax < -180 * kx) ax += 360 * kx;
  if (bx > 180 * kx) bx -= 360 * kx;
  if (bx < -180 * kx) bx += 360 * kx;
  const ay = (a[1] - p[1]) * ky;
  const by = (b[1] - p[1]) * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function lineParts(geometry) {
  if (geometry?.type === 'LineString') return [geometry.coordinates];
  if (geometry?.type === 'MultiLineString') return geometry.coordinates;
  if (geometry?.type === 'Point') return [[geometry.coordinates, geometry.coordinates]];
  return [];
}

/**
 * A footprint is a list of shapes: { kind:'polygon', geometry, source } or
 * { kind:'buffer', lines:[[...coords]], radiusKm, source }.
 */
export function footprintContains(footprint, point) {
  for (const shape of footprint.shapes) {
    if (!bboxContains(shape.bbox, point)) continue;
    if (shape.kind === 'polygon' && geometryContains(shape.geometry, point)) return true;
    if (shape.kind === 'buffer') {
      for (const line of shape.lines) {
        for (let i = 0; i < line.length - 1; i++) {
          if (pointSegmentKm(point, line[i], line[i + 1]) <= shape.radiusKm) return true;
        }
        if (line.length === 1 && pointSegmentKm(point, line[0], line[0]) <= shape.radiusKm) return true;
      }
    }
  }
  return false;
}

function polygonShape(geometry, source) {
  return { kind: 'polygon', geometry, source, bbox: geometryBbox(geometry) };
}

function bufferShape(lines, radiusKm, source) {
  let bbox = null;
  for (const l of lines) bbox = unionBbox(bbox, geometryBbox({ coordinates: l }));
  return { kind: 'buffer', lines, radiusKm, source, bbox: bbox && expandBbox(bbox, radiusKm) };
}

export function finalizeFootprint(shapes, method) {
  const valid = shapes.filter((s) => s.bbox);
  let bbox = null;
  for (const s of valid) bbox = unionBbox(bbox, s.bbox);
  return { method, shapes: valid, bbox };
}

const TC_WIND_CLASS = /^Poly_(Green|Orange|Red)$/;

/** GDACS TC geometry -> footprint. Wind-buffer polygons (+ NHC/GDACS cone) first, else buffered track. */
export function tcFootprintFromGdacs(collection, alertLevel, centroid) {
  const features = Array.isArray(collection?.features) ? collection.features : [];
  const polys = [];
  const lines = [];
  for (const f of features) {
    const cls = String(f?.properties?.Class || '');
    const g = f?.geometry;
    if (!g) continue;
    if ((TC_WIND_CLASS.test(cls) || cls === 'Poly_Cones') && /Polygon$/.test(g.type)) {
      polys.push(polygonShape(g, cls === 'Poly_Cones' ? 'gdacs_uncertainty_cone' : 'gdacs_wind_buffer'));
    } else if (/^Line_/.test(cls) && /LineString$/.test(g.type)) {
      lines.push(...lineParts(g));
    }
  }
  if (polys.length) return finalizeFootprint(polys, 'gdacs_wind_buffers');
  const radius = TC_ALERT_RADIUS_KM[normalizeAlertLevel(alertLevel)];
  if (lines.length) return finalizeFootprint([bufferShape(lines, radius, 'gdacs_track')], `track_buffer_${radius}km`);
  if (centroid) return finalizeFootprint([bufferShape([[centroid, centroid]], radius, 'gdacs_centroid')], `centroid_buffer_${radius}km`);
  return finalizeFootprint([], 'none');
}

/** GDACS FL geometry -> footprint. Affected-area polygon first, else centroid buffer. */
export function flFootprintFromGdacs(collection, centroid) {
  const features = Array.isArray(collection?.features) ? collection.features : [];
  const affected = features.filter(
    (f) => f?.properties?.Class === 'Poly_Affected' && /Polygon$/.test(f?.geometry?.type || ''),
  );
  if (affected.length) return finalizeFootprint(affected.map((f) => polygonShape(f.geometry, 'gdacs_affected_area')), 'gdacs_affected_area');
  if (centroid) {
    return finalizeFootprint(
      [bufferShape([[centroid, centroid]], FL_CENTROID_RADIUS_KM, 'gdacs_centroid')],
      `centroid_buffer_${FL_CENTROID_RADIUS_KM}km`,
    );
  }
  return finalizeFootprint([], 'none');
}

/** NHC storm (from server/providers/cyclones.js) -> footprint shapes (cone, else buffered track). */
/** NHC proxy positions are { longitude, latitude }; accept [lon, lat] too. */
export function nhcPoint(pos) {
  if (Array.isArray(pos) && pos.length >= 2) return [Number(pos[0]), Number(pos[1])];
  if (pos && Number.isFinite(pos.longitude) && Number.isFinite(pos.latitude)) return [pos.longitude, pos.latitude];
  return null;
}

export function nhcShapes(storm, alertLevel) {
  if (storm?.cone && /Polygon$/.test(storm.cone.type)) return [polygonShape(storm.cone, 'nhc_cone')];
  const radius = TC_ALERT_RADIUS_KM[normalizeAlertLevel(alertLevel)];
  if (storm?.track) return [bufferShape(lineParts(storm.track), radius, 'nhc_track')];
  const pt = nhcPoint(storm?.position);
  if (pt) return [bufferShape([[pt, pt]], radius, 'nhc_position')];
  return [];
}

export function nhcAlertLevel(windKt) {
  if (windKt >= 96) return 'Red';
  if (windKt >= 64) return 'Orange';
  return 'Green';
}

export function haversineKm(a, b) {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Parse GDACS forecast labels like '12/10 06:00' (dd/mm HH:MM, UTC) relative to a reference ISO date. */
export function parseGdacsLabel(label, referenceIso) {
  const m = /^(\d{2})\/(\d{2}) (\d{2}):(\d{2})/.exec(String(label || ''));
  if (!m) return null;
  const ref = new Date(referenceIso);
  if (Number.isNaN(ref.getTime())) return null;
  let year = ref.getUTCFullYear();
  const month = Number(m[2]) - 1;
  if (ref.getUTCMonth() === 11 && month === 0) year += 1;
  if (ref.getUTCMonth() === 0 && month === 11) year -= 1;
  const t = Date.UTC(year, month, Number(m[1]), Number(m[3]), Number(m[4]));
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

function gdacsIso(value) {
  if (!value) return null;
  const s = /Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** Forecast window: TC uses the latest forecast-polygon timestamp; FL uses the GDACS episode dates. */
export function forecastWindow(eventProps, collection) {
  const start = gdacsIso(eventProps?.fromdate);
  let end = gdacsIso(eventProps?.todate);
  let basis = 'gdacs_episode_dates';
  if (eventProps?.eventtype === 'TC') {
    for (const f of collection?.features || []) {
      const label = f?.properties?.polygonlabel;
      if (!TC_WIND_CLASS.test(String(f?.properties?.Class || ''))) continue;
      const t = parseGdacsLabel(label, end || start);
      if (t && (!end || t > end)) {
        end = t;
        basis = 'gdacs_forecast_polygons';
      }
    }
  }
  return { start, end, basis };
}

/**
 * Aggregate exposure inside a footprint.
 * cells: [{ c:[lon,lat], pop, band, iso3 }] (access-gap-*-pop cell centroids)
 * desertPoints: [{ c, pop, band, iso3 }] (caregap-deserts-pop.geojsonl)
 * facilities: [{ c, iso3, layer }]
 */
export function aggregateExposure(footprint, { cells = [], desertPoints = [], facilities = [] }) {
  const out = {
    people_in_desert: 0,
    people_in_gap: 0,
    cells_in_desert: 0,
    cells_in_gap: 0,
    people_in_desert_hotspots: 0,
    desert_hotspot_cells: 0,
    facilities_exposed: 0,
    facilities_by_layer: {},
    by_country: {},
  };
  if (!footprint?.bbox || !footprint.shapes.length) return out;
  const country = (iso) => (out.by_country[iso] ||= { people_in_desert: 0, people_in_gap: 0, facilities_exposed: 0 });
  for (const cell of cells) {
    if (cell.band !== 'gap' && cell.band !== 'desert') continue;
    if (!bboxContains(footprint.bbox, cell.c) || !footprintContains(footprint, cell.c)) continue;
    const pop = Number(cell.pop) || 0;
    if (cell.band === 'desert') {
      out.people_in_desert += pop;
      out.cells_in_desert++;
      country(cell.iso3).people_in_desert += pop;
    } else {
      out.people_in_gap += pop;
      out.cells_in_gap++;
      country(cell.iso3).people_in_gap += pop;
    }
  }
  for (const p of desertPoints) {
    if (!bboxContains(footprint.bbox, p.c) || !footprintContains(footprint, p.c)) continue;
    out.people_in_desert_hotspots += Number(p.pop) || 0;
    out.desert_hotspot_cells++;
  }
  for (const f of facilities) {
    if (!bboxContains(footprint.bbox, f.c) || !footprintContains(footprint, f.c)) continue;
    out.facilities_exposed++;
    out.facilities_by_layer[f.layer] = (out.facilities_by_layer[f.layer] || 0) + 1;
    country(f.iso3).facilities_exposed++;
  }
  const round = (n) => Math.round(n);
  out.people_in_desert = round(out.people_in_desert);
  out.people_in_gap = round(out.people_in_gap);
  out.people_in_desert_hotspots = round(out.people_in_desert_hotspots);
  for (const v of Object.values(out.by_country)) {
    v.people_in_desert = round(v.people_in_desert);
    v.people_in_gap = round(v.people_in_gap);
  }
  return out;
}

export function buildAlert({ event, footprint, exposure, window, gridCountries, facilityCountries, generatedAt }) {
  const countries = [...new Set([...(event.countries || []), ...Object.keys(exposure.by_country)])].sort();
  return {
    event_id: event.id,
    source: event.source,
    type: event.type,
    name: event.name || null,
    alert_level: event.alertLevel,
    countries,
    people_in_desert: exposure.people_in_desert,
    people_in_gap: exposure.people_in_gap,
    facilities_exposed: exposure.facilities_exposed,
    forecast_window: window,
    status: STATUS_PENDING,
    detail: {
      footprint_method: footprint.method,
      footprint_sources: [...new Set(footprint.shapes.map((s) => s.source))],
      footprint_bbox: footprint.bbox,
      centroid: event.centroid || null,
      cells_in_desert: exposure.cells_in_desert,
      cells_in_gap: exposure.cells_in_gap,
      people_in_desert_hotspots: exposure.people_in_desert_hotspots,
      desert_hotspot_cells: exposure.desert_hotspot_cells,
      facilities_by_layer: exposure.facilities_by_layer,
      by_country: exposure.by_country,
      grid_countries_checked: gridCountries,
      facility_layer_countries: facilityCountries,
      report_url: event.reportUrl || null,
    },
    generated_at: generatedAt,
  };
}

/** Rank: people in desert+gap, then facilities, then alert level. */
export function rankAlerts(alerts) {
  const lvl = { Red: 3, Orange: 2, Green: 1 };
  return [...alerts].sort(
    (a, b) =>
      b.people_in_desert + b.people_in_gap - (a.people_in_desert + a.people_in_gap) ||
      b.facilities_exposed - a.facilities_exposed ||
      lvl[b.alert_level] - lvl[a.alert_level],
  );
}

/** Build the Director recipe 'caregap-storm-latest' from ranked alerts (aggregate only). */
export function buildStormRecipe(alerts, { maxBeats = 5 } = {}) {
  const exposed = rankAlerts(alerts).filter((a) => a.people_in_desert + a.people_in_gap + a.facilities_exposed > 0);
  const beats = [
    {
      title: exposed.length ? `CareGap storm exposure: ${exposed.length} event(s), pending review` : 'CareGap storm exposure: none current',
      lat: 10,
      lon: 30,
      alt: 12000000,
      heading: 0,
      pitch: -85,
      roll: 0,
      duration: 5,
      hold: 1,
    },
  ];
  for (const a of exposed.slice(0, maxBeats)) {
    const b = a.detail.footprint_bbox;
    const [lon, lat] = a.detail.centroid || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const spanKm = Math.max((b[2] - b[0]) * 111 * Math.cos((lat * Math.PI) / 180), (b[3] - b[1]) * 111, 100);
    beats.push({
      title: `${a.type} ${a.alert_level} ${a.countries.join('/') || ''}: ${a.people_in_desert + a.people_in_gap} in gap+desert, ${a.facilities_exposed} facilities (estimate)`.slice(0, 120),
      lat: Number(lat.toFixed(3)),
      lon: Number(lon.toFixed(3)),
      alt: Math.round(Math.min(3_000_000, Math.max(250_000, spanKm * 1500))),
      heading: 0,
      pitch: -55,
      roll: 0,
      duration: 6,
      hold: 1.5,
    });
  }
  return {
    id: 'caregap-storm-latest',
    title: 'CareGap Storm & Flood Exposure (latest, pending review)',
    durationSec: beats.reduce((s, x) => s + x.duration + x.hold, 0),
    style: 'normal',
    ui: { hidePanels: true, hudMode: 'minimal', safeFrame: '16:9' },
    layers: {
      flights: false,
      satellites: false,
      earthquakes: false,
      traffic: false,
      'local-hospitals': true,
      'local-caregap': false,
      'local-caregap-pop': true,
    },
    post: { bloom: 28, sharpen: true, detectionMode: 'OFF', mapStack: 'photoreal' },
    cameraPath: beats,
  };
}
