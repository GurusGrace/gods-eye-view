/* Curated disaster-response Earth-observation satellites and
 * approximate nadir/wide-mode swath footprints.
 *
 * Written fresh for the Sarbat Da Bhalla golden globe. Positions come from
 * CelesTrak OMM / SGP4 (same proxy as the other satellite layers). Swath
 * widths are public mission figures, rounded, and are not a planning product.
 * NORAD catalog IDs were checked against a local CelesTrak active cache
 * (November 2026). */
export const EARTH_RADIUS_KM = 6371.0088;

export const DISASTER_EO = Object.freeze([
  Object.freeze({ norad: 39634, name: 'Sentinel-1A', kind: 'sar', swathKm: 250, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 62261, name: 'Sentinel-1C', kind: 'sar', swathKm: 250, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 66315, name: 'Sentinel-1D', kind: 'sar', swathKm: 250, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 40697, name: 'Sentinel-2A', kind: 'optical', swathKm: 290, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 42063, name: 'Sentinel-2B', kind: 'optical', swathKm: 290, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 60989, name: 'Sentinel-2C', kind: 'optical', swathKm: 290, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 41335, name: 'Sentinel-3A', kind: 'wide', swathKm: 1270, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 43437, name: 'Sentinel-3B', kind: 'wide', swathKm: 1270, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 100690, name: 'Sentinel-3C', kind: 'wide', swathKm: 1270, agency: 'ESA/Copernicus' }),
  Object.freeze({ norad: 39084, name: 'Landsat 8', kind: 'optical', swathKm: 185, agency: 'NASA/USGS' }),
  Object.freeze({ norad: 49260, name: 'Landsat 9', kind: 'optical', swathKm: 185, agency: 'NASA/USGS' }),
  Object.freeze({ norad: 25994, name: 'Terra (MODIS)', kind: 'wide', swathKm: 2330, agency: 'NASA' }),
  Object.freeze({ norad: 27424, name: 'Aqua (MODIS)', kind: 'wide', swathKm: 2330, agency: 'NASA' }),
  Object.freeze({ norad: 37849, name: 'Suomi NPP (VIIRS)', kind: 'wide', swathKm: 3000, agency: 'NOAA/NASA' }),
  Object.freeze({ norad: 43013, name: 'NOAA-20 (VIIRS)', kind: 'wide', swathKm: 3000, agency: 'NOAA/NASA' }),
  Object.freeze({ norad: 54234, name: 'NOAA-21 (VIIRS)', kind: 'wide', swathKm: 3000, agency: 'NOAA/NASA' }),
  Object.freeze({ norad: 32382, name: 'RADARSAT-2', kind: 'sar', swathKm: 500, agency: 'CSA/MDA' }),
  Object.freeze({ norad: 44322, name: 'RCM-1', kind: 'sar', swathKm: 350, agency: 'CSA' }),
  Object.freeze({ norad: 44324, name: 'RCM-2', kind: 'sar', swathKm: 350, agency: 'CSA' }),
  Object.freeze({ norad: 44323, name: 'RCM-3', kind: 'sar', swathKm: 350, agency: 'CSA' }),
  Object.freeze({ norad: 39766, name: 'ALOS-2', kind: 'sar', swathKm: 350, agency: 'JAXA' }),
  Object.freeze({ norad: 60182, name: 'ALOS-4', kind: 'sar', swathKm: 700, agency: 'JAXA' }),
  Object.freeze({ norad: 31698, name: 'TerraSAR-X', kind: 'sar', swathKm: 100, agency: 'DLR' }),
  Object.freeze({ norad: 36605, name: 'TanDEM-X', kind: 'sar', swathKm: 100, agency: 'DLR' }),
  Object.freeze({ norad: 43215, name: 'PAZ', kind: 'sar', swathKm: 100, agency: 'Spain/Hisdesat' }),
  Object.freeze({ norad: 65053, name: 'NISAR', kind: 'sar', swathKm: 242, agency: 'NASA/ISRO' }),
]);

export const DISASTER_EO_KIND = Object.freeze({
  sar: { label: 'SAR', color: '#f5c16c', fill: 0.16 },
  optical: { label: 'Optical', color: '#86efac', fill: 0.14 },
  wide: { label: 'Wide radiometer', color: '#7dd3fc', fill: 0.07 },
});

export const DISASTER_EO_BY_NORAD = new Map(DISASTER_EO.map((s) => [s.norad, s]));

