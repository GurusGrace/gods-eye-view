/* On-device GeoJSON / KML / KMZ / GPX import.
 * Files are read in the browser only and never uploaded. Written fresh.
 * Limits are sized for a light GPU (Vega 8). KML NetworkLinks and remote
 * hrefs are ignored so nothing is fetched from the network. */
export const IMPORT_LIMITS = Object.freeze({
  maxFileBytes: 2 * 1024 * 1024,
  maxUncompressedBytes: 4 * 1024 * 1024,
  maxFeatures: 2500,
  maxCoords: 20000,
  maxLayers: 8,
});

export class ImportError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ImportError';
    this.code = code;
  }
}

export function kindFromName(name = '') {
  const n = String(name).toLowerCase();
  if (n.endsWith('.kmz')) return 'kmz';
  if (n.endsWith('.kml')) return 'kml';
  if (n.endsWith('.gpx')) return 'gpx';
  if (n.endsWith('.geojson') || n.endsWith('.json')) return 'geojson';
  return null;
}

export function sniffKind(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u.length >= 4 && u[0] === 0x50 && u[1] === 0x4b && u[2] === 0x03 && u[3] === 0x04) return 'kmz';
  const head = new TextDecoder('utf-8').decode(u.subarray(0, Math.min(u.length, 256))).replace(/^\uFEFF/, '').trimStart();
  if (head.startsWith('{') || head.startsWith('[')) return 'geojson';
  const low = head.toLowerCase();
  if (low.includes('<gpx') || low.includes(':gpx')) return 'gpx';
  if (low.includes('<kml') || low.includes(':kml') || low.includes('<placemark')) return 'kml';
  return null;
}

export function decodeText(buffer) {
  const u = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return new TextDecoder('utf-8').decode(u).replace(/^\uFEFF/, '');
}

export function normalizeLon(lon) {
  let x = Number(lon);
  if (!Number.isFinite(x)) return NaN;
  if (x >= -180 && x <= 180) return x;
  x = ((x + 540) % 360) - 180;
  if (x === 180) return 180;
  return x;
}

function validPos(lon, lat) {
  const x = normalizeLon(lon), y = Number(lat);
  return Number.isFinite(x) && Number.isFinite(y) && y >= -90 && y <= 90 ? [x, y] : null;
}

export function parseCoordinateList(text) {
  const out = [];
  for (const part of String(text || '').trim().split(/[\s]+/)) {
    if (!part) continue;
    const bits = part.split(',');
    const pos = validPos(bits[0], bits[1]);
    if (pos) out.push(pos);
  }
  return out;
}

function closeRing(ring) {
  if (ring.length < 3) return null;
  const a = ring[0], b = ring[ring.length - 1];
  return (a[0] === b[0] && a[1] === b[1]) ? ring : ring.concat([a.slice()]);
}

