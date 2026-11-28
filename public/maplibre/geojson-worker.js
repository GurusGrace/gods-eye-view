/* Classic Web Worker for off-thread GeoJSONL parsing & centroid extraction. */
'use strict';

function hazardKind(props) {
  const h = String((props && (props.hazard || props.hazard_type || props.type)) || '').toLowerCase();
  if (/earthquake|quake|seismic|tremor/.test(h)) return 'hazard-quake';
  if (/flood|surge|rain|inundat/.test(h)) return 'hazard-flood';
  if (/wildfire|fire|flame|burn|forest/.test(h)) return 'hazard-fire';
  if (/cyclone|hurricane|typhoon|storm|wind/.test(h)) return 'hazard-cyclone';
  return 'hazard';
}

function featurePoint(feature) {
  const g = feature && feature.geometry;
  const ring = g && g.type === 'Point' ? [g.coordinates]
    : g && g.type === 'LineString' ? g.coordinates
    : g && g.type === 'Polygon' ? (g.coordinates && g.coordinates[0])
    : g && g.type === 'MultiPolygon' ? (g.coordinates && g.coordinates[0] && g.coordinates[0][0]) : null;
  if (!ring || !ring.length) return null;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    if (p && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
      sx += p[0];
      sy += p[1];
      n++;
    }
  }
  if (!n) return null;
  return [sx / n, sy / n];
}

function parseLines(text, kind) {
  const features = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.trim()) continue;
    let f;
    try {
      f = JSON.parse(line);
    } catch {
      continue;
    }
    const pt = featurePoint(f);
    if (!pt) continue;
    f.geometry = { type: 'Point', coordinates: pt };
    f.properties = f.properties || {};
    f.properties._icon = kind === 'hazard' ? hazardKind(f.properties) : kind;
    features.push(f);
  }
  return features;
}

const COMPACT_NAME_KEYS = ['name', 'name:en', 'name_en', 'Name', 'NAME', 'title', 'facility', 'facility_name', 'site', 'label'];

function compactName(p) {
  if (!p) return '';
  for (let i = 0; i < COMPACT_NAME_KEYS.length; i++) {
    let v = p[COMPACT_NAME_KEYS[i]];
    if (typeof v === 'string' && v) {
      if (v[0] === '{') {
        try {
          const parsed = JSON.parse(v);
          v = parsed && (parsed.primary || (parsed.common && parsed.common.en) || '');
        } catch { /* keep text */ }
      }
      if (typeof v === 'string' && v) return v;
    }
  }
  const names = p.names;
  if (names && typeof names === 'object') {
    const v = names.primary || (names.common && names.common.en) || '';
    if (typeof v === 'string' && v) return v;
  }
  return '';
}

function compactKind(p) {
  if (!p) return '';
  const k = p.amenity || p.healthcare || p.category || p.facility_type || p.type || '';
  return typeof k === 'string' ? k.replace(/_/g, ' ') : '';
}

self.onmessage = async (e) => {
  const { id, url, text, kind, needPoints } = e.data || {};
  try {
    let raw = text;
    if (typeof raw !== 'string') {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      raw = await res.text();
    }
    const features = parseLines(raw, kind);
    const blob = new Blob([JSON.stringify({ type: 'FeatureCollection', features })], { type: 'application/json' });
    const blobUrl = URL.createObjectURL(blob);
    let compactIndex = null;
    if (needPoints) {
      compactIndex = new Array(features.length);
      for (let i = 0; i < features.length; i++) {
        const f = features[i];
        const c = f.geometry.coordinates;
        compactIndex[i] = [c[0], c[1], compactName(f.properties), compactKind(f.properties)];
      }
    }
    self.postMessage({ id, count: features.length, blobUrl, compactIndex });
  } catch (err) {
    self.postMessage({ id, error: (err && err.message) || String(err) });
  }
};