export function normalizeLon(lon) {
  return ((Number(lon) + 540) % 360) - 180;
}

export function destination(lat, lon, bearingDeg, distanceKm) {
  const d = distanceKm / EARTH_RADIUS_KM;
  const th = (bearingDeg * Math.PI) / 180;
  const p1 = (lat * Math.PI) / 180;
  const l1 = (lon * Math.PI) / 180;
  const sinP1 = Math.sin(p1), cosP1 = Math.cos(p1);
  const sinD = Math.sin(d), cosD = Math.cos(d);
  const p2 = Math.asin(sinP1 * cosD + cosP1 * sinD * Math.cos(th));
  const l2 = l1 + Math.atan2(Math.sin(th) * sinD * cosP1, cosD - sinP1 * Math.sin(p2));
  return [normalizeLon((l2 * 180) / Math.PI), (p2 * 180) / Math.PI];
}

export function bearingDeg(lat1, lon1, lat2, lon2) {
  const p1 = (lat1 * Math.PI) / 180, p2 = (lat2 * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const p1 = (lat1 * Math.PI) / 180, p2 = (lat2 * Math.PI) / 180;
  const dp = p2 - p1, dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function swathLengthKm(swathKm) {
  return Math.max(90, Math.min(220, Number(swathKm) * 0.4));
}

function offsetCorner(lat, lon, heading, alongKm, crossKm) {
  const mid = destination(lat, lon, heading, alongKm);
  const side = crossKm >= 0 ? heading + 90 : heading - 90;
  return destination(mid[1], mid[0], side, Math.abs(crossKm));
}

export function closeRing(ring) {
  if (!ring.length) return ring;
  const a = ring[0], b = ring[ring.length - 1];
  if (a[0] === b[0] && a[1] === b[1]) return ring;
  return ring.concat([a.slice()]);
}

export function swathRing(lat, lon, heading, swathKm, halfLengthKm) {
  const hw = Number(swathKm) / 2;
  const hl = halfLengthKm ?? swathLengthKm(swathKm) / 2;
  return closeRing([
    offsetCorner(lat, lon, heading, hl, -hw),
    offsetCorner(lat, lon, heading, hl, hw),
    offsetCorner(lat, lon, heading, -hl, hw),
    offsetCorner(lat, lon, heading, -hl, -hw),
  ]);
}

export function unwrapRing(ring) {
  if (!ring.length) return [];
  const out = [ring[0].slice()];
  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0];
    const prev = out[i - 1][0];
    while (lon - prev > 180) lon -= 360;
    while (lon - prev < -180) lon += 360;
    out.push([lon, ring[i][1]]);
  }
  return out;
}

function cutAtSeam(ring, seam) {
  const left = [], right = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    const aL = a[0] <= seam, bL = b[0] <= seam;
    if (aL) left.push(a);
    else right.push([a[0] - 360, a[1]]);
    if (aL !== bL) {
      const t = (seam - a[0]) / (b[0] - a[0]);
      const lat = a[1] + t * (b[1] - a[1]);
      left.push([seam, lat]);
      right.push([seam - 360, lat]);
    }
  }
  const rings = [];
  if (left.length >= 3) rings.push(closeRing(left));
  if (right.length >= 3) rings.push(closeRing(right));
  return rings;
}

export function splitAntimeridian(ring) {
  const u = closeRing(unwrapRing(ring));
  if (u.length < 4) return [];
  const min = Math.min(...u.map((p) => p[0]));
  const max = Math.max(...u.map((p) => p[0]));
  if (min >= -180 && max <= 180) return [u];
  if (max > 180) return cutAtSeam(u, 180);
  if (min < -180) return cutAtSeam(u.map(([x, y]) => [x + 360, y]), 180);
  return [u];
}

export function swathFootprints(lat, lon, heading, swathKm, props = {}) {
  const ring = swathRing(lat, lon, heading, swathKm);
  return splitAntimeridian(ring).map((r) => ({
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [r] },
    properties: props,
  }));
}

export function selectDisasterEo(rows) {
  const out = [];
  const seen = new Set();
  for (const o of rows || []) {
    const id = Number(o?.NORAD_CAT_ID);
    const meta = DISASTER_EO_BY_NORAD.get(id);
    if (!meta || seen.has(id)) continue;
    seen.add(id);
    out.push({ omm: o, ...meta });
  }
  return out;
}