function feature(geom, props) {
  if (!geom) return null;
  return { type: 'Feature', geometry: geom, properties: props || {} };
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function stripTags(s) {
  return decodeEntities(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function blocks(xml, tag) {
  const re = new RegExp(`<(?:[\\w.]+:)?${tag}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.]+:)?${tag}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}

function firstBlock(xml, tag) {
  const all = blocks(xml, tag);
  return all.length ? all[0] : '';
}

function attr(tag, name) {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i');
  const m = String(tag || '').match(re);
  return m ? (m[2] ?? m[3] ?? '') : '';
}

function countCoords(node, acc = { n: 0 }) {
  if (!node) return acc.n;
  if (typeof node[0] === 'number') { acc.n += 1; return acc.n; }
  if (Array.isArray(node)) for (const c of node) countCoords(c, acc);
  return acc.n;
}

export function collectFeatures(rawFeatures, limits = IMPORT_LIMITS) {
  const features = [];
  let coords = 0;
  let truncated = false;
  for (const f of rawFeatures) {
    if (!f || f.type !== 'Feature' || !f.geometry) continue;
    const add = countCoords(f.geometry.coordinates);
    if (!add && f.geometry.type !== 'GeometryCollection') continue;
    if (features.length >= limits.maxFeatures || coords + add > limits.maxCoords) {
      truncated = true;
      break;
    }
    features.push(f);
    coords += add;
  }
  return { type: 'FeatureCollection', features, truncated, counts: { features: features.length, coords } };
}

export function parseGeoJSON(text, limits = IMPORT_LIMITS) {
  let data;
  try { data = JSON.parse(text); } catch { throw new ImportError('json', 'Not valid GeoJSON'); }
  const raw = [];
  const pushGeom = (geom, props) => {
    if (!geom) return;
    if (geom.type === 'GeometryCollection' && Array.isArray(geom.geometries)) {
      for (const g of geom.geometries) pushGeom(g, props);
      return;
    }
    const cleaned = cleanGeometry(geom);
    const f = feature(cleaned, props);
    if (f) raw.push(f);
  };
  if (data.type === 'FeatureCollection' && Array.isArray(data.features)) {
    for (const f of data.features) pushGeom(f?.geometry, f?.properties || {});
  } else if (data.type === 'Feature') {
    pushGeom(data.geometry, data.properties || {});
  } else if (data.type && data.coordinates) {
    pushGeom(data, {});
  } else {
    throw new ImportError('json', 'JSON is not a GeoJSON Feature or FeatureCollection');
  }
  const out = collectFeatures(raw, limits);
  if (!out.features.length) throw new ImportError('empty', 'No drawable geometry in this GeoJSON');
  return out;
}

function cleanGeometry(geom) {
  if (!geom || !geom.type) return null;
  const t = geom.type;
  const c = geom.coordinates;
  if (t === 'Point') {
    const p = Array.isArray(c) ? validPos(c[0], c[1]) : null;
    return p ? { type: 'Point', coordinates: p } : null;
  }
  if (t === 'MultiPoint') {
    const pts = (c || []).map((p) => validPos(p?.[0], p?.[1])).filter(Boolean);
    return pts.length ? { type: 'MultiPoint', coordinates: pts } : null;
  }
  if (t === 'LineString') {
    const line = (c || []).map((p) => validPos(p?.[0], p?.[1])).filter(Boolean);
    return line.length >= 2 ? { type: 'LineString', coordinates: line } : null;
  }
  if (t === 'MultiLineString') {
    const lines = (c || []).map((l) => (l || []).map((p) => validPos(p?.[0], p?.[1])).filter(Boolean)).filter((l) => l.length >= 2);
    return lines.length ? { type: 'MultiLineString', coordinates: lines } : null;
  }
  if (t === 'Polygon') {
    const rings = (c || []).map((r) => closeRing((r || []).map((p) => validPos(p?.[0], p?.[1])).filter(Boolean))).filter(Boolean);
    return rings.length ? { type: 'Polygon', coordinates: rings } : null;
  }
  if (t === 'MultiPolygon') {
    const polys = (c || []).map((poly) => (poly || []).map((r) => closeRing((r || []).map((p) => validPos(p?.[0], p?.[1])).filter(Boolean))).filter(Boolean)).filter((p) => p.length);
    return polys.length ? { type: 'MultiPolygon', coordinates: polys } : null;
  }
  return null;
}

function kmlProps(xml) {
  const name = stripTags(firstBlock(xml, 'name')) || 'Imported place';
  const description = stripTags(firstBlock(xml, 'description'));
  return { name, description, detail: description || name };
}

function geometryFromKmlFragment(xml) {
  const geoms = [];
  for (const pt of blocks(xml, 'Point')) {
    const c = parseCoordinateList(firstBlock(pt, 'coordinates'));
    if (c[0]) geoms.push({ type: 'Point', coordinates: c[0] });
  }
  for (const ls of blocks(xml, 'LineString')) {
    const c = parseCoordinateList(firstBlock(ls, 'coordinates'));
    if (c.length >= 2) geoms.push({ type: 'LineString', coordinates: c });
  }
  for (const gx of blocks(xml, 'Track')) {
    const c = [];
    for (const coord of blocks(gx, 'coord')) {
      const bits = stripTags(coord).split(/[\s,]+/);
      const pos = bits.length >= 2 ? validPos(bits[0], bits[1]) : null;
      if (pos) c.push(pos);
    }
    if (c.length >= 2) geoms.push({ type: 'LineString', coordinates: c });
  }
  for (const pg of blocks(xml, 'Polygon')) {
    const rings = [];
    const outer = firstBlock(firstBlock(pg, 'outerBoundaryIs') || pg, 'LinearRing');
    const o = closeRing(parseCoordinateList(firstBlock(outer, 'coordinates')));
    if (o) rings.push(o);
    for (const inner of blocks(pg, 'innerBoundaryIs')) {
      const ring = closeRing(parseCoordinateList(firstBlock(firstBlock(inner, 'LinearRing'), 'coordinates')));
      if (ring) rings.push(ring);
    }
    if (rings.length) geoms.push({ type: 'Polygon', coordinates: rings });
  }
  for (const mg of blocks(xml, 'MultiGeometry')) {
    geoms.push(...geometryFromKmlFragment(mg));
  }
  return geoms;
}

export function parseKml(text, limits = IMPORT_LIMITS) {
  const raw = [];
  const skippedNetwork = /<NetworkLink\b/i.test(text);
  const body = text.replace(/<NetworkLink\b[\s\S]*?<\/NetworkLink>/gi, '');
  const placemarks = blocks(body, 'Placemark');
  const fragments = placemarks.length ? placemarks : [body];
  for (const pm of fragments) {
    const props = kmlProps(pm);
    for (const geom of geometryFromKmlFragment(pm)) {
      const f = feature(geom, props);
      if (f) raw.push(f);
    }
  }
  const out = collectFeatures(raw, limits);
  if (!out.features.length) {
    throw new ImportError('empty', skippedNetwork
      ? 'No drawable geometry (NetworkLinks are ignored so files stay on this device)'
      : 'No drawable geometry in this KML');
  }
  out.ignoredNetworkLinks = skippedNetwork;
  return out;
}

function gpxPoints(xml, tag) {
  const re = new RegExp(`<(?:[\\w.]+:)?${tag}\\b([^>/]*)(?:/>|>([\\s\\S]*?)</(?:[\\w.]+:)?${tag}>)`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    const pos = validPos(attr(m[1], 'lon'), attr(m[1], 'lat'));
    if (!pos) continue;
    const name = stripTags(firstBlock(m[2] || '', 'name'));
    out.push({ pos, name });
  }
  return out;
}

export function parseGpx(text, limits = IMPORT_LIMITS) {
  const raw = [];
  for (const w of gpxPoints(text, 'wpt')) {
    raw.push(feature({ type: 'Point', coordinates: w.pos }, { name: w.name || 'Waypoint', detail: w.name || 'Waypoint' }));
  }
  for (const rte of blocks(text, 'rte')) {
    const name = stripTags(firstBlock(rte, 'name')) || 'Route';
    const line = gpxPoints(rte, 'rtept').map((p) => p.pos);
    if (line.length >= 2) raw.push(feature({ type: 'LineString', coordinates: line }, { name, detail: name }));
    else if (line[0]) raw.push(feature({ type: 'Point', coordinates: line[0] }, { name, detail: name }));
  }
  for (const trk of blocks(text, 'trk')) {
    const name = stripTags(firstBlock(trk, 'name')) || 'Track';
    const lines = [];
    const segs = blocks(trk, 'trkseg');
    const chunks = segs.length ? segs : [trk];
    for (const seg of chunks) {
      const line = gpxPoints(seg, 'trkpt').map((p) => p.pos);
      if (line.length >= 2) lines.push(line);
    }
    if (lines.length === 1) raw.push(feature({ type: 'LineString', coordinates: lines[0] }, { name, detail: name }));
    else if (lines.length > 1) raw.push(feature({ type: 'MultiLineString', coordinates: lines }, { name, detail: name }));
  }
  const out = collectFeatures(raw, limits);
  if (!out.features.length) throw new ImportError('empty', 'No waypoints, routes or tracks in this GPX');
  return out;
}

function u16(view, o) { return view.getUint16(o, true); }
function u32(view, o) { return view.getUint32(o, true); }

export function listZipEntries(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const min = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocd = i; break;
    }
  }
  if (eocd < 0) throw new ImportError('zip', 'Not a valid KMZ (zip) file');
  const cdOff = u32(view, eocd + 16);
  const cdEntries = u16(view, eocd + 10);
  if (cdOff < 0 || cdOff >= bytes.length) throw new ImportError('zip', 'KMZ directory is damaged');
  const entries = [];
  let p = cdOff;
  for (let n = 0; n < cdEntries; n++) {
    if (p + 46 > bytes.length || u32(view, p) !== 0x02014b50) throw new ImportError('zip', 'KMZ directory is damaged');
    const method = u16(view, p + 10);
    const comp = u32(view, p + 20);
    const uncomp = u32(view, p + 24);
    const nameLen = u16(view, p + 28);
    const extraLen = u16(view, p + 30);
    const commLen = u16(view, p + 32);
    const localOff = u32(view, p + 42);
    const name = new TextDecoder('utf-8').decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (localOff + 30 > bytes.length || u32(view, localOff) !== 0x04034b50) throw new ImportError('zip', 'KMZ entry is damaged');
    const localNameLen = u16(view, localOff + 26);
    const localExtra = u16(view, localOff + 28);
    const dataStart = localOff + 30 + localNameLen + localExtra;
    const dataEnd = dataStart + comp;
    if (dataEnd > bytes.length) throw new ImportError('zip', 'KMZ entry is truncated');
    entries.push({ name, method, uncomp, data: bytes.subarray(dataStart, dataEnd) });
    p += 46 + nameLen + extraLen + commLen;
  }
  return entries;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'function') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const { inflateRawSync } = await import('node:zlib');
  return inflateRawSync(bytes);
}

export async function parseKmz(buffer, limits = IMPORT_LIMITS) {
  const entries = listZipEntries(buffer);
  let total = 0;
  const kmls = [];
  for (const ent of entries) {
    const base = ent.name.replace(/\\/g, '/').split('/').pop() || ent.name;
    if (!base.toLowerCase().endsWith('.kml')) continue;
    if (ent.name.startsWith('__MACOSX') || /(^|\/)\./.test(ent.name)) continue;
    if (ent.uncomp > limits.maxUncompressedBytes || total + ent.uncomp > limits.maxUncompressedBytes) {
      throw new ImportError('size', 'KMZ expands past the on-device size limit');
    }
    let raw = ent.data;
    if (ent.method === 8) raw = await inflateRaw(ent.data);
    else if (ent.method !== 0) throw new ImportError('zip', `Unsupported KMZ compression (${ent.method})`);
    total += raw.byteLength;
    kmls.push({ name: base.toLowerCase(), text: decodeText(raw) });
  }
  if (!kmls.length) throw new ImportError('empty', 'KMZ has no KML inside');
  kmls.sort((a, b) => (a.name === 'doc.kml' ? -1 : b.name === 'doc.kml' ? 1 : 0));
  const raw = [];
  let ignoredNetworkLinks = false;
  for (const { text } of kmls) {
    try {
      const part = parseKml(text, { ...limits, maxFeatures: limits.maxFeatures, maxCoords: limits.maxCoords });
      raw.push(...part.features);
      if (part.ignoredNetworkLinks) ignoredNetworkLinks = true;
    } catch (err) {
      if (err instanceof ImportError && err.code === 'empty') continue;
      throw err;
    }
  }
  const out = collectFeatures(raw, limits);
  if (!out.features.length) throw new ImportError('empty', 'No drawable geometry in this KMZ');
  out.ignoredNetworkLinks = ignoredNetworkLinks;
  return out;
}

export async function parseLocalImport(name, buffer, limits = IMPORT_LIMITS) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (!bytes.byteLength) throw new ImportError('empty', 'File is empty');
  if (bytes.byteLength > limits.maxFileBytes) {
    throw new ImportError('size', `File is over the ${Math.round(limits.maxFileBytes / 1048576 * 10) / 10} MB on-device limit`);
  }
  const kind = kindFromName(name) || sniffKind(bytes);
  if (!kind) throw new ImportError('type', 'Use GeoJSON, KML, KMZ or GPX');
  let fc;
  if (kind === 'kmz') fc = await parseKmz(bytes, limits);
  else if (kind === 'kml') fc = parseKml(decodeText(bytes), limits);
  else if (kind === 'gpx') fc = parseGpx(decodeText(bytes), limits);
  else fc = parseGeoJSON(decodeText(bytes), limits);
  return { kind, name: String(name || 'import'), ...fc };
}
