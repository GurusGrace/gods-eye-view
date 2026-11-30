import * as maplibregl from './maplibre-gl.mjs';
try {
  if (typeof maplibregl.setWorkerCount === 'function') {
    maplibregl.setWorkerCount(2);
  }
} catch { /* optional */ }
import { initPhotoreal } from './photoreal.bundle.js?v=20261127-lockstep';
import * as feeds from './feeds.bundle.js?v=20261130-v43';
import * as localFiles from './import.bundle.js?v=20261125-imp';
import { createDawnLayer as createDawn } from './dawn.bundle.js?v=20261117-zoomfix';
import { createGpuPointLayer } from './gpu-instanced-layer.js?v=20261127-gl2';
import { createGpuIconEngine } from './gpu-icon-engine.js?v=20261127-icons';
import { computeCarePotential, solveOptimalStagingPoint } from './caregap-physics.js?v=20261129-v3';

const gpuThermalLayer = createGpuPointLayer('gev-gpu-thermal');
gpuThermalLayer.setEnabled(false);
let gpuThermalEnabled = false;
const gpuThermalCache = { fires: [], hazard: [] };
const gpuIconEngine = createGpuIconEngine('gev-gpu-icons');
gpuIconEngine.setEnabled(false);
let gpuIconsActive = false;
const GPU_ICON_LAYERS = new Set([
  'live-fires',
  'local-hospitals',
  'local-caregap-hazard',
  'local-caregap',
  'local-overture-healthcare',
  'local-caregap-pop',
  'local-caregap-traveltime',
  'local-caregap-dam-downstream',
  'local-caregap-netctx',
  'local-caregap-fac-netctx',
  'local-caregap-ind-overture',
]);
const GPU_KIND_SLOT = {
  facility: 0,
  flame: 1,
  hazard: 2,
  gap: 3,
  population: 4,
  travel: 5,
  water: 6,
  network: 7,
  gurdwara: 7,
};
function feedGpuIconEngine(def, features) {
  if (!def || !GPU_ICON_LAYERS.has(def.id) || !Array.isArray(features)) return;
  gpuIconEngine.setLayerData(def.id, features, {
    slot: GPU_KIND_SLOT[def.kind] ?? 0,
    color: def.color,
    visible: wanted.get(def.id) !== false,
  });
}

/* The golden globe: every bundled CareGap layer from the Cesium app, live
 * feeds, global roads, the approved 3D icons, the golden Harmandir Sahib
 * startup — and Google Photorealistic 3D Tiles on zoom (the hybrid: the map
 * owns every input and its symbols ride on top of the photoreal world).
 *
 * Camera sync for the hybrid (verified against maplibre's globe transform):
 *   distance_m = cameraToCenterDistance / worldSize * 40075017
 * the camera then orbits the ground point exactly like maplibre's does.
 */

const hud = document.getElementById('hud');
const hudMsg = document.createElement('span');
const hudDrs = document.createElement('span');
hudDrs.id = 'hud-drs';
hudDrs.style.cssText = 'margin-left:8px;padding:1px 5px;border-radius:4px;background:rgba(56,189,248,.16);color:#7dd3fc;font-size:10px;vertical-align:middle';
if (hud) {
  hudMsg.textContent = hud.textContent || '';
  hud.textContent = '';
  hud.append(hudMsg, hudDrs);
}
const say = (msg, bad) => { hudMsg.textContent = msg; hud.classList.toggle('bad', !!bad); };
const fatal = (msg) => { say(msg, true); window.__fatal = msg; console.error('[globe]', msg); };

const probe = document.createElement('canvas');
if (!probe.getContext('webgl2')) {
  fatal('WebGL2 is not available in this browser, so the globe cannot render.\nTurn on hardware acceleration: chrome://settings/system or edge://settings/system');
}

const PHOTO_KEY = 'AIzaSyBMcau8Z4U50eULAjWSmPUyz6P2_mDgGKQ'; // the app's own client key
const AMRITSAR = { lon: 74.8765, lat: 31.6200 }; // Harmandir Sahib

/* Bundled layers — ids, names, colours and icon kinds mirror
 * src/data/infrastructure.js + src/caregap/markerRasterAssets.js exactly. */
/* Default visibility follows the Cesium app's CareGap display mode
 * (src/caregap/caregapPanel.js CAREGAP_VISIBLE_LAYER_IDS): CareGap's own layers
 * plus the feeds CareGap reads start ON; everything else starts OFF and has its
 * own toggle. Defaults load one at a time (staggered) so the GPU is never hit
 * with every dataset at once. */
const LAYERS = [
  { id: 'local-hospitals', group: 'caregap', name: 'Health facilities (Nepal, HDX/OSM)', color: '#ff3b6b', kind: 'facility', on: true },
  { id: 'local-caregap-hazard', group: 'caregap', name: 'Facility hazard exposure (FIRMS+storms) - model estimate', color: '#dc2626', kind: 'hazard', on: true },
  { id: 'local-caregap', group: 'caregap', name: 'Access-gap cells (Nepal + SSA)', color: '#ffb000', kind: 'gap', on: false, band: 'access' },
  { id: 'local-overture-healthcare', group: 'caregap', name: 'Global health POIs (Overture)', color: '#22c55e', kind: 'facility', on: true },
  { id: 'local-caregap-pop', group: 'caregap', name: 'Population-weighted gaps (global)', color: '#ff6a00', kind: 'population', on: false, band: 'access' },
  { id: 'local-caregap-traveltime', group: 'caregap', name: 'Travel-time gaps (global)', color: '#9b59ff', kind: 'travel', on: false, band: 'access' },
  { id: 'local-caregap-dam-downstream', group: 'caregap', name: 'Dam-downstream exposure (global)', color: '#0d9488', kind: 'water', on: false },
  { id: 'local-caregap-netctx', group: 'caregap', name: 'Network context - cities', color: '#2563eb', kind: 'network', on: false },
  { id: 'local-caregap-fac-netctx', group: 'caregap', name: 'Facility network context (global)', color: '#7c3aed', kind: 'network', on: false },
  { id: 'local-caregap-ind-overture', group: 'caregap', name: 'Care gap - India (Overture)', color: '#a855f7', kind: 'gap', on: false, band: 'access' },
  { id: 'local-dams', group: 'ground', name: 'Dams (USACE/OSM)', color: '#0088ff', kind: 'water', on: false },
  { id: 'local-datacenters', group: 'ground', name: 'Datacenters (OSM)', color: '#00ffff', kind: 'network', on: false },
  { id: 'local-antarctic-censored', group: 'ground', name: 'Antarctic imagery-gap dossier', color: '#38bdf8', kind: 'censor', on: false },
];

/* Live layers - every dynamic id of the Cesium catalog (src/data/layerState.js),
 * reading the same endpoints the old app reads. `cesium` names the original id. */
const LIVE = [
  { id: 'harmandir-3d', cesium: 'none (new)', group: 'caregap', gold: true, name: 'Sri Harmandir Sahib (3D) - gold landmark', color: '#ffc83d', kind: 'harmandir', live: true, feed: 'harmandir', on: true },
  { id: 'live-earthquakes', cesium: 'earthquakes', group: 'hazard', name: 'Earthquakes - USGS past day (size = magnitude)', color: '#f472b6', kind: 'hazard-quake', live: true, feed: 'earthquakes', refreshSec: 60, on: true },
  { id: 'live-fires', cesium: 'local-firms', group: 'hazard', name: 'Active fires - NASA FIRMS (sampled for display)', color: '#f97316', kind: 'flame', live: true, feed: 'fires', refreshSec: 1800, on: true },
  { id: 'live-perimeters', cesium: 'fire-perimeters', group: 'hazard', name: 'Fire perimeters - WFIGS/NIFC (US polygons)', color: '#ef4444', kind: 'hazard-fire', live: true, feed: 'perimeters', refreshSec: 1800, on: false },
  { id: 'gdacs-alerts', cesium: 'caregap-storms:gdacs', group: 'hazard', name: 'Disaster alerts - GDACS (quakes, cyclones, floods, volcanoes, drought, wildfire)', color: '#f97316', kind: 'gdacs', live: true, feed: 'gdacs', refreshSec: 900, on: true },
  { id: 'live-cyclones', cesium: 'weather-cyclones', group: 'hazard', name: 'Cyclones - NOAA NHC (track + cone)', color: '#fbbf24', kind: 'hazard-cyclone', live: true, feed: 'cyclones', refreshSec: 900, on: false },
  { id: 'live-wind', cesium: 'wind', group: 'hazard', name: 'Wind - GFS 10 m arrows', color: '#7dd3fc', kind: 'wind', live: true, feed: 'wind', refreshSec: 10800, on: false },
  { id: 'live-wind-lines', cesium: 'wind', group: 'hazard', name: 'Wind - GFS 10 m streamlines', color: '#93c5fd', kind: 'lines', live: true, feed: 'windlines', refreshSec: 10800, on: false },
  { id: 'blackout-planes', cesium: 'none (new)', group: 'air', gold: true, name: 'Blackout areas - plane coverage (power: ORNL ODIN, US only · internet: IODA, country level · elsewhere Not reported)', color: '#7c3aed', kind: 'blackout', live: true, feed: 'blackout', refreshSec: 60, on: false },
  { id: 'nav-quality', cesium: 'caregap navigation quality', group: 'air', gold: true, name: 'GPS jamming context - aircraft navigation quality, worldwide (ADS-B NACp, adsb.lol)', color: '#ff7a00', kind: 'navq', live: true, feed: 'navquality', refreshSec: 60, on: false },
  { id: 'live-flights', cesium: 'flights', group: 'air', name: 'Aircraft - OpenSky, live', color: '#7dd3fc', kind: 'aircraft', live: true, feed: 'flights', refreshSec: 45, on: false },
  { id: 'local-adsb', cesium: 'local-adsb', group: 'air', name: 'Local ADS-B receivers (needs LOCAL_RECEIVER_FEEDS)', color: '#e879f9', kind: 'aircraft', live: true, feed: 'localadsb', refreshSec: 10, on: false },
  { id: 'live-military', cesium: 'military', group: 'air', name: 'Military aircraft - ADS-B, live', color: '#a3a36b', kind: 'aircraft-mil', live: true, feed: 'military', refreshSec: 30, on: false },
  { id: 'live-awareness', cesium: 'military-awareness', group: 'air', name: 'Military awareness - density of military ADS-B (derived)', color: '#d97706', kind: 'heat', live: true, feed: 'awareness', refreshSec: 60, on: false },
  { id: 'live-vessels', cesium: 'ais-live-vessels', group: 'air', name: 'Ships - AIS live', color: '#22d3ee', kind: 'vessel', live: true, feed: 'vessels', refreshSec: 120, on: false },
  { id: 'live-satellites', cesium: 'satellites', group: 'air', name: 'Satellites & GNSS - CelesTrak core catalog (moving)', color: '#e2e8f0', kind: 'satellite', live: true, feed: 'satellites', refreshSec: 7200, on: false },
  /* The gold CareGap panel's second satellite menu ("🛰️ Global Satellites"
   * tab of Live Golden-Hour Triage). Cesium keeps the triage tray closed on
   * open, so this starts off. */
  { id: 'live-gurdwaras', cesium: 'none (new)', group: 'caregap', gold: true, name: 'Gurdwaras - langar (OpenStreetMap, in view, zoom 7+)', color: '#ffb703', kind: 'gurdwara', live: true, feed: 'gurdwaras', on: true },
  { id: 'caregap-global-satellites', cesium: 'caregap-triage:sat', group: 'caregap', gold: true, name: '🛰️ Global Satellites - Golden-Hour Triage (N2YO overhead per site)', color: '#a855f7', kind: 'globalsat', live: true, feed: 'globalSatellites', refreshSec: 3600, on: false },
  { id: 'live-starlink', cesium: 'satellites', group: 'air', name: 'Starlink - dense catalog (points only)', color: '#54697f', kind: 'dots', live: true, feed: 'starlink', refreshSec: 7200, on: false },
  { id: 'live-orbits', cesium: 'satellites', group: 'air', name: 'Satellite orbits - stations + GNSS ground tracks', color: '#c7d2fe', kind: 'lines', live: true, feed: 'orbits', refreshSec: 600, on: false },
  { id: 'live-disaster-eo', group: 'air', name: 'Disaster EO satellites - ground footprints (curated)', color: '#7dd3fc', kind: 'satellite', live: true, feed: 'disasterEo', refreshSec: 7200, on: false },
  { id: 'live-launches', cesium: 'rocket-launches', group: 'air', name: 'Rocket launches - Space Devs', color: '#c084fc', kind: 'launch', live: true, feed: 'launches', refreshSec: 21600, on: false },
  { id: 'live-transit', cesium: 'transit', group: 'ground', name: 'Transit vehicles - GTFS-rt live vehicle numbers (53 cities)', color: '#34d399', kind: 'transit', live: true, feed: 'transit', refreshSec: 15, on: true },
  { id: 'live-bikeshare', cesium: 'bikeshare', group: 'ground', name: 'Bikeshare stations - GBFS', color: '#a3e635', kind: 'bike', live: true, feed: 'bikeshare', refreshSec: 300, on: false },
  { id: 'live-traffic', cesium: 'traffic', group: 'ground', name: 'Traffic - live TomTom flow, cars & road closures', color: '#fb7185', kind: 'lines', live: true, feed: 'traffic', on: true },
  { id: 'live-cctv', cesium: 'cctv', group: 'ground', name: 'Street cameras - public CCTV (live map feeds & click)', color: '#38bdf8', kind: 'cctv', live: true, feed: 'cctv', refreshSec: 600, on: true },
  { id: 'live-radio', cesium: 'radio', group: 'ground', name: 'Radio stations - live directory (play on click)', color: '#fda4af', kind: 'radio', live: true, feed: 'radio', refreshSec: 86400, on: false },
  { id: 'live-alpr', cesium: 'alpr-cameras', group: 'ground', name: 'Licence plate readers (ALPR) - US & CA', color: '#facc15', kind: 'alpr', live: true, feed: 'alpr', on: true },
  { id: 'live-installations', cesium: 'military-installations', group: 'ground', name: 'Military installations - Overpass / mapped landuse', color: '#67e8f9', kind: 'install', live: true, feed: 'installations', refreshSec: 3600, on: false },
  { id: 'submarine-cables', cesium: 'telegeography-submarine-cables', group: 'ground', name: 'Submarine cables - TeleGeography', color: '#2dd4bf', kind: 'cables', live: true, on: false },
  { id: 'cable-landings', cesium: 'telegeography-submarine-cables', group: 'ground', name: 'Cable landing points', color: '#5eead4', kind: 'cables-points', live: true, on: false },
  { id: 'weather-radar', cesium: 'weather-radar', group: 'imagery', name: 'Weather radar - CONUS (time slider)', color: '#60a5fa', kind: 'raster', live: true, feed: 'radar', refreshSec: 300, on: false },
  { id: 'weather-satellite', cesium: 'weather-satellite', group: 'imagery', name: 'Weather satellite IR - global (time slider)', color: '#818cf8', kind: 'raster', live: true, feed: 'satellite-imagery', refreshSec: 600, on: false },
  { id: 'weather-lightning', cesium: 'weather-lightning', group: 'imagery', name: 'Lightning density (time slider)', color: '#fde047', kind: 'raster', live: true, feed: 'lightning', refreshSec: 300, on: false },
  { id: 'recent-imagery', cesium: 'recent-imagery', group: 'imagery', name: 'Recent imagery - MODIS Terra true colour (daily)', color: '#a5b4fc', kind: 'raster', live: true, feed: 'gibs', gibs: 'MODIS', on: false },
  { id: 'recent-hls-s30', cesium: 'recent-imagery', group: 'imagery', name: 'Recent imagery - HLS S30 Sentinel-2 (30 m)', color: '#a5b4fc', kind: 'raster', live: true, feed: 'gibs', gibs: 'S30', on: false },
  { id: 'recent-hls-l30', cesium: 'recent-imagery', group: 'imagery', name: 'Recent imagery - HLS L30 Landsat 8/9 (30 m)', color: '#a5b4fc', kind: 'raster', live: true, feed: 'gibs', gibs: 'L30', on: false },
  { id: 'recent-viirs', cesium: 'recent-imagery', group: 'imagery', name: 'Recent imagery - VIIRS NOAA-21 daily overview', color: '#a5b4fc', kind: 'raster', live: true, feed: 'gibs', gibs: 'VIIRS', on: false },
  { id: 'recent-modis-flood', cesium: 'recent-imagery', group: 'imagery', name: 'Flood classification - MODIS 1-day', color: '#38bdf8', kind: 'raster', live: true, feed: 'gibs', gibs: 'MODIS_FLOOD', on: false },
  { id: 'live-bhote', cesium: 'bhote-koshi-2026', group: 'events', name: 'Bhote Koshi 2026 flood - event record + post-event image', color: '#ffd166', kind: 'bhote', live: true, feed: 'bhote', on: false },
  { id: 'live-bhote-locator', cesium: 'bhote-koshi-locator', group: 'events', name: 'Bhote Koshi locator - river path + places', color: '#fbbf24', kind: 'bhote', live: true, feed: 'bhotelocator', on: false },
  { id: 'needs-mapillary', cesium: 'street-level', group: 'imagery', name: 'Street-level photos - Mapillary (needs token)', color: '#64748b', kind: 'keyed', live: true, on: false },
];
const GROUPS = [
  ['caregap', 'CareGap'], ['hazard', 'Hazards & weather'], ['air', 'Air, sea & space'],
  ['ground', 'Ground & infrastructure'], ['imagery', 'Imagery'], ['events', 'Events'],
];

/* GIBS products, mirroring src/layers/recentImagery/model.js PRODUCTS. */
const GIBS = {
  MODIS: { layer: 'MODIS_Terra_CorrectedReflectance_TrueColor', level: 9, fmt: 'jpeg', lagDays: 0 },
  S30: { layer: 'HLS_S30_Nadir_BRDF_Adjusted_Reflectance', level: 12, fmt: 'png', lagDays: 3 },
  L30: { layer: 'HLS_L30_Nadir_BRDF_Adjusted_Reflectance', level: 12, fmt: 'png', lagDays: 3 },
  VIIRS: { layer: 'VIIRS_NOAA21_CorrectedReflectance_TrueColor', level: 9, fmt: 'jpg', lagDays: 1 },
  MODIS_FLOOD: { layer: 'MODIS_Combined_Flood_1-Day', level: 9, fmt: 'png', lagDays: 1 },
};

/* Access bands and hazard risk colours from src/caregap/layerMarkerGlyph.js. */
const ACCESS_BAND_COLORS = { served: '#3fb950', limited: '#d29922', gap: '#f0883e', desert: '#f85149' };
const bandColor = ['match', ['downcase', ['to-string', ['coalesce', ['get', 'access_band'], '']]],
  'served', ACCESS_BAND_COLORS.served, 'limited', ACCESS_BAND_COLORS.limited, 'gap', ACCESS_BAND_COLORS.gap,
  'desert', ACCESS_BAND_COLORS.desert, 'rgba(0,0,0,0)'];
const riskColor = ['case',
  ['==', ['downcase', ['to-string', ['coalesce', ['get', 'risk_band'], '']]], 'high'], '#ff3b30',
  ['==', ['downcase', ['to-string', ['coalesce', ['get', 'risk_band'], '']]], 'medium'], '#ff7a00',
  ['all', ['==', ['downcase', ['to-string', ['coalesce', ['get', 'risk_band'], '']]], 'low'], ['<', ['to-number', ['coalesce', ['get', 'severity'], 1]], 0.08]], '#8bc34a',
  ['==', ['downcase', ['to-string', ['coalesce', ['get', 'risk_band'], '']]], 'low'], '#ffb300',
  'rgba(0,0,0,0)'];

/* style-layer id -> panel layer id, for click cards on layers that are not
 * named <id>-icons / <id>-clusters (lines, polygons, vector tiles). */
const pickLayers = new Map();
window.__pickLayers = pickLayers;

/* Chip colours from src/data/markerClusters.js chipHeat(). */
const CHIP_STEPS = [[0, '#689660'], [8, '#5c9450'], [18, '#b09232'], [40, '#ba642c'], [110, '#aa3e2c']];
const chipCount = ['coalesce', ['get', 'point_count'], 1];
const chipColor = ['step', chipCount, CHIP_STEPS[0][1]];
for (let i = 1; i < CHIP_STEPS.length; i++) chipColor.push(CHIP_STEPS[i][0], CHIP_STEPS[i][1]);
/* Cluster chips scale with zoom only. Nesting a step-per-feature expression
 * inside a multiplication silently produced no discs at all, so this stays a
 * plain zoom interpolation - the count is written on the chip instead. */
const chipRadius = ['interpolate', ['linear'], ['zoom'], 0.9, 7, 3, 9, 6, 12, 9, 15, 12, 18, 16, 22];

function hazardKind(props) {
  const h = String(props.hazard || props.hazard_type || props.type || '').toLowerCase();
  if (/earthquake|quake|seismic|tremor/.test(h)) return 'hazard-quake';
  if (/flood|surge|rain|inundat/.test(h)) return 'hazard-flood';
  if (/wildfire|fire|flame|burn|forest/.test(h)) return 'hazard-fire';
  if (/cyclone|hurricane|typhoon|storm|wind/.test(h)) return 'hazard-cyclone';
  return 'hazard';
}

function featurePoint(feature) {
  const g = feature?.geometry;
  const ring = g?.type === 'Point' ? [g.coordinates]
    : g?.type === 'LineString' ? g.coordinates
    : g?.type === 'Polygon' ? g.coordinates?.[0]
    : g?.type === 'MultiPolygon' ? g.coordinates?.[0]?.[0] : null;
  const pts = (ring || []).filter((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]));
  if (!pts.length) return null;
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

function withTimeout(promise, ms = 12000, msg = 'timed out') {
  let timer = 0;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(msg)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

function parseGeojsonLines(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip malformed line */ }
  }
  return out;
}

async function parseGeojsonLinesAsync(text, kind) {
  const features = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (i > 0 && i % 1500 === 0) await nextFrame();
    const line = lines[i];
    if (!line.trim()) continue;
    let f;
    try { f = JSON.parse(line); } catch { continue; }
    const pt = featurePoint(f);
    if (!pt) continue;
    f.geometry = { type: 'Point', coordinates: pt };
    f.properties = f.properties || {};
    f.properties._icon = kind === 'hazard' ? hazardKind(f.properties) : kind;
    features.push(f);
  }
  return features;
}

let geojsonWorkerInst = null;
let geojsonWorkerDisabled = false;
let geojsonWorkerReqId = 0;
const geojsonWorkerPending = new Map();

function getGeojsonWorker() {
  if (geojsonWorkerDisabled || typeof Worker === 'undefined') return null;
  if (geojsonWorkerInst) return geojsonWorkerInst;
  try {
    const w = new Worker(new URL('./geojson-worker.js', import.meta.url));
    w.onmessage = (e) => {
      const { id, count, blobUrl, compactIndex, error } = e.data || {};
      const entry = geojsonWorkerPending.get(id);
      if (!entry) return;
      geojsonWorkerPending.delete(id);
      if (error) entry.reject(new Error(error));
      else entry.resolve({ count, blobUrl, compactIndex });
    };
    w.onerror = () => {
      geojsonWorkerDisabled = true;
      geojsonWorkerInst = null;
      for (const [, entry] of geojsonWorkerPending) entry.reject(new Error('worker error'));
      geojsonWorkerPending.clear();
    };
    geojsonWorkerInst = w;
    return w;
  } catch {
    geojsonWorkerDisabled = true;
    return null;
  }
}

async function parseGeojsonWorker({ url, text, kind, needPoints = false }) {
  const w = getGeojsonWorker();
  if (w) {
    try {
      return await new Promise((resolve, reject) => {
        const id = ++geojsonWorkerReqId;
        geojsonWorkerPending.set(id, { resolve, reject });
        const absUrl = typeof url === 'string' ? new URL(url, location.href).href : url;
        w.postMessage({ id, url: absUrl, text, kind, needPoints });
      });
    } catch {
      /* fall back to chunked main-thread parser below */
    }
  }
  let raw = text;
  if (typeof raw !== 'string') {
    raw = await prefetchLayerText(url);
    prefetchCache.delete(url);
  }
  const features = await parseGeojsonLinesAsync(raw, kind);
  const blobUrl = URL.createObjectURL(new Blob([JSON.stringify({ type: 'FeatureCollection', features })], { type: 'application/json' }));
  const compactIndex = needPoints
    ? features.map((f) => {
        const c = f.geometry.coordinates;
        const p = f.properties || {};
        return [c[0], c[1], fpName(p), fpKind(p)];
      })
    : null;
  return { count: features.length, blobUrl, compactIndex };
}

async function sprite(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

/* Integer only: a fractional pixelRatio rounds the sprite rect to zero and
 * the icon silently never draws in this maplibre build. */
function iconPixelRatio(img) {
  return Math.max(1, Math.round(img.naturalHeight / 140));
}

const loaded = new Map();
const stats = {};
window.__layerStats = stats;

/* The manifest is a build artifact and the served root varies: the app's
 * preview server mounts the project root (manifest at /dist/maplibre/), while
 * a plain `vite preview` serves dist/ itself (manifest at /maplibre/). Try
 * both and keep the base the winner came from, so every asset path in the
 * manifest resolves against the same directory. A missing manifest returns the
 * app's HTML shell with a 200, so the body is sniffed for JSON rather than
 * trusting the status code. */
let manifest;
let manifestBase = './';
for (const candidate of ['./maplibre/manifest.json', './dist/maplibre/manifest.json']) {
  try {
    const res = await fetch(candidate + '?t=' + Date.now());
    if (!res.ok) continue;
    const body = await res.text();
    if (!body.trimStart().startsWith('{')) continue;
    manifest = JSON.parse(body);
    /* Asset paths inside the manifest are relative to the ROOT that holds
     * maplibre/ (e.g. "assets/foo.geojsonl"), not to the manifest's folder. */
    manifestBase = candidate.replace(/maplibre\/manifest\.json.*$/, '');
    break;
  } catch (e) { /* try the next candidate */ }
}
if (!manifest) {
  fatal('manifest failed to load: not found at /maplibre/manifest.json or /dist/maplibre/manifest.json\n(run `npm run build`)');
  throw new Error('manifest not found');
}

/* Resolve a manifest-relative asset path against the manifest's own folder. */
const assetUrl = (path) => manifestBase + path;

/* Eagerly decode approved 3D icon sprites in parallel before map.on('load'). */
const preloadedArt = Object.entries(manifest.art || {}).map(([kind, file]) =>
  sprite(assetUrl(file)).then((img) => ({ kind, img })).catch((e) => { console.error('icon', kind, e.message); return null; })
);

/* The cover is on screen while the map is still loading, and the map takes a
 * while on a small GPU. Wire Enter NOW so an early click is never swallowed:
 * it is remembered and honoured the moment the globe is ready. */
let pendingEnter = false;
let enterHandler = null;
const coverEnterButton = document.querySelector('.gev-enter');
coverEnterButton?.addEventListener('click', () => {
  if (enterHandler) { enterHandler(); return; }
  pendingEnter = true;
  coverEnterButton.disabled = true;
  coverEnterButton.textContent = 'Preparing live globe...';
  const status = document.querySelector('.gev-loading');
  if (status) { status.hidden = false; status.textContent = 'Loading the 3D world and live layers'; }
});

// The cover's rotating preview globe uses the same Blue Marble as the app.
try {
  document.querySelector('.gev-globe-texture')?.style.setProperty('--gev-marble-preview', `url("${assetUrl(manifest.textures.marble)}")`);
} catch { /* cover absent */ }

let dawn = null;

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    glyphs: manifest.glyphs,
    projection: { type: 'globe' },
    sources: {
      imagery: {
        type: 'raster',
        tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        /* Measured, not guessed: Esri World_Imagery still returns real tiles
         * at z17 and z18 (Tokyo 21/18 KB, Amritsar 17/5 KB), and from z19 up
         * it returns the same 2521-byte "no imagery here" placeholder for
         * every tile. A maxzoom of 16 therefore threw away two usable levels
         * and made deep zoom a 64x magnification of a single texel - the flat
         * map read as "the tiles disappeared". 18 is the last real level, so
         * MapLibre stops requesting there and overzooms the sharp tiles
         * instead of drawing the placeholder. */
        tileSize: 256, maxzoom: 18, attribution: 'Esri World Imagery',
      },
      /* Low-zoom copy of the same imagery, always resident: while the sharp
       * tiles for a new view are still loading (spin, zoom, fly) this is drawn
       * underneath instead of the black page, so the globe never goes blank. */
      'imagery-low': {
        type: 'raster',
        tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256, maxzoom: 3,
      },
      roads: { type: 'vector', url: manifest.roads, attribution: '© OpenStreetMap contributors' },
    },
    layers: [
      { id: 'transparent-base', type: 'background', paint: { 'background-color': 'rgba(0,0,0,0)' } },
      { id: 'imagery-low', type: 'raster', source: 'imagery-low', paint: { 'raster-fade-duration': 0 } },
      { id: 'imagery', type: 'raster', source: 'imagery', paint: { 'raster-fade-duration': 180 } },
      /* Anchors (invisible): overlay rasters/heatmaps go under roads, labels and every marker; area fills go under labels and markers. */
      { id: 'gev-raster-anchor', type: 'background', layout: { visibility: 'none' }, paint: { 'background-color': 'rgba(0,0,0,0)' } },
      { id: 'road-minor', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'minor', 'residential', 'service']]],
        paint: { 'line-color': '#e2e8f0', 'line-opacity': 0.85, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 12, 2.0, 15, 3.4] } },
      { id: 'road-primary', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]],
        paint: { 'line-color': '#fef3c7', 'line-opacity': 0.92, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.4, 12, 3.2, 15, 5.2] } },
      { id: 'road-trunk', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['trunk', 'trunk_link']]],
        paint: { 'line-color': '#fde047', 'line-opacity': 0.95, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.8, 12, 4.0, 15, 6.4] } },
      { id: 'road-motorway', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'motorway_link']]],
        paint: { 'line-color': '#fb923c', 'line-opacity': 0.98, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.2, 12, 4.8, 15, 7.6] } },
      { id: 'gev-fill-anchor', type: 'background', layout: { visibility: 'none' }, paint: { 'background-color': 'rgba(0,0,0,0)' } },
      { id: 'state-borders', type: 'line', source: 'roads', 'source-layer': 'boundary', minzoom: 3.5,
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': '#cbd5e1', 'line-opacity': 0.45, 'line-dasharray': [3, 2],
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.5, 0.5, 8, 1.1] } },
      { id: 'country-borders-casing', type: 'line', source: 'roads', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': '#050a12', 'line-opacity': 0.85,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.2, 5, 3.2, 10, 4.4] } },
      { id: 'country-borders', type: 'line', source: 'roads', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': '#ffd98a', 'line-opacity': 0.9,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.0, 5, 1.6, 10, 2.4] } },
      { id: 'road-labels', type: 'symbol', source: 'roads', 'source-layer': 'transportation_name', minzoom: 11,
        layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-padding': 4 },
        paint: { 'text-color': '#eef4fa', 'text-halo-color': '#0b1420', 'text-halo-width': 1.4 } },
      { id: 'country-labels', type: 'symbol', source: 'roads', 'source-layer': 'place',
        filter: ['==', ['get', 'class'], 'country'], minzoom: 1, maxzoom: 8.5,
        layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 4, 14, 7, 17], 'text-font': ['Noto Sans Regular'], 'text-padding': 8, 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 },
        paint: { 'text-color': '#fff3cc', 'text-halo-color': '#050a12', 'text-halo-width': 2.2, 'text-opacity': 0.96 } },
      { id: 'state-labels', type: 'symbol', source: 'roads', 'source-layer': 'place',
        filter: ['==', ['get', 'class'], 'state'], minzoom: 4, maxzoom: 9,
        layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 8, 13], 'text-font': ['Noto Sans Regular'], 'text-padding': 6, 'text-transform': 'uppercase', 'text-letter-spacing': 0.08 },
        paint: { 'text-color': '#dbeafe', 'text-halo-color': '#050a12', 'text-halo-width': 1.8, 'text-opacity': 0.85 } },
      { id: 'place-labels', type: 'symbol', source: 'roads', 'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]], minzoom: 4,
        layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 9, 15], 'text-font': ['Noto Sans Regular'], 'text-padding': 5, 'text-transform': 'uppercase' },
        paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b1420', 'text-halo-width': 1.6, 'text-opacity': 0.92 } },
    ],
  },
  center: [-40, 25],
  zoom: 2.4,
  /* MapLibre's globe projection defaults to minZoom -2, and below zoom 0 the
   * globe transform is invalid: point geometry (city dots, cluster badges,
   * the approved 3D art) is projected into the sea and, on this GPU, the
   * renderer can die outright. Clamp at 0 so the globe stays a globe. */
  minZoom: 0.9,
  maxZoom: 22,
  maxPitch: 85,
  /* Crisp HiDPI rendering with zero-blur motion performance tuning:
   * native DPR up to 2x with MSAA, cancel intermediate zoom tile floods,
   * bound tile cache and parallel image decodes so zooms never hang. */
  antialias: true,
  pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
  fadeDuration: 0,
  maxTileCacheSize: 240,
  cancelPendingTileRequestsWhileZooming: false,
  maxParallelImageRequests: 6,
  refreshExpiredTiles: false,
});
try {
  map.scrollZoom?.setWheelZoomRate?.(1 / 320);
  map.scrollZoom?.setZoomRate?.(1 / 95);
} catch { /* ignore if scrollZoom unavailable */ }
window.__map = map;
/* "Enable every layer" used to add each imagery overlay ON TOP of every
 * marker, so the daily MODIS/VIIRS mosaics (black where no swath or at night,
 * white cloud) and the IR cloud strips buried the map. Any overlay added
 * without an explicit position now goes under the anchors above. */
{
  const addSourceRaw = map.addSource.bind(map);
  map.addSource = (id, spec) => {
    if (spec && spec.type === 'geojson') {
      if (spec.cluster === true) {
        if (spec.maxzoom === undefined) spec.maxzoom = 12;
        if (spec.tolerance === undefined) spec.tolerance = 3.5;
      } else {
        if (spec.tolerance === undefined) spec.tolerance = 0.375;
        if (spec.buffer === undefined) spec.buffer = 128;
        if (spec.maxzoom === undefined) spec.maxzoom = 16;
      }
    }
    return addSourceRaw(id, spec);
  };
  const addLayerRaw = map.addLayer.bind(map);
  map.addLayer = (layer, beforeId) => {
    if (beforeId === undefined && layer && typeof layer === 'object') {
      if ((layer.type === 'raster' || layer.type === 'heatmap') && map.getLayer('gev-raster-anchor')) beforeId = 'gev-raster-anchor';
      else if (layer.type === 'fill' && map.getLayer('gev-fill-anchor')) beforeId = 'gev-fill-anchor';
    }
    return addLayerRaw(layer, beforeId);
  };
}

/* The layers panel covers the right edge. Pad the map by its width so the
 * globe sits in the middle of what the visitor can actually see rather than
 * half-hidden behind the panel. */
const centreForPanel = () => {
  const panel = document.getElementById('panel');
  const rect = panel ? panel.getBoundingClientRect() : { width: 0, height: 0 };
  /* On a narrow screen the panel is a bottom sheet: pad the bottom instead. */
  const narrow = window.innerWidth <= 640;
  const pad = narrow
    ? { top: 0, bottom: Math.min(Math.round(rect.height), Math.round(window.innerHeight * 0.5)), left: 0, right: 0 }
    : { top: 0, bottom: 0, left: 0, right: rect.width > 200 ? Math.round(rect.width) : 0 };
  try { map.setPadding(pad); } catch { /* not ready */ }
};
document.querySelector('#panel h1')?.addEventListener('click', () => {
  if (window.innerWidth > 640) return;
  document.getElementById('panel').classList.toggle('folded');
  setTimeout(centreForPanel, 50);
});
centreForPanel();
window.addEventListener('resize', centreForPanel);
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.on('error', (e) => console.error('[maplibre]', (e && e.error && e.error.message) || e));

/* ------------------------------------------------------------------ */
/* Hybrid 3D: photoreal tiles under the map's symbols.                  */
/* ------------------------------------------------------------------ */
let photoreal = null;
let mode = '2d'; // auto | 3d | 2d
let photorealOn = false;

/* The 3D tiles renderer is created on first use, not at map load, and never
 * while the map is hidden (the dawn owns the screen then). */
function ensurePhotoreal() {
  if (photoreal) return photoreal;
  const el = document.getElementById('photoreal');
  if (!el || map.getContainer().style.visibility === 'hidden') return null;
  try {
    const q3 = new URLSearchParams(location.search);
    photoreal = initPhotoreal(el, PHOTO_KEY, { fov: 36.87, cacheMB: Number(q3.get('cache3d')) || 112 });
    photoreal.setEnabled(false);
    syncPhotorealCamera();
  } catch (e) {
    console.error('[photoreal]', e);
    photoreal = null;
  }
  return photoreal;
}

/* Camera distance to the ground point in metres (the photoreal camera uses
 * exactly this). z10 is about 82 km, z13.2 about 9 km, z15 about 2.5 km. */
const EARTH_CIRCUMFERENCE = 40075017;
const EARTH_RADIUS = 6378137;
function cameraDistance() {
  const t = map._camera?.transform;
  if (!t || !t.worldSize) return Infinity;
  const toCenter = (t.cameraToCenterDistance / t.worldSize) * EARTH_CIRCUMFERENCE;
  if (!Number.isFinite(toCenter)) return Infinity;
  /* cameraToCenterDistance reaches the globe centre. Altitude is what
   * the photoreal camera needs, or deep zoom stops near 400 m and the
   * tiles slide off the vector lines. */
  const altitude = toCenter - EARTH_RADIUS;
  if (!Number.isFinite(altitude)) return Infinity;
  return Math.max(8, altitude);
}

function syncPhotorealCamera() {
  if (!photoreal || !photorealOn) return;
  const distance = cameraDistance();
  /* Far above the 3D range there is nothing to show and the tiles loader
   * would chase the planet; the renderer itself also parks above 32 km. */
  if (!Number.isFinite(distance) || distance > 140000) return;
  const center = map.getCenter();
  photoreal.setView(center.lat, center.lng, distance, map.getBearing(), map.getPitch());
  photoreal.renderNow?.();
}

/* When the 3D world is shown. Decided by zoom with hysteresis -
 * it turns on below ON and only turns off above OFF - and it is NOT tied to
 * gestures any more. The old code switched the 3D tiles off on every
 * movestart and back on at moveend (and toggled exactly at one zoom), which
 * is what made the buildings vanish and reappear on every drag or zoom. */
const PHOTOREAL_RANGE = {
  '3d': { on: 11.0, off: 10.6 },   // the "Open the 3D map" view lands at z11.2
  auto: { on: 13.2, off: 12.8 },
};
function applyPhotorealVisibility() {
  const zoom = map.getZoom();
  const range = PHOTOREAL_RANGE[mode] || PHOTOREAL_RANGE.auto;
  const want = mode === '2d' ? false
    : photorealOn === true ? zoom >= range.off
    : zoom >= range.on;
  if (want && !photoreal) ensurePhotoreal();
  if (!photoreal) return;
  if (want === photorealOn) return;
  photorealOn = want;
  const el = document.getElementById('photoreal');
  el.style.transition = 'opacity .6s ease';
  el.style.opacity = want ? '1' : '0';
  /* The raster imagery stays on until the 3D tiles for this view have
   * actually loaded (not just "some tile exists"), then steps aside; it comes
   * back only when the 3D world is switched off. */
  if (!want) {
    imageryHidden = false;
    clearTimeout(paintWatcher);
    showImagery(true);
  } else {
    waitForPhotorealPaint();
  }
  if (want) syncPhotorealCamera();
  photoreal.setEnabled(want);
  for (const b of document.querySelectorAll('.modeBtn')) b.classList.toggle('active', b.dataset.mode === mode);
}
window.__photorealState = () => (photoreal ? { on: photorealOn, imageryHidden, coveredBecause, ...(photoreal.state ? photoreal.state() : {}) } : null);

map.on('move', syncPhotorealCamera);
/* Re-checking during a zoom is safe now that nothing else toggles the 3D
 * world: with hysteresis it flips at most once per crossing. Throttled. */
/* No zoom-event toggles any more: the 3D on/off decision is made only at
 * moveend (and on explicit mode changes), never in the middle of a gesture. */
let gestureMoving = false;
map.on('movestart', () => { gestureMoving = true; });
let imageryHidden = false;
let paintWatcher = 0;
let imageryOpacity = 1;
let fadeTimer = 0;
/* Why the flat map is covering the 3D world right now. 'empty' = the 3D had
 * nothing to draw, 'context' = the WebGL context died. null = the 3D world
 * is on show. */
let coveredBecause = null;
/* Opacity, not visibility: a layer with visibility 'none' stops requesting
 * tiles, so when it came back for a spin it had nothing loaded = black. */
/* The flat raster lives in the MAP canvas, which is ABOVE the 3D canvas, so
 * swapping between them is a hard cover. Cross-fade it instead: a hard
 * switch reads as the 3D world blinking out and in while you zoom. */
function showImagery(on, instant) {
  const to = on ? 1 : 0;
  const from = imageryOpacity;
  cancelAnimationFrame(fadeTimer);
  const apply = (v) => {
    imageryOpacity = v;
    try {
      map.setPaintProperty('imagery', 'raster-opacity', v);
      map.setPaintProperty('imagery-low', 'raster-opacity', v);
    } catch { /* not ready */ }
  };
  if (instant || from === to) { apply(to); harmandirPhotoreal(!on); return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 450);
    apply(from + (to - from) * k);
    if (k < 1) {
      fadeTimer = requestAnimationFrame(step);
    } else {
      fadeTimer = 0;
      harmandirPhotoreal(!on);
    }
  };
  fadeTimer = requestAnimationFrame(step);
}
function waitForPhotorealPaint(opts) {
  if (imageryHidden || !photoreal) return;
  clearTimeout(paintWatcher);
  const startedAt = Date.now();
  const allowStall = !(opts && opts.noStall);
  let lastProgress = -1;
  let lastProgressAt = startedAt;
  const check = () => {
    if (!photoreal || !photorealOn) return;
    const st = photoreal.state ? photoreal.state() : {};
    const prog = st.progress ?? 0;
    if (prog !== lastProgress) { lastProgress = prog; lastProgressAt = Date.now(); }
    const ready = !gestureMoving && photoreal.isReady();
    /* Tile errors can keep the queue from ever reaching 85 % - then the 3D
     * world never comes out at all and the map stays flat for good. If the
     * load has stalled but something IS drawn, show it: a half-loaded 3D
     * beats a flat map that never gives way. */
    /* A stall only counts as "good enough" when the 3D canvas really holds a
     * picture: Google's tileset can finish loading and still paint an empty
     * navy void, and covering the flat map with that is exactly what leaves
     * the map as nothing but street lines. */
    /* A uniform grey sheet is not a city. The tileset reports tiles visible
     * and paints a flat backdrop while the real mesh is still parsing;
     * covering the satellite with that leaves only street lines. */
    const hasPicture = photoreal.hasPicture ? photoreal.hasPicture() : false;
    const stalled = allowStall && hasPicture && !gestureMoving && prog > 0 && st.visible > 0 && Date.now() - lastProgressAt > 8000;
    if ((ready || stalled) && hasPicture) {
      imageryHidden = true;
      coveredBecause = null;
      showImagery(false);
      return;
    }
    if (Date.now() - startedAt < 60000) paintWatcher = setTimeout(check, 350);
  };
  paintWatcher = setTimeout(check, 350);
}

/* Arriving somewhere new (search, fly, a long drag) the 3D tiles there are
 * not loaded yet. Bring the imagery back underneath until they are, instead
 * of showing an empty black ground. */
/* The flat imagery sits in the MAP canvas, i.e. ABOVE the 3D canvas, so
 * re-showing it covers the buildings. The old test was "visible tiles === 0"
 * - but that reads 0 for a moment on EVERY REPLACE refinement (the parent
 * tile is swapped for its children), i.e. exactly while you zoom. So the
 * cover went on mid-zoom and came off again when you stopped: the 3D world
 * blinked out and in. "Empty" now means the 3D has nothing to draw AND
 * nothing on the way - tiles still downloading are the 3D arriving, not the
 * 3D dying. The cover also needs 2.5 s to persist, not 1.5 s. */
let emptySince = 0;
setInterval(() => {
  if (!photoreal || !photorealOn || !photoreal.state) { emptySince = 0; return; }
  const st = photoreal.state();
  /* A lost WebGL context blanks the 3D canvas. Cover it with the flat map
   * so the user gets a map instead of a black hole, and take the cover off
   * as soon as the context is back and there is something to draw. */
  if (st.contextIsLost) {
    emptySince = 0;
    if (coveredBecause !== 'context') {
      coveredBecause = 'context';
      imageryHidden = false;
      showImagery(true);
    }
    return;
  }
  if (coveredBecause === 'context') {
    if (st.visible > 0) {
      coveredBecause = null;
      imageryHidden = true;
      showImagery(false);
    }
    return;
  }
  /* While a gesture is running the 3D keeps rendering; never judge it now. */
  if (gestureMoving) { emptySince = 0; return; }
  /* Waiting for a new piece of ground: waitForPhotorealPaint owns that. */
  if (coveredBecause === 'ground') { emptySince = 0; return; }
  const busy = (st.downloading || 0) > 0 || (st.parsing || 0) > 0 || (st.queued || 0) > 0;
  const empty = st.visible === 0 && !busy;
  if (!empty) {
    emptySince = 0;
    /* It had nothing, now it has: take the cover off again. */
    if (coveredBecause === 'empty' && st.visible > 0) {
      coveredBecause = null;
      imageryHidden = true;
      showImagery(false);
    }
    return;
  }
  if (!emptySince) { emptySince = Date.now(); return; }
  if (Date.now() - emptySince > 2500 && coveredBecause === null) {
    emptySince = 0;
    coveredBecause = 'empty';
    imageryHidden = false;
    showImagery(true);
  }
}, 500);

/* A WebGL context that does not come back means a dead 3D world - and on a
 * shared-memory GPU under load that is exactly what happens. Rebuild the
 * renderer instead of leaving the map flat for good: the tiles are fetched
 * again, and the flat map covers the gap until they are in. */
let contextLostSince = 0;
setInterval(() => {
  if (!photoreal || !photoreal.state) { contextLostSince = 0; return; }
  const st = photoreal.state();
  if (!st.contextIsLost) { contextLostSince = 0; return; }
  if (!contextLostSince) { contextLostSince = Date.now(); return; }
  if (Date.now() - contextLostSince < 8000) return;
  contextLostSince = 0;
  try { photoreal.destroy(); } catch { /* already gone */ }
  photoreal = null;
  photorealOn = false;
  coveredBecause = 'context';
  imageryHidden = false;
  showImagery(true);
  /* Rebuild on the next tick: ensurePhotoreal() makes a fresh renderer and
   * the swap logic takes it from there. */
  setTimeout(() => { applyPhotorealVisibility(); }, 300);
}, 1000);

/* ?debug3d=1 - on-screen state of the 3D world, so a real-GPU session can be
 * read off the screen (temporary diagnostic, off by default). */
if (new URLSearchParams(location.search).get('debug3d') === '1') {
  const box = document.createElement('div');
  box.id = 'debug3d';
  box.style.cssText = 'position:fixed;left:8px;top:40px;z-index:99999;font:11px/1.35 ui-monospace,Consolas,monospace;color:#e8f5e9;background:rgba(0,0,0,.72);border:1px solid #ffd166;border-radius:6px;padding:6px 8px;pointer-events:none;white-space:pre;min-width:210px';
  document.body.append(box);
  let lastFrames = 0, lastT = performance.now();
  setInterval(() => {
    const st = photoreal && photoreal.state ? photoreal.state() : null;
    const now = performance.now();
    const fps = st ? Math.round(((st.frames - lastFrames) * 1000) / (now - lastT)) : 0;
    if (st) lastFrames = st.frames; lastT = now;
    let img = '?';
    try { img = String(map.getPaintProperty('imagery', 'raster-opacity') ?? 1); } catch { /* */ }
    const el = document.getElementById('photoreal');
    box.textContent = [
      'debug3d  ' + new Date().toLocaleTimeString(),
      'mode ' + mode + '  zoom ' + map.getZoom().toFixed(2) + '  dist ' + (cameraDistance() / 1000).toFixed(1) + ' km',
      '3D on ' + photorealOn + '  canvas opacity ' + (el ? el.style.opacity || '1' : '-'),
      'flat imagery ' + (imageryHidden ? 'HIDDEN' : 'SHOWN') + ' (opacity ' + img + ')  moving ' + gestureMoving,
      st ? 'tiles drawn ' + st.visible + '  active ' + st.active + '  cached ' + st.loaded : 'renderer not created',
      st ? 'load ' + Math.round(st.progress * 100) + '%  dl ' + st.downloading + '  parse ' + st.parsing + '  queue ' + st.queued + '  err ' + st.errorTarget : '',
      st ? 'cache ' + st.cacheMB + ' / ' + st.cacheMaxMB + ' MB  gpu ' + st.gpuObjects : '',
      st ? '3D fps ' + fps + '  running ' + st.running + '  ctx lost ' + st.contextLost + (st.contextIsLost ? ' (NOW)' : '') : '',
    ].join('\n');
  }, 250);
}

let clampingFloor = false;
const clampZoomFloor = () => {
  if (clampingFloor || map.getZoom() >= 0.9) return;
  /* Instant and guarded: an animated ease here re-enters on its own moveend
   * and fights the next wheel step, which froze zoom at the floor. */
  clampingFloor = true;
  try { map.setZoom(0.9); } finally { clampingFloor = false; }
};

/* The floor has to hold DURING a gesture, not only once it ends. Measured on
 * this build: a wheel-out run carried zoom to 0.444 while minZoom is 0.9,
 * because moveend clamped it only after the user stopped scrolling. Below
 * zoom 0 the globe transform is degenerate, so every further wheel notch -
 * in OR out - did nothing. That is the "map will not zoom here" report.
 * Correcting on 'zoom' keeps the camera inside the valid range the whole
 * time; the clampingFloor guard makes the nested setZoom a no-op. */
map.on('zoom', clampZoomFloor);

/* No movestart handler for the 3D world: it keeps rendering through drags,
 * zooms and flights. The GPU guard is distance-based instead (the renderer
 * stops pulling tiles above 70 km, and the switch above turns it off), so a
 * long flight still cannot queue the whole planet. */
map.on('moveend', () => { gestureMoving = false; clampZoomFloor(); applyPhotorealVisibility(); });

/* ------------------------------------------------------------------ */
/* Interaction gate: no GeoJSON re-tiling while the camera moves.       */
/* ------------------------------------------------------------------ */
/* Live feeds (satellites every 3 s, aircraft, quakes...) used to call
 * setData in the middle of a spin or zoom; each call re-tiles the source on
 * the worker and re-places every symbol, which is what made icons blink and
 * frames stall. While the camera moves the newest data per source is held
 * and applied once it settles. Paused entirely while the tab is hidden. */
let interacting = false;
let interactStartedAt = 0;
let flushTimer = 0;
const heldData = new Map();
const dataGate = { applied: 0, held: 0, appliedWhileMoving: 0 };
window.__dataGate = dataGate;
const GeoJSONProto = maplibregl.GeoJSONSource && maplibregl.GeoJSONSource.prototype;
const rawSetData = GeoJSONProto ? GeoJSONProto.setData : null;
if (GeoJSONProto && !GeoJSONProto.__gevGated) {
  GeoJSONProto.__gevGated = true;
  GeoJSONProto.setData = function gatedSetData(data, ...rest) {
    // hold during a gesture, but never longer than 8 s (a long fly still updates)
    if (interacting && Date.now() - interactStartedAt < 8000) { heldData.set(this, [data, rest]); dataGate.held++; return this; }
    dataGate.applied++;
    if (map.isMoving()) dataGate.appliedWhileMoving++;
    return rawSetData.call(this, data, ...rest);
  };
}
let flushRaf = 0;
const flushHeldData = () => {
  if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
  const queue = Array.from(heldData.entries());
  heldData.clear();
  const step = () => {
    flushRaf = 0;
    if (interacting || !queue.length) return;
    const [src, [data, rest]] = queue.shift();
    try { dataGate.applied++; rawSetData.call(src, data, ...rest); } catch { /* source removed */ }
    if (queue.length) flushRaf = requestAnimationFrame(step);
  };
  if (queue.length) flushRaf = requestAnimationFrame(step);
};
const nativePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
let drsRaf = 0;
let drsLastTs = 0;
let drsLastHudAt = 0;
let rollingFrameMs = 16.7;
const activeLayerCount = () => Object.values(stats).filter((s) => s && s.enabled).length;
function updateDrsHud(force = false) {
  const now = performance.now();
  if (!force && now - drsLastHudAt < 500) return;
  drsLastHudAt = now;
  const fps = Math.max(1, Math.min(120, Math.round(1000 / Math.max(1, rollingFrameMs))));
  hudDrs.textContent = `${fps} FPS`;
}
function startDrsTracker() {
  if (drsRaf) return;
  drsLastTs = performance.now();
  const tick = (now) => {
    drsRaf = 0;
    const dt = now - drsLastTs;
    drsLastTs = now;
    if (dt > 0 && dt < 250) rollingFrameMs = rollingFrameMs * 0.7 + dt * 0.3;
    updateDrsHud(false);
    if (interacting || map.isMoving()) drsRaf = requestAnimationFrame(tick);
  };
  drsRaf = requestAnimationFrame(tick);
}
updateDrsHud(true);
map.on('movestart', () => {
  interactStartedAt = Date.now();
  interacting = true;
  clearTimeout(flushTimer);
  startDrsTracker();
});
map.on('moveend', () => {
  clearTimeout(flushTimer);
  // a short settle so wheel-zoom steps and inertia count as one gesture
  flushTimer = setTimeout(() => { if (map.isMoving()) return; interacting = false; flushHeldData(); }, 220);
});
let allLoadingActive = false;
const liveTicksPaused = () => document.hidden || allLoadingActive || (interacting && Date.now() - interactStartedAt < 8000);
window.__liveTicksPaused = liveTicksPaused;
window.__drsState = () => ({ fps: Math.round(1000 / Math.max(1, rollingFrameMs)), frameMs: Number(rollingFrameMs.toFixed(1)), pixelRatio: nativePixelRatio, activeLayers: activeLayerCount(), paused: liveTicksPaused() });

/* GPU context loss (driver reset, sleep, too many tabs): say so, and repaint
 * when the browser hands the context back instead of leaving a dead canvas. */
map.on('webglcontextlost', () => {
  if (photoreal) {
    try { photoreal.destroy(); } catch {}
    photoreal = null;
    photorealOn = false;
    mode = '2d';
    imageryHidden = false;
    showImagery(true, true);
  }
  say('Graphics context lost - restoring the globe...', true);
});
map.on('webglcontextrestored', () => {
  for (const b of document.querySelectorAll('.modeBtn')) b.classList.toggle('active', b.dataset.mode === mode);
  say('Globe restored');
  map.triggerRepaint();
  setTimeout(() => say(''), 2500);
});

/* ------------------------------------------------------------------ */
/* Layers                                                              */
/* ------------------------------------------------------------------ */

/* One hard cutoff for every clustered heavy marker layer.
 * Below MARKER_CUTOFF_ZOOM: only colour-coded number circles (clusters and
 * unclustered singletons, which render as a circle labelled "1").
 * At or above the cutoff: only icons — no number circles.
 * Visibility is driven by layer minzoom/maxzoom (MapLibre hides a layer at
 * zoom >= maxzoom, and at zoom < minzoom), so the two never overlap.
 * clusterMaxZoom is cutoff-1 so the source cannot emit clusters past it.
 * Overlap is allowed on chips and icons so nothing blinks mid-zoom. Live
 * setData stays gated while the camera moves. Small layers (satellites,
 * disaster EO, imports, wind, …) stay unclustered and are unchanged. */
function pointIconLayout(image, sizeExpr, extra = {}) {
  return {
    'icon-image': image,
    'icon-allow-overlap': true,
    'icon-ignore-placement': true,
    'icon-padding': 0,
    'icon-size': sizeExpr,
    ...extra,
  };
}
const POINT_ICON_SIZE = ['interpolate', ['linear'], ['zoom'], 0.9, 0.14, 4, 0.19, 8.9, 0.25, 9, 0.25, 13, 0.28, 17, 0.30];
const MARKER_CUTOFF_ZOOM = 9;
const CLUSTER_RADIUS = 68;
const unclusteredFilter = ['!', ['has', 'point_count']];
function addClusterChips(id, sourceId, iconKind = 'facility') {
  /* 3D cluster icons with crisp count badges on top below MARKER_CUTOFF_ZOOM,
   * and unclustered 3D singletons — 2 symbol layers instead of 4 circle+text layers. */
  map.addLayer({
    id: `${id}-clusters`, type: 'symbol', source: sourceId,
    maxzoom: MARKER_CUTOFF_ZOOM, filter: ['has', 'point_count'],
    layout: {
      'icon-image': iconKind,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 0.9, 0.19, 4, 0.24, 8.9, 0.28],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-padding': 2,
      'text-field': ['to-string', ['get', 'point_count_abbreviated']],
      'text-font': ['Noto Sans Regular'],
      'text-anchor': 'bottom',
      'text-offset': [0, -1.25],
      'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 6, 12, 8.9, 13],
      'text-allow-overlap': true,
      'text-ignore-placement': true,
      'symbol-sort-key': ['*', -1, ['get', 'point_count']],
    },
    paint: {
      'text-color': '#fff6d6',
      'text-halo-color': '#070c14',
      'text-halo-width': 2.0,
    },
  });
  map.addLayer({
    id: `${id}-singles`, type: 'symbol', source: sourceId,
    maxzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter,
    layout: {
      'icon-image': ['coalesce', ['get', '_icon'], iconKind],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 0.9, 0.14, 4, 0.19, 8.9, 0.25],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-padding': 1,
    },
  });
  pickLayers.set(`${id}-singles`, id);
  return [`${id}-clusters`, `${id}-singles`];
}
let clusterClickConsumed = false;
function zoomToCluster(e) {
  clusterClickConsumed = false;
  const layers = (map.getStyle()?.layers || [])
    .map((l) => l.id)
    .filter((id) => id.endsWith('-clusters') && map.getLayer(id)
      && map.getLayoutProperty(id, 'visibility') !== 'none');
  if (!layers.length) return false;
  const hits = map.queryRenderedFeatures(e.point, { layers });
  const hit = hits.find((h) => h.properties?.cluster_id != null);
  if (!hit) return false;
  const src = map.getSource(hit.source);
  const cid = hit.properties.cluster_id;
  const fallback = Math.max(MARKER_CUTOFF_ZOOM, Math.min(map.getMaxZoom(), map.getZoom() + 2));
  const go = (zoom) => {
    const coords = hit.geometry?.coordinates;
    if (!coords) return;
    map.easeTo({ center: coords, zoom: Math.max(zoom ?? fallback, MARKER_CUTOFF_ZOOM), duration: 450 });
  };
  if (!src?.getClusterExpansionZoom) { go(fallback); clusterClickConsumed = true; setTimeout(() => { clusterClickConsumed = false; }, 0); return true; }
  try {
    const r = src.getClusterExpansionZoom(cid);
    if (r && typeof r.then === 'function') r.then(go).catch(() => go(fallback));
    else src.getClusterExpansionZoom(cid, (err, z) => go(err ? fallback : z));
  } catch {
    go(fallback);
  }
  clusterClickConsumed = true;
  setTimeout(() => { clusterClickConsumed = false; }, 0);
  return true;
}

function addPointLayers(def, sourceId, { iconLayer = true, labelField = true } = {}) {
  addClusterChips(def.id, sourceId, def.kind);
  /* Severity encoding the Cesium markers carry: access band (served /
   * limited / gap / desert) or hazard risk band, as a disc under the art.
   * These sit with the icons, never below the cutoff with the number chips. */
  if (def.band === 'access' || def.kind === 'hazard') {
    map.addLayer({
      id: `${def.id}-band`, type: 'circle', source: sourceId,
      minzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter,
      paint: { 'circle-color': def.kind === 'hazard' ? riskColor : bandColor, 'circle-opacity': 0.78,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0.9, 2.2, 4, 4, 8, 7, 12, 11],
        'circle-stroke-width': 0.6, 'circle-stroke-color': '#1a1206' },
    });
    pickLayers.set(`${def.id}-band`, def.id);
  }
  if (iconLayer) {
    map.addLayer({
      id: `${def.id}-icons`, type: 'symbol', source: sourceId,
      minzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter,
      layout: pointIconLayout(['get', '_icon'], POINT_ICON_SIZE),
    });
    map.addLayer({
      id: `${def.id}-labels`, type: 'symbol', source: sourceId,
      minzoom: 12.5, filter: unclusteredFilter,
      layout: { 'text-field': labelField ? ['coalesce', ['get', 'name:en'], ['get', 'name'], ''] : '', 'text-size': 10.5,
        'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1.05], 'text-anchor': 'top', 'text-padding': 3, 'text-optional': true },
      paint: { 'text-color': '#f4f8fb', 'text-halo-color': '#0b1420', 'text-halo-width': 1.3 },
    });
  }
}

const parsedLayerCache = new Map();
function prewarmBundledParsed(url, kind, needPoints = false) {
  const key = `${url}::${kind}`;
  if (!parsedLayerCache.has(key)) {
    parsedLayerCache.set(key, parseGeojsonWorker({ url, kind, needPoints }));
  }
  return parsedLayerCache.get(key);
}

async function fetchBlobFeatures(blobUrl) {
  if (!blobUrl) return null;
  const r = await fetch(blobUrl);
  if (!r.ok) return null;
  const fc = await r.json();
  return Array.isArray(fc?.features) ? fc.features : null;
}

async function loadLayer(def) {
  if (loaded.has(def.id)) return;
  if (def.live) return loadLiveLayer(def);
  const entry = manifest.data[def.id];
  if (!entry) { stats[def.id] = { error: 'not in manifest' }; setCount(def, 'not in build'); return; }
  say(`loading ${def.name}…`);
  /* Hazard exposure is refreshed hourly into src/ by the CareGap pipeline; the
   * manifest copy is frozen at build time. Read the refreshed file when this
   * server serves it (read-only), else fall back to the build copy. */
  let url = assetUrl(entry.file);
  let fresh = false;
  if (def.id === 'local-caregap-hazard') {
    const live = await feeds.freshAsset('/src/data/local_data/hospitals/global/caregap-hazard-global.geojsonl');
    if (live) { url = live; fresh = true; }
  }
  const needPoints = FP_HEALTH_IDS.includes(def.id);
  const cacheKey = `${url}::${def.kind}`;
  const res = await (parsedLayerCache.has(cacheKey)
    ? parsedLayerCache.get(cacheKey)
    : parseGeojsonWorker({ url, kind: def.kind, needPoints }));
  parsedLayerCache.delete(cacheKey);
  prefetchCache.delete(url);
  loaded.set(def.id, { count: res.count, blobUrl: res.blobUrl, compactIndex: res.compactIndex });
  if (gpuIconsActive || (gpuThermalEnabled && def.id === 'local-caregap-hazard')) {
    const feats = await fetchBlobFeatures(res.blobUrl).catch(() => null);
    if (feats) {
      if (gpuIconsActive) feedGpuIconEngine(def, feats);
      if (gpuThermalEnabled && def.id === 'local-caregap-hazard') {
        gpuThermalCache.hazard = feats;
        gpuThermalLayer.setFeatures(wanted.get(def.id) !== false ? feats : [], 'hazard');
      }
    }
  }
  stats[def.id] = { features: res.count, enabled: true, note: fresh ? 'refreshed file' : 'build copy' };
  map.addSource(def.id, { type: 'geojson', data: res.blobUrl, cluster: true, clusterRadius: CLUSTER_RADIUS, clusterMaxZoom: MARKER_CUTOFF_ZOOM - 1 });
  addPointLayers(def, def.id);
  trackLayers(def, ['-clusters', '-singles', '-band', '-icons', '-labels'].map((x) => def.id + x));
  setCount(def, res.count);
  say(`${def.name}: ${res.count.toLocaleString()} features`);
  /* The hazard model is re-run hourly by the CareGap pipeline: re-read it
   * every 30 min while it is served, so the exposure points stay current. */
  if (fresh) {
    every(def, 1800, async () => {
      const liveUrl = await feeds.freshAsset('/src/data/local_data/hospitals/global/caregap-hazard-global.geojsonl');
      if (!liveUrl) return;
      prefetchCache.delete(liveUrl);
      const next = await parseGeojsonWorker({ url: liveUrl, kind: 'hazard', needPoints });
      prefetchCache.delete(liveUrl);
      if (!next.count) return;
      const prevBlobUrl = loaded.get(def.id)?.blobUrl;
      loaded.set(def.id, { count: next.count, blobUrl: next.blobUrl, compactIndex: next.compactIndex });
      map.getSource(def.id)?.setData(next.blobUrl);
      if (prevBlobUrl && prevBlobUrl.startsWith('blob:')) {
        setTimeout(() => { try { URL.revokeObjectURL(prevBlobUrl); } catch {} }, 5000);
      }
      if (gpuIconsActive || gpuThermalEnabled) {
        const feats = await fetchBlobFeatures(next.blobUrl).catch(() => null);
        if (feats) {
          if (gpuIconsActive) feedGpuIconEngine(def, feats);
          if (gpuThermalEnabled) {
            gpuThermalCache.hazard = feats;
            gpuThermalLayer.setFeatures(wanted.get(def.id) !== false ? feats : [], 'hazard');
          }
        }
      } else {
        gpuThermalCache.hazard = [];
      }
      stats[def.id] = { ...stats[def.id], features: next.count };
      setCount(def, next.count);
    });
  }
}

/* ---------------- custom glyphs (no approved art covers these) ---------- */
function glyphImage(draw) {
  const S = 280;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.scale(2.18, 2.18);
  draw(g, S);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = c.toDataURL('image/png');
  });
}
const GOLD = '#ffd166', GOLD_D = '#b98a2f', INK = '#241706';
function setDropShadow(g, on = true) {
  if (on) {
    g.shadowColor = 'rgba(0,0,0,0.65)';
    g.shadowBlur = 6;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 3;
  } else {
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 0;
  }
}
async function registerGlyphs() {
  const defs = {
    satellite: (g) => {
      // 3D gold metallic foil body + deep blue solar cell grid panels + specular dish
      setDropShadow(g, true);
      const wingGrad = g.createLinearGradient(-25, -7, 25, 7);
      wingGrad.addColorStop(0, '#0f2d56');
      wingGrad.addColorStop(0.5, '#2563eb');
      wingGrad.addColorStop(1, '#172554');
      g.fillStyle = wingGrad;
      g.fillRect(-25, -6, 14, 12);
      g.fillRect(11, -6, 14, 12);

      const bodyGrad = g.createLinearGradient(-9, -9, 9, 9);
      bodyGrad.addColorStop(0, '#fff3c4');
      bodyGrad.addColorStop(0.35, '#ffd166');
      bodyGrad.addColorStop(0.8, '#b98a2f');
      bodyGrad.addColorStop(1, '#6b470c');
      g.fillStyle = bodyGrad;
      g.beginPath();
      g.roundRect(-9, -8, 18, 16, 2.5);
      g.fill();

      setDropShadow(g, false);
      // Solar cell grid lines & specular rim
      g.strokeStyle = 'rgba(147, 197, 253, 0.55)';
      g.lineWidth = 0.8;
      for (const sx of [-25, 11]) {
        g.strokeRect(sx, -6, 14, 12);
        g.beginPath();
        g.moveTo(sx + 4.7, -6); g.lineTo(sx + 4.7, 6);
        g.moveTo(sx + 9.3, -6); g.lineTo(sx + 9.3, 6);
        g.moveTo(sx, 0); g.lineTo(sx + 14, 0);
        g.stroke();
      }
      // Foil rim highlight & strut
      g.strokeStyle = 'rgba(255, 250, 230, 0.75)';
      g.lineWidth = 1;
      g.strokeRect(-8.5, -7.5, 17, 15);
      g.strokeStyle = '#d4a338';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -8); g.lineTo(0, -15); g.stroke();
      // Specular parabolic dish
      const dishGrad = g.createRadialGradient(-2, -19, 1, 0, -18, 7);
      dishGrad.addColorStop(0, '#ffffff');
      dishGrad.addColorStop(0.5, '#cbd5e1');
      dishGrad.addColorStop(1, '#475569');
      g.fillStyle = dishGrad;
      g.beginPath();
      g.arc(0, -17, 6.5, Math.PI * 0.9, Math.PI * 2.1);
      g.closePath();
      g.fill();
      g.fillStyle = '#fde68a';
      g.beginPath(); g.arc(0, -21, 1.6, 0, Math.PI * 2); g.fill();
    },
    launch: (g) => {
      setDropShadow(g, true);
      // Exhaust plume
      const flameGrad = g.createLinearGradient(0, 12, 0, 26);
      flameGrad.addColorStop(0, '#fff7ed');
      flameGrad.addColorStop(0.4, '#fb923c');
      flameGrad.addColorStop(1, '#ef4444');
      g.fillStyle = flameGrad;
      g.beginPath(); g.moveTo(-5, 12); g.quadraticCurveTo(0, 27, 0, 27); g.quadraticCurveTo(0, 27, 5, 12); g.closePath(); g.fill();
      // Side fins
      const finGrad = g.createLinearGradient(-16, 4, 16, 16);
      finGrad.addColorStop(0, '#92400e');
      finGrad.addColorStop(0.5, '#d97706');
      finGrad.addColorStop(1, '#78350f');
      g.fillStyle = finGrad;
      g.beginPath(); g.moveTo(-8, 3); g.lineTo(-16, 16); g.lineTo(-7, 12); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(8, 3); g.lineTo(16, 16); g.lineTo(7, 12); g.closePath(); g.fill();
      // Rocket body
      const hullGrad = g.createLinearGradient(-10, -22, 10, 12);
      hullGrad.addColorStop(0, '#fffbeb');
      hullGrad.addColorStop(0.4, '#ffd166');
      hullGrad.addColorStop(0.85, '#b98a2f');
      hullGrad.addColorStop(1, '#6b470c');
      g.fillStyle = hullGrad;
      g.beginPath();
      g.moveTo(0, -24); g.quadraticCurveTo(11, -5, 8, 12); g.lineTo(-8, 12); g.quadraticCurveTo(-11, -5, 0, -24);
      g.closePath(); g.fill();
      setDropShadow(g, false);
      // Specular nose highlight & porthole
      g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-2.5, -18); g.quadraticCurveTo(-6, -4, -5, 9); g.stroke();
      const portGrad = g.createRadialGradient(-1, -5, 0.5, 0, -4, 4);
      portGrad.addColorStop(0, '#e0f2fe');
      portGrad.addColorStop(0.6, '#38bdf8');
      portGrad.addColorStop(1, '#0c4a6e');
      g.fillStyle = portGrad;
      g.beginPath(); g.arc(0, -4, 3.6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#78350f'; g.lineWidth = 1; g.stroke();
    },
    cctv: (g) => {
      setDropShadow(g, true);
      g.strokeStyle = '#64748b'; g.lineWidth = 3.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(4, 2); g.lineTo(15, 10); g.lineTo(15, 20); g.stroke();
      const bodyGrad = g.createLinearGradient(-18, -14, 12, 4);
      bodyGrad.addColorStop(0, '#f1f5f9');
      bodyGrad.addColorStop(0.45, '#94a3b8');
      bodyGrad.addColorStop(1, '#334155');
      g.fillStyle = bodyGrad;
      g.beginPath(); g.roundRect(-18, -13, 27, 15, 3); g.fill();
      setDropShadow(g, false);
      // Specular top rim
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-16, -12); g.lineTo(7, -12); g.stroke();
      // Lens housing & glass
      const lensGrad = g.createRadialGradient(2, -6, 1, 3, -5, 6);
      lensGrad.addColorStop(0, '#38bdf8');
      lensGrad.addColorStop(0.5, '#0f172a');
      lensGrad.addColorStop(1, '#020617');
      g.fillStyle = lensGrad;
      g.beginPath(); g.arc(3, -5.5, 5.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#cbd5e1'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#fffbeb';
      g.beginPath(); g.arc(1.5, -7, 1.5, 0, Math.PI * 2); g.fill();
    },
    radio: (g) => {
      setDropShadow(g, true);
      const towerGrad = g.createLinearGradient(-10, -14, 10, 20);
      towerGrad.addColorStop(0, '#fde68a');
      towerGrad.addColorStop(0.6, '#d97706');
      towerGrad.addColorStop(1, '#78350f');
      g.strokeStyle = towerGrad; g.lineWidth = 2.8; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(0, -14); g.lineTo(0, 20);
      g.moveTo(-10, 20); g.lineTo(0, -4); g.lineTo(10, 20);
      g.moveTo(-6, 10); g.lineTo(6, 10);
      g.stroke();
      setDropShadow(g, false);
      // Beacon orb
      const orbGrad = g.createRadialGradient(-1, -18, 0.5, 0, -17, 4);
      orbGrad.addColorStop(0, '#fff1f2');
      orbGrad.addColorStop(0.45, '#fb7185');
      orbGrad.addColorStop(1, '#be123c');
      g.fillStyle = orbGrad;
      g.beginPath(); g.arc(0, -17, 3.8, 0, Math.PI * 2); g.fill();
      // Signal arcs
      for (const [r, a] of [[7, 0.9], [12, 0.7], [17, 0.5]]) {
        g.strokeStyle = `rgba(253, 224, 71, ${a})`;
        g.lineWidth = 2;
        g.beginPath(); g.arc(0, -17, r, -Math.PI * 0.82, -Math.PI * 0.18); g.stroke();
      }
    },
    transit: (g) => {
      setDropShadow(g, true);
      const busGrad = g.createLinearGradient(-14, -18, 14, 15);
      busGrad.addColorStop(0, '#bbf7d0');
      busGrad.addColorStop(0.45, '#4ade80');
      busGrad.addColorStop(1, '#15803d');
      g.fillStyle = busGrad;
      g.beginPath(); g.roundRect(-14, -17, 28, 31, 5); g.fill();
      setDropShadow(g, false);
      // Specular rim
      g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1;
      g.beginPath(); g.roundRect(-13.5, -16.5, 27, 30, 4.5); g.stroke();
      // Windshield
      const winGrad = g.createLinearGradient(-10, -12, 10, -1);
      winGrad.addColorStop(0, '#e0f2fe');
      winGrad.addColorStop(1, '#0284c7');
      g.fillStyle = winGrad;
      g.beginPath(); g.roundRect(-10, -12, 20, 11, 2); g.fill();
      // Headlights & wheels
      g.fillStyle = '#fef08a';
      g.beginPath(); g.arc(-8, 6, 2.4, 0, Math.PI * 2); g.arc(8, 6, 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0f172a';
      g.fillRect(-11, 14, 6, 4); g.fillRect(5, 14, 6, 4);
    },
    bike: (g) => {
      setDropShadow(g, true);
      const frameGrad = g.createLinearGradient(-18, -10, 18, 16);
      frameGrad.addColorStop(0, '#fef08a');
      frameGrad.addColorStop(0.5, '#f59e0b');
      frameGrad.addColorStop(1, '#92400e');
      g.strokeStyle = frameGrad; g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      g.arc(-11, 8, 8, 0, Math.PI * 2);
      g.moveTo(19, 8); g.arc(11, 8, 8, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(-11, 8); g.lineTo(-2, -8); g.lineTo(8, -8); g.lineTo(11, 8);
      g.moveTo(-2, -8); g.lineTo(2, 8);
      g.stroke();
      setDropShadow(g, false);
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-2, -8); g.lineTo(8, -8); g.stroke();
    },
    install: (g) => {
      setDropShadow(g, true);
      const shieldGrad = g.createLinearGradient(-17, -21, 17, 21);
      shieldGrad.addColorStop(0, '#cffafe');
      shieldGrad.addColorStop(0.45, '#22d3ee');
      shieldGrad.addColorStop(1, '#0e7490');
      g.fillStyle = shieldGrad;
      g.beginPath();
      g.moveTo(0, -21); g.lineTo(17, -12); g.lineTo(17, 6); g.lineTo(0, 21); g.lineTo(-17, 6); g.lineTo(-17, -12);
      g.closePath(); g.fill();
      setDropShadow(g, false);
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.2; g.stroke();
      const starGrad = g.createLinearGradient(0, -9, 0, 9);
      starGrad.addColorStop(0, '#0f172a');
      starGrad.addColorStop(1, '#1e293b');
      g.fillStyle = starGrad;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        g.lineTo(Math.cos(a) * 8.5, Math.sin(a) * 8.5);
        g.lineTo(Math.cos(a + Math.PI / 5) * 3.6, Math.sin(a + Math.PI / 5) * 3.6);
      }
      g.closePath(); g.fill();
    },
    'aircraft-mil': (g) => {
      // Sleek 3D-shaded swept-wing jet fuselage with cockpit canopy highlight & shaded wings
      setDropShadow(g, true);
      const wingGrad = g.createLinearGradient(-23, -4, 23, 12);
      wingGrad.addColorStop(0, '#57534e');
      wingGrad.addColorStop(0.35, '#a8a29e');
      wingGrad.addColorStop(0.5, '#d6d3d1');
      wingGrad.addColorStop(0.7, '#78716c');
      wingGrad.addColorStop(1, '#44403c');
      g.fillStyle = wingGrad;
      g.beginPath();
      g.moveTo(0, -25); g.lineTo(4.2, -9); g.lineTo(23, 3); g.lineTo(23, 8);
      g.lineTo(4.5, 3); g.lineTo(3.5, 16); g.lineTo(10, 22); g.lineTo(10, 25);
      g.lineTo(0, 21.5); g.lineTo(-10, 25); g.lineTo(-10, 22); g.lineTo(-3.5, 16);
      g.lineTo(-4.5, 3); g.lineTo(-23, 8); g.lineTo(-23, 3); g.lineTo(-4.2, -9);
      g.closePath(); g.fill();
      setDropShadow(g, false);
      // Specular rim & fuselage spine
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.9; g.stroke();
      const spineGrad = g.createLinearGradient(-3, -24, 3, 20);
      spineGrad.addColorStop(0, '#fef3c7');
      spineGrad.addColorStop(0.5, '#b5b37a');
      spineGrad.addColorStop(1, '#57534e');
      g.fillStyle = spineGrad;
      g.beginPath(); g.moveTo(0, -24); g.lineTo(3.2, -4); g.lineTo(2.4, 19); g.lineTo(-2.4, 19); g.lineTo(-3.2, -4); g.closePath(); g.fill();
      // Cockpit canopy highlight
      const canopyGrad = g.createLinearGradient(-2, -17, 2, -7);
      canopyGrad.addColorStop(0, '#e0f2fe');
      canopyGrad.addColorStop(0.5, '#38bdf8');
      canopyGrad.addColorStop(1, '#0c4a6e');
      g.fillStyle = canopyGrad;
      g.beginPath(); g.ellipse(0, -12, 2.2, 5.2, 0, 0, Math.PI * 2); g.fill();
    },
    bhote: (g) => {
      setDropShadow(g, true);
      const dropGrad = g.createRadialGradient(-4, -5, 2, 0, 2, 22);
      dropGrad.addColorStop(0, '#bae6fd');
      dropGrad.addColorStop(0.45, '#38bdf8');
      dropGrad.addColorStop(1, '#0369a1');
      g.fillStyle = dropGrad;
      g.beginPath();
      g.moveTo(0, -23); g.bezierCurveTo(15, -4, 16, 6, 0, 21); g.bezierCurveTo(-16, 6, -15, -4, 0, -23);
      g.closePath(); g.fill();
      setDropShadow(g, false);
      g.strokeStyle = '#ffd166'; g.lineWidth = 2.2; g.stroke();
      g.strokeStyle = 'rgba(240, 249, 255, 0.9)'; g.lineWidth = 2; g.lineCap = 'round';
      for (const y of [2, 9]) {
        g.beginPath(); g.moveTo(-8, y); g.quadraticCurveTo(-4, y - 3, 0, y); g.quadraticCurveTo(4, y + 3, 8, y); g.stroke();
      }
    },
    wind: (g) => {
      // Sleek glowing aerodynamic arrow
      setDropShadow(g, true);
      const arrowGrad = g.createLinearGradient(0, -24, 0, 22);
      arrowGrad.addColorStop(0, '#fffbeb');
      arrowGrad.addColorStop(0.4, '#7dd3fc');
      arrowGrad.addColorStop(1, '#0284c7');
      g.fillStyle = arrowGrad;
      g.beginPath();
      g.moveTo(0, -24); g.lineTo(10, -4); g.lineTo(3.5, -7); g.lineTo(3.5, 21);
      g.lineTo(0, 17); g.lineTo(-3.5, 21); g.lineTo(-3.5, -7); g.lineTo(-10, -4);
      g.closePath(); g.fill();
      setDropShadow(g, false);
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.stroke();
    },
  };
  for (const [name, draw] of Object.entries(defs)) {
    try { map.addImage(name, await glyphImage(draw), { pixelRatio: 2 }); }
    catch (e) { console.error('glyph', name, e.message); }
  }
}

/* ---------------- live dispatch -------------------------------------- */
const defLayers = new Map();   // def.id -> [maplibre layer ids]
const refreshTimers = new Map();

function trackLayers(def, ids) { defLayers.set(def.id, ids); }

function viewBox() {
  const c = map.getCenter();
  return { west: c.lng - 2.5, east: c.lng + 2.5, south: c.lat - 2.5, north: c.lat + 2.5 };
}

let transitBase = [];
let transitAt = 0;

function fovConeFeature(lon, lat, headingDeg, fovDeg = 70, rangeM = 250, props = {}) {
  const half = (Number.isFinite(fovDeg) && fovDeg > 0 ? fovDeg : 70) / 2;
  const dist = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 250;
  const cosLat = Math.max(0.1, Math.cos(lat * (Math.PI / 180)));
  const ring = [[lon, lat]];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const deg = headingDeg - half + (i / steps) * (half * 2);
    const rad = deg * (Math.PI / 180);
    const pLat = lat + (dist * Math.cos(rad)) / 111320;
    const pLon = lon + (dist * Math.sin(rad)) / (111320 * cosLat);
    ring.push([pLon, pLat]);
  }
  ring.push([lon, lat]);
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: props };
}

function buildCctvConesFc(features) {
  const cones = [];
  for (const f of features || []) {
    const p = f.properties || {};
    const h = Number(p.heading);
    if (!Number.isFinite(h) || p.heading === null || p.heading === '') continue;
    const c = f.geometry?.coordinates;
    if (!Array.isArray(c) || c.length < 2) continue;
    cones.push(fovConeFeature(Number(c[0]), Number(c[1]), h, Number(p.fov) || 70, Number(p.range_m) || 250, { camera_id: p.camera_id || '' }));
  }
  return { type: 'FeatureCollection', features: cones };
}

function startTransitAnim(def) {
  if (refreshTimers.has(def.id + ':anim')) return;
  const timer = setInterval(() => {
    if (document.hidden || gestureMoving || stats[def.id]?.enabled === false || !transitBase.length) return;
    const dt = Math.min(20, (Date.now() - transitAt) / 1000);
    if (dt <= 0.4) return;
    const moved = transitBase.map((f) => {
      const spd = Number(f.properties?.speedMps);
      if (!Number.isFinite(spd) || spd <= 0.5) return f;
      const [lon0, lat0] = f.geometry.coordinates;
      const rad = (Number(f.properties?.rotate) || 0) * (Math.PI / 180);
      const dist = spd * dt;
      const lat = Math.max(-85, Math.min(85, lat0 + (dist * Math.cos(rad)) / 111320));
      const cosLat = Math.max(0.15, Math.cos(lat0 * (Math.PI / 180)));
      let lon = lon0 + (dist * Math.sin(rad)) / (111320 * cosLat);
      if (lon > 180) lon -= 360; else if (lon < -180) lon += 360;
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: f.properties };
    });
    map.getSource(def.id)?.setData({ type: 'FeatureCollection', features: moved });
  }, 1500);
  refreshTimers.set(def.id + ':anim', timer);
}

let cctvHoverInstalled = false;
function installCctvHoverPreview(layerId) {
  if (cctvHoverInstalled) return;
  cctvHoverInstalled = true;
  const tip = document.createElement('div');
  tip.id = 'cctv-hover-tip';
  tip.style.cssText = 'position:fixed;z-index:35;pointer-events:none;display:none;width:168px;padding:4px;border-radius:7px;background:rgba(6,10,17,0.94);border:1px solid rgba(56,189,248,0.55);box-shadow:0 8px 24px rgba(0,0,0,0.65);color:#e0f2fe;font:10.5px/1.3 system-ui,sans-serif;';
  tip.innerHTML = '<img style="width:160px;height:90px;object-fit:cover;border-radius:4px;background:#020617;display:block" alt="" /><div class="cctv-tip-nm" style="margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;color:#bae6fd"></div>';
  document.body.append(tip);
  const img = tip.querySelector('img');
  const nm = tip.querySelector('.cctv-tip-nm');
  let hoverTimer = 0;
  let lastCam = '';
  const hide = () => { clearTimeout(hoverTimer); lastCam = ''; tip.style.display = 'none'; };
  window.__hideCctvHoverTip = hide;
  map.on('mousemove', layerId, (e) => {
    const fpOpen = document.getElementById('fire-panel')?.style.display === 'block';
    if (fpOpen) { hide(); return; }
    const feat = e.features?.[0];
    const p = feat?.properties || {};
    const camId = p.camera_id ? String(p.camera_id) : '';
    if (!camId) { hide(); return; }
    const x = Math.min(window.innerWidth - 182, (e.originalEvent?.clientX || 0) + 14);
    const y = Math.min(window.innerHeight - 130, (e.originalEvent?.clientY || 0) + 14);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
    if (camId === lastCam && tip.style.display === 'block') return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      lastCam = camId;
      nm.textContent = p.name || camId;
      img.src = `/api/cctv/frame/${encodeURIComponent(camId)}?t=${Date.now()}`;
      tip.style.display = 'block';
    }, 120);
  });
  map.on('mouseleave', layerId, hide);
  map.on('movestart', hide);
  map.on('click', hide);
}

/* ------------------------------------------------------------------ */
/* Bilawal-style Ambient Floating 16:9 Live CCTV Feed Cards on Map     */
/* ------------------------------------------------------------------ */
let cctvAmbientInstalled = false;
const cctvAmbientCards = new Map(); // camId -> { el, img, feat, lon, lat, loaded, loading, lastFetchAt }
const cctvFailedUntil = new Map();  // camId -> timestamp ms
let cctvInFlight = 0;
const cctvLoadQueue = [];

let cctvProbeCtx = null;
function isPlaceholderCctvFrame(img) {
  try {
    if (!img.naturalWidth || !img.naturalHeight) return true;
    if (!cctvProbeCtx) {
      const c = document.createElement('canvas');
      c.width = 24; c.height = 14;
      cctvProbeCtx = c.getContext('2d', { willReadFrequently: true });
    }
    cctvProbeCtx.clearRect(0, 0, 24, 14);
    cctvProbeCtx.drawImage(img, 0, 0, 24, 14);
    const d = cctvProbeCtx.getImageData(0, 0, 24, 14).data;
    let white = 0, black = 0;
    const total = 24 * 14;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 238 && g > 238 && b > 238) white++;
      else if (r < 7 && g < 7 && b < 7) black++;
    }
    // Reject "Image Unavailable" white cards (>50% pure white) and dead black frames (>97% pitch black)
    return (white / total > 0.50) || (black / total > 0.97);
  } catch {
    return false;
  }
}

function pumpCctvAmbientQueue() {
  while (cctvInFlight < 3 && cctvLoadQueue.length > 0) {
    const job = cctvLoadQueue.shift();
    if (!job || !cctvAmbientCards.has(job.camId)) continue;
    const entry = cctvAmbientCards.get(job.camId);
    if (!entry || entry.loading) continue;
    entry.loading = true;
    cctvInFlight++;
    const probe = new Image();
    const url = `/api/cctv/frame/${encodeURIComponent(job.camId)}?t=${Date.now()}`;
    probe.onload = () => {
      cctvInFlight = Math.max(0, cctvInFlight - 1);
      entry.loading = false;
      if (isPlaceholderCctvFrame(probe)) {
        cctvFailedUntil.set(job.camId, Date.now() + 300000);
        if (cctvAmbientCards.has(job.camId)) {
          entry.el.remove();
          cctvAmbientCards.delete(job.camId);
          setTimeout(() => window.__refreshAmbientCctv?.(), 120);
        }
        pumpCctvAmbientQueue();
        return;
      }
      entry.lastFetchAt = Date.now();
      if (cctvAmbientCards.has(job.camId) && entry.el.isConnected) {
        entry.img.src = url;
        entry.loaded = true;
        entry.el.classList.add('ready');
      }
      pumpCctvAmbientQueue();
    };
    probe.onerror = () => {
      cctvInFlight = Math.max(0, cctvInFlight - 1);
      entry.loading = false;
      cctvFailedUntil.set(job.camId, Date.now() + 120000);
      if (cctvAmbientCards.has(job.camId)) {
        entry.el.remove();
        cctvAmbientCards.delete(job.camId);
        setTimeout(() => window.__refreshAmbientCctv?.(), 180);
      }
      pumpCctvAmbientQueue();
    };
    probe.src = url;
  }
}

function installAmbientCctvCards() {
  if (cctvAmbientInstalled) return;
  cctvAmbientInstalled = true;
  if (!document.getElementById('cctv-ambient-style')) {
    const st = document.createElement('style');
    st.id = 'cctv-ambient-style';
    st.textContent = `
      #cctv-ambient-layer { position:absolute; inset:0; z-index:6; pointer-events:none; overflow:hidden; }
      .cctv-amb-card {
        position:absolute; left:0; top:0; width:132px; padding:4px; border-radius:5px;
        background:rgba(4,12,16,0.90); border:1px solid rgba(107,232,255,0.44);
        border-top:2px solid rgba(107,232,255,0.96);
        box-shadow:0 8px 22px rgba(0,0,0,0.68), 0 0 12px rgba(56,189,248,0.18);
        color:rgba(210,236,244,0.96); font:600 9.5px/1.25 ui-monospace,"JetBrains Mono",monospace;
        opacity:0; pointer-events:none; transition:opacity .22s ease, border-color .15s ease;
        will-change:transform; cursor:pointer; user-select:none;
      }
      .cctv-amb-card.ready { opacity:1; pointer-events:auto; }
      .cctv-amb-card:hover { background:rgba(5,18,24,0.97); border-color:#6be8ff; z-index:8; }
      .cctv-amb-img { width:124px; height:70px; object-fit:cover; border-radius:3px; background:#020617; display:block; }
      .cctv-amb-hd { display:flex; align-items:center; gap:4px; margin-top:3px; white-space:nowrap; overflow:hidden; }
      .cctv-amb-dot { width:6px; height:6px; border-radius:50%; background:#4ade80; box-shadow:0 0 6px #4ade80; flex:0 0 auto; }
      .cctv-amb-nm { overflow:hidden; text-overflow:ellipsis; flex:1; }
      .cctv-amb-stem {
        position:absolute; left:50%; bottom:-14px; width:1.5px; height:14px;
        transform:translateX(-50%); background:rgba(107,232,255,0.72); pointer-events:none;
      }
      .cctv-amb-stem::after {
        content:""; position:absolute; left:50%; bottom:-3px; width:6px; height:6px;
        border-radius:50%; transform:translateX(-50%); background:#6be8ff; border:1px solid #040c10;
      }
    `;
    document.head.append(st);
  }
  let layer = document.getElementById('cctv-ambient-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'cctv-ambient-layer';
    document.body.append(layer);
  }

  const syncPositions = () => {
    if (!cctvAmbientCards.size) return;
    const z = map.getZoom();
    const enabled = wanted.get('live-cctv') !== false && stats['live-cctv']?.enabled !== false && z >= 11.3;
    layer.style.display = enabled ? 'block' : 'none';
    if (!enabled) return;
    const scale = z >= 13.5 ? 1 : Math.max(0.78, 0.78 + ((z - 11.3) / 2.2) * 0.22);
    for (const entry of cctvAmbientCards.values()) {
      const pt = map.project([entry.lon, entry.lat]);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      entry.el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0) translate(-50%, calc(-100% - 14px)) scale(${scale.toFixed(3)})`;
      entry.el.style.transformOrigin = '50% 100%';
    }
  };

  const refreshSelection = () => {
    const z = map.getZoom();
    const list = Array.isArray(window.__cctvList) ? window.__cctvList : [];
    const enabled = wanted.get('live-cctv') !== false && stats['live-cctv']?.enabled !== false && z >= 11.3 && list.length > 0;
    if (!enabled) {
      layer.style.display = 'none';
      for (const e of cctvAmbientCards.values()) e.el.remove();
      cctvAmbientCards.clear();
      cctvLoadQueue.length = 0;
      return;
    }
    layer.style.display = 'block';
    const w = window.innerWidth;
    const h = window.innerHeight;
    const fpOpen = document.getElementById('fire-panel')?.style.display === 'block';
    const minX = fpOpen ? 350 : 74;
    const maxX = w > 640 ? w - 320 : w - 74;
    const minY = 96;
    const maxY = h - 32;
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const now = Date.now();

    const cands = [];
    for (const f of list) {
      const p = f?.properties || {};
      const camId = p.camera_id ? String(p.camera_id) : '';
      if (!camId) continue;
      const failUntil = cctvFailedUntil.get(camId) || 0;
      if (failUntil > now) continue;
      const feedType = String(p.feed_type || '').toLowerCase();
      if (feedType === 'iframe' || feedType === 'browser') continue;
      const coords = f?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lon = Number(coords[0]), lat = Number(coords[1]);
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      // Fast coarse geographic cull (~0.35 deg around center) before map.project
      const c = map.getCenter();
      if (Math.abs(lat - c.lat) > 0.35 || Math.abs(lon - c.lng) > 0.45) continue;
      const pt = map.project([lon, lat]);
      if (!pt || pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;
      const d = Math.hypot(pt.x - cx, pt.y - cy);
      // 20% incumbency discount keeps existing live cards stable on small pans
      const rankDist = cctvAmbientCards.has(camId) ? d * 0.8 : d;
      cands.push({ camId, f, lon, lat, sx: pt.x, sy: pt.y, rankDist });
    }
    cands.sort((a, b) => a.rankDist - b.rankDist);

    const minSepSq = 148 * 148;
    const maxCards = z >= 13.4 ? 10 : z >= 12.3 ? 8 : 6;
    const picked = [];
    const pickedIds = new Set();
    for (const c of cands) {
      if (picked.length >= maxCards) break;
      let clear = true;
      for (let i = 0; i < picked.length; i++) {
        const dx = c.sx - picked[i].sx;
        const dy = c.sy - picked[i].sy;
        if (dx * dx + dy * dy < minSepSq) { clear = false; break; }
      }
      if (!clear) continue;
      picked.push(c);
      pickedIds.add(c.camId);
    }

    for (const [id, entry] of cctvAmbientCards.entries()) {
      if (!pickedIds.has(id)) {
        entry.el.remove();
        cctvAmbientCards.delete(id);
      }
    }

    for (const c of picked) {
      if (cctvAmbientCards.has(c.camId)) continue;
      const el = document.createElement('div');
      el.className = 'cctv-amb-card';
      const title = String(c.f.properties?.name || c.camId);
      el.title = `${title} — click for live 4s stream`;
      const img = document.createElement('img');
      img.className = 'cctv-amb-img';
      img.alt = title;
      const hd = document.createElement('div');
      hd.className = 'cctv-amb-hd';
      const dot = document.createElement('span');
      dot.className = 'cctv-amb-dot';
      const nm = document.createElement('span');
      nm.className = 'cctv-amb-nm';
      nm.textContent = title.slice(0, 22);
      hd.append(dot, nm);
      const stem = document.createElement('span');
      stem.className = 'cctv-amb-stem';
      el.append(img, hd, stem);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        showFacilityPanel(c.f.properties || {}, 'live-cctv', c.lat, c.lon);
      });
      layer.append(el);
      cctvAmbientCards.set(c.camId, { el, img, feat: c.f, lon: c.lon, lat: c.lat, loaded: false, loading: false, lastFetchAt: 0 });
      cctvLoadQueue.push({ camId: c.camId });
    }
    syncPositions();
    pumpCctvAmbientQueue();
  };

  let moveTimer = 0;
  const scheduleRefresh = (ms = 140) => {
    clearTimeout(moveTimer);
    moveTimer = setTimeout(refreshSelection, ms);
  };
  window.__refreshAmbientCctv = refreshSelection;
  map.on('move', syncPositions);
  map.on('moveend', () => scheduleRefresh(120));
  window.addEventListener('resize', () => scheduleRefresh(180));

  if (!refreshTimers.has('live-cctv:ambient')) {
    refreshTimers.set('live-cctv:ambient', setInterval(() => {
      if (document.hidden || gestureMoving || !cctvAmbientCards.size) return;
      const now = Date.now();
      for (const [camId, entry] of cctvAmbientCards.entries()) {
        if (entry.loaded && !entry.loading && now - entry.lastFetchAt >= 10000) {
          cctvLoadQueue.push({ camId });
        }
      }
      pumpCctvAmbientQueue();
    }, 3500));
  }
  refreshSelection();
}

async function addFeedPoints(def) {
  const loader = def.feed === 'bhote' ? feeds.bhotePlaces
    : def.feed === 'wind' ? feeds.windArrows
    : feeds[def.feed];
  const viewCtx = () => {
    const c = map.getCenter();
    return { lat: c.lat, lon: c.lng, zoom: map.getZoom(), ...viewBox() };
  };
  const result = def.feed === 'installations' ? await feeds.installations(viewBox())
    : def.feed === 'transit' ? await feeds.transit(viewCtx())
    : await loader();
  const fcObj = result.features || result;
  const n = fcObj.features ? fcObj.features.length : 0;
  // Overpass can be unconfigured upstream; the old app then falls back to the
  // mapped military landuse in the OpenMapTiles vector source — draw exactly
  // that class so the installations layer is never simply absent.
  if (def.feed === 'installations' && !n) {
    map.addLayer({ id: def.id + '-mil', type: 'fill', source: 'roads', 'source-layer': 'landuse',
      filter: ['==', ['get', 'class'], 'military'],
      paint: { 'fill-color': '#67e8f9', 'fill-opacity': 0.25, 'fill-outline-color': '#22d3ee' } });
    map.addLayer({ id: def.id + '-mil-labels', type: 'symbol', source: 'roads', 'source-layer': 'landuse',
      filter: ['==', ['get', 'class'], 'military'], minzoom: 8,
      layout: { 'text-field': ['coalesce', ['get', 'name'], ''], 'text-size': 10, 'text-font': ['Noto Sans Regular'], 'text-optional': true },
      paint: { 'text-color': '#c8f4ff', 'text-halo-color': '#0b1420', 'text-halo-width': 1.2 } });
    trackLayers(def, [def.id + '-mil', def.id + '-mil-labels']);
    pickLayers.set(def.id + '-mil', def.id);
    setCount(def, 'landuse tiles');
    stats[def.id] = { features: 'military landuse tiles', enabled: true, note: result.note || 'tile fallback' };
    say(def.name + ': mapped military landuse (Overpass unavailable)');
    return;
  }
  stats[def.id] = { features: result.raw ?? n, enabled: true, shown: result.shown ?? n };
  setCount(def, feedCountLabel(def, result));
  if (!n) { stats[def.id].note = result.note || 'no rows'; setCount(def, result.note ? 'unavailable' : 0); return; }
  const srcId = def.id;
  if (gpuIconsActive && Array.isArray(fcObj?.features)) feedGpuIconEngine(def, fcObj.features);
  if (gpuThermalEnabled && def.id === 'live-fires' && Array.isArray(fcObj?.features)) {
    gpuThermalCache.fires = fcObj.features;
    gpuThermalLayer.setFeatures(wanted.get(def.id) !== false ? fcObj.features : [], 'fires');
  }
  const clusterThis = def.feed !== 'wind';
  const feedRadius = (def.feed === 'cctv' || def.feed === 'radio') ? 30 : CLUSTER_RADIUS;
  map.addSource(srcId, { type: 'geojson', data: fcObj,
    cluster: clusterThis, clusterRadius: feedRadius, clusterMaxZoom: MARKER_CUTOFF_ZOOM - 1 });
  const ids = [];
  if (def.feed === 'cctv') {
    window.__cctvList = fcObj.features || [];
    if (!map.getSource('live-cctv-cones')) {
      map.addSource('live-cctv-cones', { type: 'geojson', data: buildCctvConesFc(fcObj.features) });
    } else {
      map.getSource('live-cctv-cones').setData(buildCctvConesFc(fcObj.features));
    }
    map.addLayer({ id: 'live-cctv-cones-fill', type: 'fill', source: 'live-cctv-cones', minzoom: 12,
      paint: { 'fill-color': '#2fe0ff', 'fill-opacity': 0.18 } });
    map.addLayer({ id: 'live-cctv-cones-line', type: 'line', source: 'live-cctv-cones', minzoom: 12,
      paint: { 'line-color': '#6be8ff', 'line-opacity': 0.55, 'line-width': 1.2 } });
    ids.push('live-cctv-cones-fill', 'live-cctv-cones-line');
  }
  const feedSizeExpr = def.feed === 'wind'
    ? ['interpolate', ['linear'], ['zoom'], 0.9, 0.24 * 0.45, 6, 0.24 * 0.78, 10, 0.24 * 0.92, 15, 0.24]
    : def.feed === 'cctv'
      ? ['interpolate', ['linear'], ['zoom'], 6, 0.42, 10, 0.56, 13, 0.72, 16, 0.86]
      : def.feed === 'transit'
        ? ['interpolate', ['linear'], ['zoom'], 6, 0.38, 10, 0.52, 13, 0.66, 16, 0.78]
        : POINT_ICON_SIZE;
  const feedExtra = (def.feed === 'wind' || def.feed === 'transit')
    ? { 'icon-rotate': ['coalesce', ['get', 'rotate'], 0], 'icon-rotation-alignment': 'map' }
    : {};
  if (clusterThis) ids.push(...addClusterChips(def.id, srcId, def.kind));
  map.addLayer({ id: def.id + '-icons', type: 'symbol', source: srcId,
    ...(clusterThis ? { minzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter } : {}),
    layout: pointIconLayout(def.feed === 'wind' ? 'wind' : ['get', '_icon'],
      feedSizeExpr,
      feedExtra) });
  ids.push(def.id + '-icons');
  if (def.feed === 'cctv' || def.feed === 'transit') pickLayers.set(def.id + '-icons', def.id);
  if (def.feed === 'cctv') {
    installCctvHoverPreview(def.id + '-icons');
    installAmbientCctvCards();
    window.__refreshAmbientCctv?.();
  }
  if (def.feed === 'transit') {
    transitBase = fcObj.features || [];
    transitAt = Date.now();
    startTransitAnim(def);
    let transitMoveTimer = 0;
    map.on('moveend', () => {
      if (wanted.get(def.id) === false || stats[def.id]?.enabled === false) return;
      const c = map.getCenter();
      if (typeof feeds.transitNeedsViewportFetch === 'function' && !feeds.transitNeedsViewportFetch(c.lat, c.lng)) return;
      clearTimeout(transitMoveTimer);
      transitMoveTimer = setTimeout(async () => {
        try {
          const rNext = await feeds.transit(viewCtx());
          const fcNext = rNext.features || rNext;
          map.getSource(def.id)?.setData(fcNext);
          transitBase = fcNext?.features || [];
          transitAt = Date.now();
          stats[def.id] = { ...stats[def.id], features: rNext.raw ?? transitBase.length, enabled: true };
          setCount(def, feedCountLabel(def, rNext));
        } catch { /* transient */ }
      }, 320);
    });
  }
  if (def.feed !== 'wind') {
    const isTransit = def.feed === 'transit';
    const isCctv = def.feed === 'cctv';
    const feedLabelMinZoom = isTransit ? MARKER_CUTOFF_ZOOM : isCctv ? 11.2 : 12.5;
    map.addLayer({ id: def.id + '-labels', type: 'symbol', source: srcId,
      ...(clusterThis ? { minzoom: feedLabelMinZoom, filter: unclusteredFilter } : { minzoom: feedLabelMinZoom }),
      layout: {
        'text-field': isTransit ? ['coalesce', ['get', 'badge'], ['get', 'name'], ''] : ['coalesce', ['get', 'name'], ''],
        'text-size': isTransit ? 12 : 10,
        'text-font': ['Noto Sans Regular'],
        'text-offset': isTransit ? [0, 1.35] : [0, 1.15],
        'text-anchor': 'top',
        'text-padding': isTransit ? 1 : 3,
        'text-optional': !isTransit,
        ...(isTransit ? {
          'icon-image': 'transit-pill',
          'icon-text-fit': 'both',
          'icon-text-fit-padding': [2, 6, 2, 6],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        } : {}),
      },
      paint: {
        'text-color': isTransit ? '#ecfdf5' : '#f4f8fb',
        'text-halo-color': isTransit ? '#022c22' : '#020617',
        'text-halo-width': isTransit ? 1.4 : 1.3,
      } });
    ids.push(def.id + '-labels');
    if (isCctv || isTransit) pickLayers.set(def.id + '-labels', def.id);
  }
  trackLayers(def, ids);
  say(def.name + ': ' + n.toLocaleString() + ' live');
}

async function addAlprVector(def) {
  const ids = [];
  const countrySources = [];
  for (const country of ['us', 'ca']) {
    try {
      const tj = await (await fetch('https://tiles.dontgetflocked.com/cameras-' + country + '-hourly.json')).json();
      const srcId = 'alpr-' + country;
      const fallbackBounds = country === 'us' ? [-179, 17, -64, 72] : [-141, 41, -52, 84];
      const bounds = Array.isArray(tj.bounds) && tj.bounds.length === 4 ? tj.bounds : fallbackBounds;
      map.addSource(srcId, { type: 'vector', tiles: tj.tiles, minzoom: tj.minzoom || 0, maxzoom: tj.maxzoom || 14, bounds });
      const vlayer = tj.vector_layers?.[0]?.id || 'cameras';
      countrySources.push({ srcId, vlayer });
      map.addLayer({
        id: def.id + '-' + country + '-dots',
        type: 'circle',
        source: srcId,
        'source-layer': vlayer,
        maxzoom: 9,
        paint: {
          'circle-color': '#facc15',
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 2.5, 6, 4.5, 9, 6.0],
          'circle-stroke-width': 1.2,
          'circle-stroke-color': '#0f172a',
          'circle-opacity': 0.92,
        },
      });
      map.addLayer({
        id: def.id + '-' + country,
        type: 'symbol',
        source: srcId,
        'source-layer': vlayer,
        minzoom: 9,
        layout: {
          ...pointIconLayout('alpr', ['interpolate', ['linear'], ['zoom'], 9, 0.50, 13, 0.66, 16, 0.80]),
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
      ids.push(def.id + '-' + country + '-dots', def.id + '-' + country);
      pickLayers.set(def.id + '-' + country + '-dots', def.id);
      pickLayers.set(def.id + '-' + country, def.id);
    } catch (e) { console.error('alpr', country, e.message); }
  }
  if (!map.getSource('live-alpr-cones')) {
    map.addSource('live-alpr-cones', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  }
  map.addLayer({ id: 'live-alpr-cones-fill', type: 'fill', source: 'live-alpr-cones', minzoom: 12,
    paint: { 'fill-color': '#facc15', 'fill-opacity': 0.20 } });
  map.addLayer({ id: 'live-alpr-cones-line', type: 'line', source: 'live-alpr-cones', minzoom: 12,
    paint: { 'line-color': '#facc15', 'line-opacity': 0.75, 'line-width': 1.4 } });
  ids.push('live-alpr-cones-fill', 'live-alpr-cones-line');

  const updateAlprCones = () => {
    const src = map.getSource('live-alpr-cones');
    if (!src) return;
    if (stats[def.id]?.enabled === false || map.getZoom() < 12) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const cones = [];
    for (const { srcId, vlayer } of countrySources) {
      if (cones.length >= 64) break;
      let feats = [];
      try { feats = map.querySourceFeatures(srcId, { sourceLayer: vlayer }); } catch { feats = []; }
      for (const f of feats) {
        if (cones.length >= 64) break;
        const p = f.properties || {};
        const dir = Number(p.direction);
        if (!Number.isFinite(dir) || p.direction === null || p.direction === '') continue;
        const c = f.geometry?.coordinates;
        if (!Array.isArray(c) || c.length < 2) continue;
        cones.push(fovConeFeature(Number(c[0]), Number(c[1]), dir, 40, 90, { direction: dir }));
      }
    }
    src.setData({ type: 'FeatureCollection', features: cones });
  };
  map.on('moveend', updateAlprCones);
  updateAlprCones();

  trackLayers(def, ids);
  stats[def.id] = { features: 'vector tiles (US & CA)', enabled: true };
  setCount(def, ids.length ? 'US & CA live' : 'unavailable');
}

async function addCables(def) {
  const key = def.id === 'submarine-cables' ? 'cables' : 'cable-landings';
  const entry = manifest.data[key];
  if (!entry) { stats[def.id] = { error: 'not in manifest' }; return; }
  const data = await (await fetch(assetUrl(entry.file))).json();
  const isLines = key === 'cables';
  map.addSource(def.id, { type: 'geojson', data });
  if (isLines) {
    map.addLayer({
      id: def.id + '-casing', type: 'line', source: def.id,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#050b12', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 3.2, 6, 6.5, 10, 9.0], 'line-opacity': 0.85 },
    });
    map.addLayer({
      id: def.id, type: 'line', source: def.id,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': def.color, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 6, 3.4, 10, 5.2], 'line-opacity': 0.92 },
    });
    trackLayers(def, [def.id + '-casing', def.id]);
  } else {
    map.addLayer({
      id: def.id, type: 'circle', source: def.id,
      paint: { 'circle-color': def.color, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 1.6, 6, 3.4], 'circle-stroke-width': 0.8, 'circle-stroke-color': '#0b1420' },
    });
    trackLayers(def, [def.id]);
  }
  pickLayers.set(def.id, def.id);
  stats[def.id] = { features: entry.features ?? (data.features ? data.features.length : 0), enabled: true };
  setCount(def, stats[def.id].features);
  say(def.name + ': ' + (entry.features ?? 0).toLocaleString());
}

/* ---------------- helpers for the added layers ----------------------- */
function clusteredPoints(def, srcId, fcObj, { radius = CLUSTER_RADIUS, iconSize = 0.32, rotate = false, labels = true } = {}) {
  map.addSource(srcId, { type: 'geojson', data: fcObj, cluster: true, clusterRadius: radius, clusterMaxZoom: MARKER_CUTOFF_ZOOM - 1 });
  const ids = addClusterChips(def.id, srcId, def.kind);
  const extra = rotate
    ? { 'icon-rotate': ['coalesce', ['get', 'rotate'], 0], 'icon-rotation-alignment': 'map' }
    : {};
  const size = typeof iconSize === 'number'
    ? ['interpolate', ['linear'], ['zoom'], 0.9, iconSize * 0.45, 6, iconSize * 0.78, 10, iconSize * 0.92, 15, iconSize]
    : iconSize;
  map.addLayer({ id: def.id + '-icons', type: 'symbol', source: srcId,
    minzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter,
    layout: pointIconLayout(['coalesce', ['get', '_icon'], def.kind], size, extra) });
  ids.push(def.id + '-icons');
  if (labels) {
    const labelMinZoom = (def.id === 'live-transit' || def.id === 'live-flights' || def.id === 'live-military' || def.id === 'live-cctv') ? MARKER_CUTOFF_ZOOM : 12.5;
    map.addLayer({ id: def.id + '-labels', type: 'symbol', source: srcId,
      minzoom: labelMinZoom, filter: unclusteredFilter,
      layout: { 'text-field': ['coalesce', ['get', 'name'], ''], 'text-size': 10.5, 'text-font': ['Noto Sans Regular'],
        'text-offset': [0, 1.15], 'text-anchor': 'top', 'text-padding': 3, 'text-optional': true },
      paint: { 'text-color': def.id === 'live-transit' ? '#86efac' : '#f4f8fb', 'text-halo-color': '#0b1420', 'text-halo-width': 1.5 } });
    ids.push(def.id + '-labels');
  }
  return ids;
}
/* Every count shown in the panel is the feature count the layer just drew,
 * stamped with the time it arrived (row tooltip + the gold "Live now" block). */
const countMeta = new Map();
function setCount(def, value) {
  const at = Date.now();
  countMeta.set(def.id, { value, at });
  const ct = document.getElementById('ct-' + def.id);
  if (ct) {
    ct.textContent = typeof value === 'number' ? value.toLocaleString() : String(value);
    ct.title = `${def.name}\nupdated ${new Date(at).toLocaleTimeString()}${def.refreshSec ? ` · refreshes every ${def.refreshSec >= 60 ? Math.round(def.refreshSec / 60) + ' min' : def.refreshSec + ' s'}` : ''}`;
  }
  if (def.id === 'live-satellites') { const el = document.getElementById('cg-sat-count'); if (el) el.textContent = typeof value === 'number' ? value.toLocaleString() : String(value); }
}
let everyJitterIdx = 0;
function every(def, sec, fn) {
  if (refreshTimers.has(def.id)) return;
  const jitterMs = (everyJitterIdx++ % 17) * 900;
  const startTimer = setTimeout(() => {
    if (wanted.get(def.id) === false) { refreshTimers.delete(def.id); return; }
    refreshTimers.set(def.id, setInterval(() => {
      if (stats[def.id]?.enabled !== false && !document.hidden) fn().catch(() => { /* transient */ });
    }, sec * 1000));
  }, jitterMs);
  refreshTimers.set(def.id, startTimer);
}
const isoDay = (lagDays) => new Date(Date.now() - lagDays * 86400000).toISOString().slice(0, 10);

const GIBS_WINDOW = 30;
const GIBS_A_OPACITY = 0.85;
const gibsState = new Map();

function gibsDayList(lagDays, windowDays = GIBS_WINDOW) {
  const days = [];
  for (let i = windowDays - 1; i >= 0; i--) days.push(isoDay(lagDays + i));
  return days;
}

function gibsTiles(g, day) {
  return ['a', 'b', 'c'].map((sub) =>
    `https://gibs-${sub}.earthdata.nasa.gov/wmts/epsg3857/best/${g.layer}/default/${day}/GoogleMapsCompatible_Level${g.level}/{z}/{y}/{x}.${g.fmt}`);
}

function gibsDefaultB(aIndex) {
  return Math.max(0, aIndex - 7);
}


/* Weather: the proxy serves EPSG:4326 frames, drawn here as image tiles of
 * its own geographic tiling (/api/weather/tile, level 3 = 22.5 degree squares)
 * instead of web-mercator tiles, which would land in the wrong place. The
 * proxy only accepts 2:1 detail windows, so the old full-width strips were
 * refused (HTTP 400) - square geographic tiles are what it serves. Tiles stop
 * at 67.5 degrees: the map's globe cannot place images past ~85 degrees. */
const weatherState = new Map();
const WEATHER_Z = 3;
function weatherStrips(bounds) {
  const span = 180 / 2 ** WEATHER_Z;
  const out = [];
  for (let y = 0; y < 2 ** WEATHER_Z; y++) {
    const north = 90 - y * span, south = north - span;
    if (north > 67.5 + 1e-9 || south < -67.5 - 1e-9) continue;
    if (south >= bounds.north || north <= bounds.south) continue;
    for (let x = 0; x < 2 ** (WEATHER_Z + 1); x++) {
      const west = -180 + x * span, east = west + span;
      if (west >= bounds.east || east <= bounds.west) continue;
      out.push({ west, east, south, north, z: WEATHER_Z, x, y });
    }
  }
  return out;
}
function weatherImageUrl(product, time, b) {
  return '/api/weather/tile?product=' + product + '&time=' + encodeURIComponent(time) +
    '&z=' + b.z + '&x=' + b.x + '&y=' + b.y + '&size=256';
}
function setWeatherTime(def, time) {
  const st = weatherState.get(def.id);
  if (!st) return;
  st.time = time;
  st.strips.forEach((b, i) => {
    map.getSource(`${def.id}-s${i}`)?.updateImage({ url: weatherImageUrl(st.product, time, b),
      coordinates: [[b.west, b.north], [b.east, b.north], [b.east, b.south], [b.west, b.south]] });
  });
  setCount(def, String(time).slice(5, 16).replace('T', ' '));
  const lab = document.getElementById('wt-' + def.id);
  if (lab) lab.textContent = String(time).replace('T', ' ').slice(0, 16) + ' UTC';
}
async function addWeatherStrips(def) {
  const product = def.feed === 'satellite-imagery' ? 'clouds' : def.feed;
  const mj = await (await fetch('/api/weather/manifest?product=' + product)).json();
  const times = Array.isArray(mj.times) ? mj.times : [];
  const time = mj.latest || mj.time || times[times.length - 1];
  if (!time || !mj.bounds) throw new Error(mj.reason || 'no frame in weather manifest');
  const strips = weatherStrips(mj.bounds);
  const ids = [];
  strips.forEach((b, i) => {
    const sid = `${def.id}-s${i}`;
    map.addSource(sid, { type: 'image', url: weatherImageUrl(product, time, b),
      coordinates: [[b.west, b.north], [b.east, b.north], [b.east, b.south], [b.west, b.south]] });
    map.addLayer({ id: sid, type: 'raster', source: sid, paint: { 'raster-opacity': product === 'radar' ? 0.72 : 0.58, 'raster-fade-duration': 0 } });
    ids.push(sid);
  });
  trackLayers(def, ids);
  weatherState.set(def.id, { product, strips, times, time });
  stats[def.id] = { features: String(time).slice(0, 16), enabled: true, note: mj.coverage || '' };
  setCount(def, String(time).slice(5, 16).replace('T', ' '));
  addTimeSlider(def, times, time);
  every(def, def.refreshSec || 300, async () => {
    const m2 = await (await fetch('/api/weather/manifest?product=' + product)).json();
    const st = weatherState.get(def.id);
    if (!st || !Array.isArray(m2.times)) return;
    const wasLatest = st.time === st.times[st.times.length - 1];
    st.times = m2.times;
    updateTimeSlider(def, m2.times, wasLatest ? m2.times[m2.times.length - 1] : st.time);
    if (wasLatest) setWeatherTime(def, m2.times[m2.times.length - 1]);
  });
}
function addTimeSlider(def, times, time) {
  const row = document.getElementById('row-' + def.id);
  if (!row || !times.length) return;
  const wrap = document.createElement('div');
  wrap.className = 'tslider';
  wrap.id = 'ts-' + def.id;
  const input = document.createElement('input');
  input.type = 'range'; input.min = '0'; input.max = String(times.length - 1); input.step = '1';
  input.value = String(Math.max(0, times.indexOf(time)));
  const lab = document.createElement('span');
  lab.id = 'wt-' + def.id;
  lab.textContent = String(time).replace('T', ' ').slice(0, 16) + ' UTC';
  input.addEventListener('input', () => {
    const st = weatherState.get(def.id);
    if (st) setWeatherTime(def, st.times[Number(input.value)]);
  });
  wrap.append(input, lab);
  row.after(wrap);
}
function updateTimeSlider(def, times, time) {
  const input = document.querySelector('#ts-' + def.id + ' input');
  if (!input) return;
  input.max = String(times.length - 1);
  input.value = String(Math.max(0, times.indexOf(time)));
}

function setRasterTiles(sourceId, g, day) {
  const src = map.getSource(sourceId);
  if (src && typeof src.setTiles === 'function') {
    src.setTiles(gibsTiles(g, day));
    return;
  }
  const vis = map.getLayer(sourceId) ? map.getLayoutProperty(sourceId, 'visibility') : 'visible';
  let opacity = GIBS_A_OPACITY;
  try { if (map.getLayer(sourceId)) opacity = map.getPaintProperty(sourceId, 'raster-opacity'); } catch { /* keep default */ }
  let beforeId;
  const style = map.getStyle();
  if (style && Array.isArray(style.layers)) {
    const i = style.layers.findIndex((l) => l.id === sourceId);
    if (i >= 0 && i < style.layers.length - 1) beforeId = style.layers[i + 1].id;
  }
  if (map.getLayer(sourceId)) map.removeLayer(sourceId);
  if (map.getSource(sourceId)) map.removeSource(sourceId);
  map.addSource(sourceId, { type: 'raster', tileSize: 256, maxzoom: g.level, tiles: gibsTiles(g, day), attribution: 'NASA GIBS' });
  const layer = { id: sourceId, type: 'raster', source: sourceId, layout: { visibility: vis },
    paint: { 'raster-opacity': opacity, 'raster-fade-duration': 250 } };
  if (beforeId && map.getLayer(beforeId)) map.addLayer(layer, beforeId);
  else map.addLayer(layer);
}

function ensureGibsB(def, st) {
  const bid = def.id + '-b';
  if (map.getSource(bid)) return;
  map.addSource(bid, { type: 'raster', tileSize: 256, maxzoom: st.g.level, tiles: gibsTiles(st.g, st.days[st.b]), attribution: 'NASA GIBS' });
  let beforeId;
  const style = map.getStyle();
  if (style && Array.isArray(style.layers)) {
    const i = style.layers.findIndex((l) => l.id === def.id);
    if (i >= 0 && i < style.layers.length - 1) beforeId = style.layers[i + 1].id;
  }
  const layer = { id: bid, type: 'raster', source: bid,
    paint: { 'raster-opacity': 0, 'raster-fade-duration': 250 }, layout: { visibility: 'none' } };
  if (beforeId && map.getLayer(beforeId)) map.addLayer(layer, beforeId);
  else map.addLayer(layer);
}

function applyGibsMode(def) {
  const st = gibsState.get(def.id);
  if (!st || !map.getSource(def.id)) return;
  const on = wanted.get(def.id) !== false;
  const bid = def.id + '-b';
  if (!on) {
    if (map.getLayer(def.id)) map.setLayoutProperty(def.id, 'visibility', 'none');
    if (map.getLayer(bid)) map.setLayoutProperty(bid, 'visibility', 'none');
    updateGibsSwipe();
    return;
  }
  if (st.mode === 'a') {
    if (map.getLayer(def.id)) {
      map.setLayoutProperty(def.id, 'visibility', 'visible');
      map.setPaintProperty(def.id, 'raster-opacity', GIBS_A_OPACITY);
    }
    if (map.getLayer(bid)) map.setLayoutProperty(bid, 'visibility', 'none');
  } else if (st.mode === 'b') {
    ensureGibsB(def, st);
    if (map.getLayer(def.id)) map.setLayoutProperty(def.id, 'visibility', 'none');
    if (map.getLayer(bid)) {
      map.setLayoutProperty(bid, 'visibility', 'visible');
      map.setPaintProperty(bid, 'raster-opacity', GIBS_A_OPACITY);
    }
  } else {
    ensureGibsB(def, st);
    if (map.getLayer(def.id)) {
      map.setLayoutProperty(def.id, 'visibility', 'visible');
      map.setPaintProperty(def.id, 'raster-opacity', GIBS_A_OPACITY);
    }
    if (map.getLayer(bid)) {
      map.setLayoutProperty(bid, 'visibility', 'visible');
      map.setPaintProperty(bid, 'raster-opacity', GIBS_A_OPACITY * st.mix);
    }
  }
  const dayA = st.days[st.a];
  const dayB = st.days[st.b];
  const label = st.mode === 'a' ? dayA : st.mode === 'b' ? dayB : (dayA + ' / ' + dayB);
  setCount(def, label);
  stats[def.id] = {
    features: label, enabled: true,
    note: (def.gibs === 'S30' || def.gibs === 'L30') ? 'tiles only where an overpass imaged that day' : '',
  };
  const la = document.getElementById('gb-a-' + def.id);
  const lb = document.getElementById('gb-b-' + def.id);
  if (la) la.textContent = dayA;
  if (lb) lb.textContent = dayB;
  updateGibsSwipe();
}

function setGibsMix(mix) {
  const v = Math.max(0, Math.min(1, mix));
  for (const [id, st] of gibsState) {
    if (st.mode !== 'ab' || wanted.get(id) === false) continue;
    st.mix = v;
    const def = LAYERS.find((d) => d.id === id);
    if (def) applyGibsMode(def);
    const input = document.querySelector('#gb-' + id + ' .gcmp-mix input');
    if (input) input.value = String(Math.round(v * 100));
  }
}

function updateGibsSwipe() {
  const bar = document.getElementById('gibs-swipe');
  if (!bar) return;
  let active = null;
  for (const [id, st] of gibsState) {
    if (st.mode === 'ab' && wanted.get(id) !== false) { active = st; break; }
  }
  if (!active) { bar.style.display = 'none'; return; }
  bar.style.display = '';
  const handle = bar.querySelector('.bar');
  if (handle) handle.style.left = (active.mix * 100) + '%';
}

let gibsSwipeBound = false;
function bindGibsSwipe() {
  if (gibsSwipeBound) return;
  const bar = document.getElementById('gibs-swipe');
  if (!bar) return;
  gibsSwipeBound = true;
  const handle = bar.querySelector('.bar');
  const fromEvent = (e) => {
    const r = bar.getBoundingClientRect();
    const pt = (e.touches && e.touches[0]) || e;
    setGibsMix((pt.clientX - r.left) / r.width);
  };
  let down = false;
  const onDown = (e) => { down = true; fromEvent(e); e.preventDefault(); };
  const onMove = (e) => { if (down) { fromEvent(e); e.preventDefault(); } };
  const onUp = () => { down = false; };
  if (handle) handle.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function addGibsCompare(def, st) {
  const row = document.getElementById('row-' + def.id);
  if (!row || document.getElementById('gb-' + def.id)) return;
  const wrap = document.createElement('div');
  wrap.className = 'gcmp';
  wrap.id = 'gb-' + def.id;
  const modes = document.createElement('div');
  modes.className = 'gcmp-modes';
  for (const [val, lab] of [['a', 'A'], ['b', 'B'], ['ab', 'A/B']]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.mode = val;
    btn.textContent = lab;
    if (st.mode === val) btn.classList.add('on');
    btn.addEventListener('click', () => {
      st.mode = val;
      modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === val));
      applyGibsMode(def);
    });
    modes.append(btn);
  }
  function dateRow(letter, key) {
    const r = document.createElement('div');
    r.className = 'gcmp-row';
    const lab = document.createElement('label');
    lab.textContent = letter;
    const input = document.createElement('input');
    input.type = 'range'; input.min = '0'; input.max = String(st.days.length - 1); input.step = '1';
    input.value = String(st[key]);
    const date = document.createElement('span');
    date.id = 'gb-' + key + '-' + def.id;
    date.textContent = st.days[st[key]];
    input.addEventListener('input', () => {
      st[key] = Number(input.value);
      const srcId = key === 'a' ? def.id : def.id + '-b';
      if (key === 'b') ensureGibsB(def, st);
      setRasterTiles(srcId, st.g, st.days[st[key]]);
      applyGibsMode(def);
    });
    r.append(lab, input, date);
    return r;
  }
  const mixRow = document.createElement('div');
  mixRow.className = 'gcmp-row gcmp-mix';
  const mixLab = document.createElement('label');
  mixLab.textContent = 'mix';
  const mix = document.createElement('input');
  mix.type = 'range'; mix.min = '0'; mix.max = '100'; mix.step = '1';
  mix.value = String(Math.round(st.mix * 100));
  mix.title = 'A/B mix — left is date A, right is date B';
  const mixVal = document.createElement('span');
  mixVal.textContent = 'A\u2194B';
  mix.addEventListener('input', () => {
    st.mix = Number(mix.value) / 100;
    if (st.mode !== 'ab') {
      st.mode = 'ab';
      modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === 'ab'));
    }
    applyGibsMode(def);
  });
  mixRow.append(mixLab, mix, mixVal);
  wrap.append(modes, dateRow('A', 'a'), dateRow('B', 'b'), mixRow);
  row.after(wrap);
  bindGibsSwipe();
}

async function addGibs(def) {
  const g = GIBS[def.gibs] || GIBS.MODIS;
  const days = gibsDayList(g.lagDays);
  const a = days.length - 1;
  const b = gibsDefaultB(a);
  const st = { g, days, a, b, mode: 'a', mix: 0.5 };
  gibsState.set(def.id, st);
  map.addSource(def.id, { type: 'raster', tileSize: 256, maxzoom: g.level,
    tiles: gibsTiles(g, days[a]), attribution: 'NASA GIBS' });
  map.addLayer({ id: def.id, type: 'raster', source: def.id,
    paint: { 'raster-opacity': GIBS_A_OPACITY, 'raster-fade-duration': 250 } });
  trackLayers(def, [def.id]);
  stats[def.id] = {
    features: days[a], enabled: true,
    note: (def.gibs === 'S30' || def.gibs === 'L30') ? 'tiles only where an overpass imaged that day' : '',
  };
  setCount(def, days[a]);
  addGibsCompare(def, st);
}

function installTrafficCarDots(def, roadLayerId) {
  const carSrcId = def.id + '-cars';
  const carLayerId = def.id + '-cars-pts';
  if (!map.getSource(carSrcId)) {
    map.addSource(carSrcId, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  }
  if (!map.getLayer(carLayerId)) {
    map.addLayer({
      id: carLayerId,
      type: 'circle',
      source: carSrcId,
      minzoom: 12,
      paint: {
        'circle-color': ['match', ['get', 'tier'], 0, '#ffffff', 1, '#fde047', '#f59e0b'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 2.8, 16, 4.8],
        'circle-stroke-width': 1,
        'circle-stroke-color': '#0f172a',
        'circle-opacity': 0.95,
      },
    });
  }
  let particles = [];
  const seedCars = () => {
    const src = map.getSource(carSrcId);
    if (!src) return;
    if (stats[def.id]?.enabled === false || map.getZoom() < 12 || !map.getLayer(roadLayerId)) {
      if (particles.length) {
        particles = [];
        src.setData({ type: 'FeatureCollection', features: [] });
      }
      return;
    }
    let feats = [];
    try { feats = map.queryRenderedFeatures({ layers: [roadLayerId] }); } catch { feats = []; }
    const segs = [];
    for (const f of feats) {
      if (segs.length >= 120) break;
      const g = f.geometry;
      if (!g) continue;
      const coords = g.type === 'LineString' ? g.coordinates : (g.type === 'MultiLineString' ? g.coordinates?.[0] : null);
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const tl = Number(f.properties?.traffic_level);
      const speedScale = Number.isFinite(tl) ? Math.max(0.25, Math.min(1.6, tl)) : 0.9;
      segs.push({ coords, speedScale });
    }
    if (!segs.length) {
      particles = [];
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const next = [];
    const total = Math.min(240, segs.length * 2);
    for (let i = 0; i < total; i++) {
      const seg = segs[i % segs.length];
      const maxIdx = seg.coords.length - 2;
      next.push({
        coords: seg.coords,
        segIdx: maxIdx > 0 ? Math.floor(Math.random() * (maxIdx + 1)) : 0,
        t: Math.random(),
        dir: Math.random() < 0.5 ? 1 : -1,
        speed: (0.025 + Math.random() * 0.03) * seg.speedScale,
        tier: i % 3,
      });
    }
    particles = next;
  };
  let seedT = 0;
  const scheduleSeed = (delay = 180) => {
    clearTimeout(seedT);
    seedT = setTimeout(seedCars, delay);
  };
  map.on('moveend', () => scheduleSeed(180));
  map.on('sourcedata', (ev) => {
    if ((ev.sourceId === def.id + '-flow' || ev.sourceId === 'roads') && ev.isSourceLoaded) {
      if (!particles.length) scheduleSeed(120);
    }
  });
  map.on('idle', () => {
    if (!particles.length && map.getZoom() >= 12 && stats[def.id]?.enabled !== false) scheduleSeed(60);
  });
  setTimeout(seedCars, 400);
  if (!refreshTimers.has(def.id + ':cars')) {
    refreshTimers.set(def.id + ':cars', setInterval(() => {
      if (document.hidden || gestureMoving || map.getZoom() < 12 || stats[def.id]?.enabled === false || !particles.length) return;
      const src = map.getSource(carSrcId);
      if (!src) return;
      const out = [];
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.t += p.speed * p.dir;
        if (p.t > 1) {
          if (p.segIdx < p.coords.length - 2) { p.segIdx++; p.t -= 1; }
          else { p.segIdx = 0; p.t = 0; }
        } else if (p.t < 0) {
          if (p.segIdx > 0) { p.segIdx--; p.t += 1; }
          else { p.segIdx = p.coords.length - 2; p.t = 1; }
        }
        const a = p.coords[p.segIdx];
        const b = p.coords[p.segIdx + 1];
        if (!a || !b) continue;
        out.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [a[0] + (b[0] - a[0]) * p.t, a[1] + (b[1] - a[1]) * p.t] },
          properties: { tier: p.tier },
        });
      }
      src.setData({ type: 'FeatureCollection', features: out });
    }, 160));
  }
  return carLayerId;
}

async function addTraffic(def) {
  /* Live TomTom traffic flow + road closures when TOMTOM_API_KEY is configured
   * on the server; falls back cleanly to OpenFreeMap road classes otherwise. */
  let hasKey = false;
  try { hasKey = !!(await (await fetch('/api/tomtom/status')).json()).hasKey; } catch { /* status down */ }
  const ids = [];
  if (hasKey) {
    if (!map.getSource(def.id + '-flow')) {
      map.addSource(def.id + '-flow', {
        type: 'vector',
        tiles: [`${location.origin}/api/tomtom/flow/{z}/{x}/{y}.pbf`],
        minzoom: 6,
        maxzoom: 18,
      });
    }
    map.addLayer({
      id: def.id + '-flow-lines',
      type: 'line',
      source: def.id + '-flow',
      'source-layer': 'Traffic flow',
      paint: {
        'line-color': [
          'case',
          ['==', ['get', 'road_closure'], true], '#ff1e42',
          ['interpolate', ['linear'], ['coalesce', ['get', 'traffic_level'], 1],
            0.0, '#dc2626', 0.35, '#ef4444', 0.65, '#f59e0b', 0.85, '#84cc16', 1.0, '#22c55e'],
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2.0, 12, 4.8, 16, 8.0],
        'line-opacity': 0.96,
      },
    });
    ids.push(def.id + '-flow-lines');
    pickLayers.set(def.id + '-flow-lines', def.id);

    /* Animated moving vehicle stream pulses flowing along live TomTom roads */
    map.addLayer({
      id: def.id + '-flow-vehicles',
      type: 'line',
      source: def.id + '-flow',
      'source-layer': 'Traffic flow',
      minzoom: 9,
      paint: {
        'line-color': '#fffbeb',
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2.4, 13, 4.2, 16, 6.0],
        'line-opacity': 0.96,
        'line-dasharray': [0.4, 3.6],
      },
    });
    ids.push(def.id + '-flow-vehicles');
    const vehFrames = [
      [0.35, 3.65],
      [0, 0.8, 0.35, 2.85],
      [0, 1.6, 0.35, 2.05],
      [0, 2.4, 0.35, 1.25],
      [0, 3.2, 0.35, 0.45],
    ];
    let vehStep = 0;
    refreshTimers.set(def.id + ':veh', setInterval(() => {
      if (document.hidden || gestureMoving || stats[def.id]?.enabled === false) return;
      if (!map.getLayer(def.id + '-flow-vehicles')) return;
      vehStep = (vehStep + 1) % vehFrames.length;
      try { map.setPaintProperty(def.id + '-flow-vehicles', 'line-dasharray', vehFrames[vehStep]); } catch { /* ignore */ }
    }, 115));

    ids.push(installTrafficCarDots(def, def.id + '-flow-lines'));

    if (!map.getSource(def.id + '-incidents')) {
      map.addSource(def.id + '-incidents', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    }
    map.addLayer({
      id: def.id + '-incidents-pts',
      type: 'symbol',
      source: def.id + '-incidents',
      minzoom: 7,
      layout: {
        'icon-image': ['case', ['==', ['get', 'road_closed'], true], 'road-closed', 'traffic-inc'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 7, 0.40, 12, 0.60, 16, 0.76],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    });
    ids.push(def.id + '-incidents-pts');
    pickLayers.set(def.id + '-incidents-pts', def.id);

    const refreshIncidents = async () => {
      if (stats[def.id]?.enabled === false) return;
      if (map.getZoom() < 10) { setCount(def, 'live flow (z10+ closures)'); return; }
      const b = map.getBounds();
      const c = map.getCenter();
      // TomTom Incidents v5 rejects bboxes above 10,000 km2: keep half-span <= 0.42 x 0.35 deg
      const w = Math.max(b.getWest(), c.lng - 0.42);
      const e = Math.min(b.getEast(), c.lng + 0.42);
      const s = Math.max(b.getSouth(), c.lat - 0.35);
      const n = Math.min(b.getNorth(), c.lat + 0.35);
      if (!(w < e && s < n)) return;
      try {
        const r = await fetch(`/api/tomtom/incidents?bbox=${encodeURIComponent(`${w.toFixed(3)},${s.toFixed(3)},${e.toFixed(3)},${n.toFixed(3)}`)}`);
        if (!r.ok) return;
        const fc = await r.json();
        map.getSource(def.id + '-incidents')?.setData(fc);
        const closed = (fc.features || []).filter((f) => f.properties?.road_closed).length;
        setCount(def, closed ? `live · ${closed} closed` : `live · ${fc.features?.length || 0} inc`);
      } catch { /* ignore transient error */ }
    };
    refreshIncidents();
    let incT = 0;
    map.on('moveend', () => { clearTimeout(incT); incT = setTimeout(() => { refreshIncidents(); }, 900); });
    trackLayers(def, ids);
    stats[def.id] = { features: 'live TomTom flow + road closures', enabled: true };
    const nmEl = document.querySelector(`#row-${CSS.escape(def.id)} .nm`);
    if (nmEl) nmEl.textContent = 'Traffic - live TomTom flow & closures';
    setCount(def, 'live flow');
    return;
  }

  map.addLayer({ id: def.id + '-roads', type: 'line', source: 'roads', 'source-layer': 'transportation',
    filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]],
    paint: { 'line-color': ['match', ['get', 'class'], 'motorway', '#ff5d73', 'trunk', '#ff8a5b', 'primary', '#ffc15b', 'secondary', '#ffe08a', '#d9f99d'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.6, 10, 2.2, 15, 5], 'line-opacity': 0.85 } });
  ids.push(def.id + '-roads');
  pickLayers.set(def.id + '-roads', def.id);
  ids.push(installTrafficCarDots(def, def.id + '-roads'));
  trackLayers(def, ids);
  stats[def.id] = { features: 'road classes - add TOMTOM_API_KEY for live flow/closures', enabled: true };
  setCount(def, 'no key');
}



const emptyFc = { type: 'FeatureCollection', features: [] };
let nextPassPoint = null;
let nextPassSeq = 0;

function formatPassRow(p, nowMs) {
  const kind = (p.kind || '').toLowerCase();
  const col = kind === 'sar' ? '#f5c16c' : kind === 'wide' ? '#7dd3fc' : '#86efac';
  const eta = (() => {
    const s = Math.max(0, Math.round((p.t - nowMs) / 1000));
    if (s < 60) return 'in <1 min';
    const m = Math.round(s / 60);
    if (m < 60) return `in ${m} min`;
    return `in ${Math.floor(m / 60)}h ${m % 60}m`;
  })();
  const when = new Date(p.t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  return `<li><span style="color:${col}">${p.name}</span> · ${eta} · ${when} · ${Math.round(p.distKm)} km off nadir</li>`;
}

function renderNextPassBox() {
  const box = document.getElementById('np-live-disaster-eo');
  if (!box) return;
  const pt = box.querySelector('.npass-pt');
  const list = box.querySelector('.npass-list');
  const note = box.querySelector('.npass-note');
  if (!nextPassPoint) {
    if (pt) pt.textContent = 'Click the globe to set a point.';
    if (list) list.innerHTML = '';
    if (note) note.textContent = 'Next 24 h · computed on this device · approximate swaths.';
    return;
  }
  const { lat, lon, status, passes, error } = nextPassPoint;
  const coord = `${Math.abs(lat).toFixed(3)}\u00b0${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(3)}\u00b0${lon >= 0 ? 'E' : 'W'}`;
  if (pt) pt.textContent = status === 'computing' ? `${coord} · computing\u2026` : coord;
  if (error && list) { list.innerHTML = ''; if (note) note.textContent = error; return; }
  if (status === 'computing') { if (list) list.innerHTML = ''; return; }
  const nowMs = Date.now();
  if (list) list.innerHTML = (passes || []).map((p) => formatPassRow(p, nowMs)).join('') || '<li>No pass over this point in the next 24 h (approx.).</li>';
  if (note) note.textContent = 'Next 24 h · computed on this device from CelesTrak elements · approximate swaths.';
}

function ensureNextPassPin() {
  const id = 'live-disaster-eo';
  if (map.getSource(id + '-pin')) return;
  map.addSource(id + '-pin', { type: 'geojson', data: emptyFc });
  map.addLayer({ id: id + '-pin-halo', type: 'circle', source: id + '-pin',
    paint: { 'circle-radius': 11, 'circle-color': '#ffd166', 'circle-opacity': 0.22,
      'circle-stroke-color': '#ffd166', 'circle-stroke-width': 1.4 } });
  map.addLayer({ id: id + '-pin-dot', type: 'circle', source: id + '-pin',
    paint: { 'circle-radius': 4, 'circle-color': '#ffd166',
      'circle-stroke-color': '#1a1206', 'circle-stroke-width': 1 } });
  const ids = defLayers.get(id) || [];
  if (!ids.includes(id + '-pin-halo')) trackLayers({ id }, [...ids, id + '-pin-halo', id + '-pin-dot']);
}

function setNextPassPinData(lat, lon) {
  const src = map.getSource('live-disaster-eo-pin');
  if (!src) return;
  src.setData(lat == null ? emptyFc : {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: { name: 'Next-pass point' } }],
  });
}

async function setNextPassPoint(lat, lon) {
  nextPassPoint = { lat, lon, status: 'computing', passes: [] };
  const seq = ++nextPassSeq;
  ensureNextPassPin();
  setNextPassPinData(lat, lon);
  renderNextPassBox();
  if (!feeds.disasterEoList || !feeds.disasterEoList()) {
    nextPassPoint.status = 'error';
    nextPassPoint.error = 'Waiting for disaster-EO elements.';
    if (seq === nextPassSeq) renderNextPassBox();
    return;
  }
  try {
    const r = await feeds.disasterEoNextPasses(lat, lon, new Date());
    if (seq !== nextPassSeq) return;
    if (!r.ready) {
      nextPassPoint.status = 'error';
      nextPassPoint.error = 'Waiting for disaster-EO elements.';
    } else {
      nextPassPoint.status = 'ready';
      nextPassPoint.passes = r.passes || [];
    }
  } catch (err) {
    if (seq !== nextPassSeq) return;
    nextPassPoint.status = 'error';
    nextPassPoint.error = 'Next-pass calculation failed.';
  }
  renderNextPassBox();
}

function clearNextPassPoint() {
  nextPassSeq++;
  nextPassPoint = null;
  setNextPassPinData(null, null);
  renderNextPassBox();
}

async function addDisasterEo(def) {
  const r = await feeds.disasterEo();
  map.addSource(def.id + '-fp', { type: 'geojson', data: r.footprints });
  map.addSource(def.id, { type: 'geojson', data: r.points });
  map.addLayer({ id: def.id + '-fill', type: 'fill', source: def.id + '-fp',
    paint: { 'fill-color': ['get', '_color'], 'fill-opacity': ['coalesce', ['get', '_fill'], 0.14] } });
  map.addLayer({ id: def.id + '-outline', type: 'line', source: def.id + '-fp',
    paint: { 'line-color': ['get', '_color'], 'line-width': 1.2, 'line-opacity': 0.85 } });
  map.addLayer({ id: def.id + '-dots', type: 'circle', source: def.id,
    paint: { 'circle-color': ['get', '_color'], 'circle-radius': 3.5,
      'circle-stroke-color': 'rgba(255,255,255,0.45)', 'circle-stroke-width': 1 } });
  map.addLayer({ id: def.id + '-icons', type: 'symbol', source: def.id,
    layout: pointIconLayout('satellite', POINT_ICON_SIZE) });
  map.addLayer({ id: def.id + '-labels', type: 'symbol', source: def.id,
    layout: {
      'text-field': ['get', 'name'], 'text-size': 10, 'text-font': ['Noto Sans Regular'],
      'text-offset': [0, 1.05], 'text-anchor': 'top',
      'text-allow-overlap': true, 'text-ignore-placement': true, 'text-optional': true,
    },
    paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#0b1420', 'text-halo-width': 1.2 } });
  pickLayers.set(def.id + '-fill', def.id);
  pickLayers.set(def.id + '-icons', def.id);
  pickLayers.set(def.id + '-dots', def.id);
  trackLayers(def, [def.id + '-fill', def.id + '-outline', def.id + '-dots', def.id + '-icons', def.id + '-labels']);
  stats[def.id] = { features: r.raw, enabled: true, curated: r.curated,
    note: r.raw ? 'approximate nadir/wide-mode swaths' : 'no elements — CelesTrak resource/weather/sar unavailable' };
  setCount(def, r.raw);
  const row = document.getElementById('row-' + def.id);
  if (row && !document.getElementById('lg-' + def.id)) {
    const lg = document.createElement('div');
    lg.className = 'gcmp';
    lg.id = 'lg-' + def.id;
    lg.innerHTML = '<span style="color:#f5c16c">■</span> SAR  <span style="color:#86efac">■</span> Optical  <span style="color:#7dd3fc">■</span> Wide radiometer · footprints approx.';
    const np = document.createElement('div');
    np.className = 'npass';
    np.id = 'np-' + def.id;
    np.innerHTML = '<div class="npass-pt">Click the globe to set a point.</div><ol class="npass-list"></ol><div class="npass-note">Next 24 h · computed on this device · approximate swaths.</div><button type="button" class="npass-clear">Clear point</button>';
    np.querySelector('.npass-clear').addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); clearNextPassPoint(); });
    lg.append(np);
    row.after(lg);
  }
  ensureNextPassPin();
  if (nextPassPoint) setNextPassPoint(nextPassPoint.lat, nextPassPoint.lon);
  else renderNextPassBox();
  refreshTimers.set(def.id + ':tick', setInterval(() => {
    if (stats[def.id]?.enabled === false || liveTicksPaused()) return;
    const next = feeds.disasterEoTick();
    if (!next) return;
    map.getSource(def.id)?.setData(next.points);
    map.getSource(def.id + '-fp')?.setData(next.footprints);
  }, 4000));
  every(def, def.refreshSec || 7200, async () => {
    feeds.disasterEoRefresh();
    const n = await feeds.disasterEo();
    map.getSource(def.id)?.setData(n.points);
    map.getSource(def.id + '-fp')?.setData(n.footprints);
    stats[def.id].features = n.raw;
    setCount(def, n.raw);
    if (nextPassPoint) setNextPassPoint(nextPassPoint.lat, nextPassPoint.lon);
  });
}

async function addSatellites(def, dense) {
  const r = dense ? await feeds.satellitesDense() : await feeds.satellitesCore();
  map.addSource(def.id, { type: 'geojson', data: r.features });
  if (dense) {
    map.addLayer({ id: def.id + '-dots', type: 'circle', source: def.id,
      paint: { 'circle-color': '#54697f', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 0.8, 6, 2], 'circle-opacity': 0.8 } });
    trackLayers(def, [def.id + '-dots']);
    pickLayers.set(def.id + '-dots', def.id);
  } else {
    // Class-coloured points with Cesium's POINT_STYLES sizes (ISS 14 px red,
    // stations 9 px, others 7 px); the approved satellite icon from zoom 4.
    map.addLayer({ id: def.id + '-dots', type: 'circle', source: def.id,
      paint: { 'circle-color': ['get', '_color'], 'circle-radius': ['/', ['coalesce', ['get', '_size'], 7], 2],
        'circle-stroke-color': 'rgba(255,255,255,0.3)', 'circle-stroke-width': ['case', ['==', ['get', '_iss'], 1], 2, 0] } });
    map.addLayer({ id: def.id + '-icons', type: 'symbol', source: def.id,
      layout: pointIconLayout('satellite', POINT_ICON_SIZE) });
    map.addLayer({ id: def.id + '-iss', type: 'symbol', source: def.id, filter: ['==', ['get', '_iss'], 1],
      layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-allow-overlap': true },
      paint: { 'text-color': '#ffb4b4', 'text-halo-color': '#0b1420', 'text-halo-width': 1.4 } });
    pickLayers.set(def.id + '-dots', def.id);
    map.addLayer({ id: def.id + '-labels', type: 'symbol', source: def.id, minzoom: 5,
      filter: ['in', ['get', 'group'], ['literal', ['stations', 'gps-ops', 'galileo', 'glonass']]],
      layout: { 'text-field': ['get', 'name'], 'text-size': 9.5, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true },
      paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#0b1420', 'text-halo-width': 1.2 } });
    trackLayers(def, [def.id + '-dots', def.id + '-icons', def.id + '-iss', def.id + '-labels']);
  }
  stats[def.id] = { features: r.raw, enabled: true, perGroup: r.perGroup || null };
  setCount(def, r.raw);
  // Move the dots: re-propagate the cached elements (no network).
  const tickSec = dense ? 15 : 3;
  refreshTimers.set(def.id + ':tick', setInterval(() => {
    if (stats[def.id]?.enabled === false || liveTicksPaused()) return;
    const next = dense ? feeds.satellitesDenseTick() : feeds.satellitesCoreTick();
    if (next) map.getSource(def.id)?.setData(next);
  }, tickSec * 1000));
}

async function addLines(def, fcObj, color, width = 1.6, dash = null) {
  map.addSource(def.id, { type: 'geojson', data: fcObj });
  const paint = { 'line-color': color, 'line-width': width, 'line-opacity': 0.85 };
  if (dash) paint['line-dasharray'] = dash;
  map.addLayer({ id: def.id + '-lines', type: 'line', source: def.id, paint });
  pickLayers.set(def.id + '-lines', def.id);
  return [def.id + '-lines'];
}

/* Gurdwaras from OpenStreetMap (amenity=place_of_worship + religion=sikh)
 * through the app's own bounded, cached /api/overpass proxy, for the area in
 * view. Langar is served at gurdwaras widely; times/24-7 status come only
 * from the OSM tags and are otherwise 'Not reported'. Plain gold dots - no
 * symbol is drawn or altered. */
const gurdwaraCache = new Map();
let gurdwaraSource = 'app Overpass proxy';
let overpassConfigured = null;
async function addGurdwaras(def) {
  const EMPTY = { type: 'FeatureCollection', features: [] };
  map.addSource(def.id, { type: 'geojson', data: EMPTY });
  map.addLayer({ id: def.id + '-dots', type: 'circle', source: def.id,
    paint: { 'circle-color': '#ffb703', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 3, 14, 7], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff6d8' } });
  map.addLayer({ id: def.id + '-labels', type: 'symbol', source: def.id, minzoom: 10,
    layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'text-color': '#ffe8b0', 'text-halo-color': '#0b1420', 'text-halo-width': 1.3 } });
  pickLayers.set(def.id + '-dots', def.id);
  trackLayers(def, [def.id + '-dots', def.id + '-labels']);
  stats[def.id] = { features: 0, enabled: true };
  const refresh = async () => {
    if (stats[def.id]?.enabled === false) return;
    if (map.getZoom() < 7) { setCount(def, 'zoom in (7+)'); return; }
    const c = map.getCenter(); const bd = map.getBounds();
    const half = 5; // the proxy refuses boxes over 12 degrees
    const s0 = Math.max(bd.getSouth(), c.lat - half), n0 = Math.min(bd.getNorth(), c.lat + half);
    const w0 = Math.max(bd.getWest(), c.lng - half), e0 = Math.min(bd.getEast(), c.lng + half);
    // rounded to 0.5 degree so small pans reuse the same answer
    const box = [Math.floor(s0 * 2) / 2, Math.floor(w0 * 2) / 2, Math.ceil(n0 * 2) / 2, Math.ceil(e0 * 2) / 2].map((v) => v.toFixed(1)).join(',');
    const q = `[out:json][timeout:25];nwr["amenity"="place_of_worship"]["religion"="sikh"](${box});out center 500;`;
    let j = gurdwaraCache.get(box);
    if (!j) {
      const body = new URLSearchParams({ data: q });
      const hdr = { 'Content-Type': 'application/x-www-form-urlencoded' };
      if (overpassConfigured === null) {
        try { overpassConfigured = !!(await (await fetch('/api/overpass/status')).json()).configured; } catch { overpassConfigured = false; }
      }
      /* When this server has no Overpass upstream configured (OVERPASS_UPSTREAMS)
       * ask the public Overpass API directly - one bounded query per view. */
      gurdwaraSource = overpassConfigured ? 'app Overpass proxy' : 'overpass-api.de (public)';
      const r = overpassConfigured
        ? await fetch('/api/overpass', { method: 'POST', headers: hdr, body })
        : await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: hdr, body });
      if (!r.ok) throw new Error('Overpass ' + r.status);
      j = await r.json();
      gurdwaraCache.set(box, j);
      if (gurdwaraCache.size > 40) gurdwaraCache.delete(gurdwaraCache.keys().next().value);
    }
    const features = [];
    for (const el of j.elements || []) {
      const lon = el.lon ?? el.center?.lon, lat = el.lat ?? el.center?.lat;
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      const t = el.tags || {};
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: {
        name: t['name:en'] || t.name || 'Gurdwara (name not reported)',
        name_local: t.name || 'Not reported',
        langar: t.langar || t['langar:hours'] || 'Not reported',
        opening_hours: t.opening_hours || 'Not reported',
        website: t.website || t['contact:website'] || 'Not reported',
        source: `OpenStreetMap contributors via ${gurdwaraSource}`, osm: `${el.type}/${el.id}`,
      } });
    }
    map.getSource(def.id)?.setData({ type: 'FeatureCollection', features });
    stats[def.id] = { ...stats[def.id], features: features.length };
    setCount(def, features.length ? features.length : '0 in view');
  };
  await refresh();
  let t = 0;
  map.on('moveend', () => { clearTimeout(t); t = setTimeout(() => refresh().catch((e) => setCount(def, errorLabel(def, e))), 1500); });
  loaded.set(def.id, true);
}

/* ------------------------------------------------------------------ */
/* Sri Harmandir Sahib - gold landmark + simplified 3D form            */
/* ------------------------------------------------------------------ */
/* Footprints are the real OpenStreetMap outlines (ODbL, © OpenStreetMap
 * contributors): sanctum way/705233057, the island walk way/705233963,
 * the causeway (pier) way/1314884411 towards Darshani Deori, and the
 * sarovar "Amritsaras" relation/1460839. The upper tiers and domes are a
 * simplified, respectful representation; heights are drawn tall on purpose
 * so the landmark reads above everything around it - they are not survey
 * heights. Over the photoreal Google tiles the water and causeway become
 * thin gold outlines so the real complex is not covered. */
const HARMANDIR = { lon: 74.8765281, lat: 31.6199787 }; // OSM way/705233057 centroid
const HM_SANCTUM = [[74.87662, 31.619899], [74.876552, 31.619887], [74.876411, 31.619966], [74.876452, 31.62002], [74.876492, 31.620071], [74.876634, 31.619991], [74.876644, 31.61993], [74.87662, 31.619899]];
const HM_ISLAND = [[74.876357, 31.619954], [74.876545, 31.619851], [74.87664, 31.619864], [74.876683, 31.61992], [74.876662, 31.620004], [74.876482, 31.620101], [74.876445, 31.620058], [74.876404, 31.62001], [74.876357, 31.619954]];
const HM_CAUSEWAY = [[74.875945, 31.620352], [74.875903, 31.620302], [74.876404, 31.62001], [74.876445, 31.620058], [74.875945, 31.620352]];
const HM_SAROVAR = [[74.877191, 31.619606], [74.876736, 31.61906], [74.876695, 31.619086], [74.876715, 31.619112], [74.876469, 31.619246], [74.876445, 31.619214], [74.875383, 31.61978], [74.875782, 31.620271], [74.875847, 31.620235], [74.875903, 31.620302], [74.875945, 31.620352], [74.87601, 31.620429], [74.875945, 31.620475], [74.8763, 31.620898], [74.877364, 31.620338], [74.877341, 31.620305], [74.877579, 31.620185], [74.877612, 31.620232], [74.877679, 31.620193], [74.877381, 31.619827], [74.877324, 31.619861], [74.877183, 31.619693], [74.877137, 31.61964], [74.877191, 31.619606]];
const HM_CARD = {
  name: 'Sri Harmandir Sahib (Golden Temple), Amritsar',
  langar: 'Langar - the free community kitchen - is served here 24/7.',
  location: '31.61998 N, 74.87653 E (OpenStreetMap way/705233057)',
  model: 'Simplified 3D form on the real OpenStreetMap footprints; tiers and domes are representational, not survey heights.',
  more: '/info.html',
  source: '© OpenStreetMap contributors (ODbL)',
};
function loadHarmandirMedallion() {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 128, pad = 8, r = size / 2 - pad;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, pad, pad, r * 2, r * 2);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffe6b0';
      ctx.shadowColor = 'rgba(255,190,90,0.95)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      const data = ctx.getImageData(0, 0, size, size);
      resolve({ width: size, height: size, data: data.data });
    };
    img.onerror = () => resolve(null);
    img.src = '/golden-temple-medallion.jpg';
  });
}
function hmScaleRing(ring, k, c = HARMANDIR) {
  return ring.map(([x, y]) => [c.lon + (x - c.lon) * k, c.lat + (y - c.lat) * k]);
}
function hmCircle(c, rM, n = 20) {
  const dLat = rM / 111320, dLon = rM / (111320 * Math.cos(c.lat * Math.PI / 180));
  const out = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * Math.PI; out.push([c.lon + Math.cos(a) * dLon, c.lat + Math.sin(a) * dLat]); }
  return out;
}
function hmFeatures() {
  const poly = (ring, props) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: Array.isArray(ring[0][0]) ? ring : [ring] }, properties: { ...HM_CARD, ...props } });
  const f = [];
  f.push(poly([HM_SAROVAR, HM_ISLAND.slice().reverse()], { part: 'sarovar' }));
  f.push(poly(HM_CAUSEWAY, { part: 'causeway', base: 0, top: 2.5, color: '#f4ecd8' }));
  f.push(poly(HM_ISLAND, { part: 'island', base: 0, top: 2.5, color: '#f4ecd8' }));
  // Sanctum: gold lower storey on the true footprint, a smaller upper storey,
  // the central dome in narrowing rings with a finial, four corner kiosks.
  f.push(poly(HM_SANCTUM, { part: 'sanctum', base: 2.5, top: 20, color: '#f2b51d' }));
  f.push(poly(hmScaleRing(HM_SANCTUM, 0.72), { part: 'upper', base: 20, top: 30, color: '#f7c33a' }));
  const domeR = [[5.2, 30, 34], [4.6, 34, 37], [3.6, 37, 39.5], [2.4, 39.5, 41.5], [1.2, 41.5, 43], [0.45, 43, 49]];
  for (const [r, b, t] of domeR) f.push(poly(hmCircle(HARMANDIR, r), { part: 'dome', base: b, top: t, color: '#ffd04d' }));
  const up = hmScaleRing(HM_SANCTUM, 0.62);
  for (const i of [0, 2, 4, 5]) {
    const c = { lon: up[i][0], lat: up[i][1] };
    f.push(poly(hmCircle(c, 1.3, 12), { part: 'kiosk', base: 30, top: 34, color: '#ffd04d' }));
    f.push(poly(hmCircle(c, 0.6, 10), { part: 'kiosk', base: 34, top: 36.5, color: '#ffd04d' }));
  }
  return { type: 'FeatureCollection', features: f };
}
let hmOverPhotoreal = false;
/* Called when the photoreal tiles take over (true) or step aside (false). */
function harmandirPhotoreal(on) {
  hmOverPhotoreal = !!on;
  if (!map.getLayer('harmandir-3d-water')) return;
  try {
    map.setPaintProperty('harmandir-3d-water', 'fill-opacity', on ? 0 : 0.55);
    map.setPaintProperty('harmandir-3d-walk', 'fill-extrusion-opacity', on ? 0 : 0.95);
    map.setPaintProperty('harmandir-3d-gold', 'fill-extrusion-opacity', on ? 0.82 : 0.96);
    map.setPaintProperty('harmandir-3d-outline', 'line-opacity', on ? 0.9 : 0.6);
  } catch { /* style not ready */ }
}
window.__harmandir = () => ({ layers: ['harmandir-3d-glow', 'harmandir-3d-dot', 'harmandir-3d-gold'].map((id) => !!map.getLayer(id)), overPhotoreal: hmOverPhotoreal, at: HARMANDIR });
async function addHarmandir(def) {
  const id = def.id;
  map.addSource(id, { type: 'geojson', data: hmFeatures() });
  map.addSource(id + '-pt', { type: 'geojson', data: { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [HARMANDIR.lon, HARMANDIR.lat] }, properties: { ...HM_CARD } }] } });
  const Z3D = 14.6; // 3D form fades in from here; the marker hands over by z16.5
  map.addLayer({ id: id + '-water', type: 'fill', source: id, filter: ['==', ['get', 'part'], 'sarovar'], minzoom: Z3D,
    paint: { 'fill-color': '#3a7fa8', 'fill-opacity': 0.55 } });
  map.addLayer({ id: id + '-outline', type: 'line', source: id, filter: ['in', ['get', 'part'], ['literal', ['sarovar', 'causeway', 'island']]], minzoom: Z3D,
    paint: { 'line-color': '#ffd166', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1.2, 19, 3], 'line-opacity': 0.6, 'line-blur': 0.6 } });
  map.addLayer({ id: id + '-walk', type: 'fill-extrusion', source: id, filter: ['in', ['get', 'part'], ['literal', ['causeway', 'island']]], minzoom: Z3D,
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-opacity': 0.95 } });
  map.addLayer({ id: id + '-gold', type: 'fill-extrusion', source: id, filter: ['in', ['get', 'part'], ['literal', ['sanctum', 'upper', 'dome', 'kiosk']]], minzoom: Z3D,
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'],
      'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true } });
  // Landmark marker: the temple photo in a round frame with Gurus Glow Grace,
  // sitting on the real coordinates. It hands over to the 3D form by z16.5.
  const fade = (a) => ['interpolate', ['linear'], ['zoom'], 15, a, 16.5, 0];
  if (!map.hasImage('harmandir-photo')) {
    const photo = await loadHarmandirMedallion();
    if (photo && !map.hasImage('harmandir-photo')) map.addImage('harmandir-photo', photo, { pixelRatio: 2 });
  }
  map.addLayer({ id: id + '-glow', type: 'circle', source: id + '-pt', maxzoom: 16.5,
    paint: { 'circle-color': '#ffc83d', 'circle-blur': 1, 'circle-opacity': fade(0.55),
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 0.9, 22, 5, 34, 10, 48, 14, 62] } });
  if (map.hasImage('harmandir-photo')) {
    map.addLayer({ id: id + '-dot', type: 'symbol', source: id + '-pt', maxzoom: 16.5,
      layout: { 'icon-image': 'harmandir-photo', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 0.9, 0.42, 6, 0.62, 12, 0.9, 15, 1.05] },
      paint: { 'icon-opacity': fade(1) } });
  } else {
    map.addLayer({ id: id + '-dot', type: 'circle', source: id + '-pt', maxzoom: 16.5,
      paint: { 'circle-color': '#ffd84d', 'circle-opacity': fade(1), 'circle-stroke-color': '#fff4c2', 'circle-stroke-width': 2,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0.9, 7, 5, 9, 10, 12, 14, 14] } });
  }
  map.addLayer({ id: id + '-label', type: 'symbol', source: id + '-pt', minzoom: 3,
    layout: { 'text-field': 'Sri Harmandir Sahib', 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 12, 12, 15, 17, 17], 'text-offset': [0, 1.9],
      'text-anchor': 'top', 'text-allow-overlap': true, 'text-ignore-placement': true, 'text-font': ['Noto Sans Regular'] },
    paint: { 'text-color': '#ffe08a', 'text-halo-color': '#3a2600', 'text-halo-width': 1.6 } });
  const ids = ['-water', '-outline', '-walk', '-gold', '-glow', '-dot', '-label'].map((x) => id + x);
  trackLayers(def, ids);
  for (const x of ['-gold', '-dot', '-glow']) pickLayers.set(id + x, id);
  harmandirPhotoreal(imageryHidden);
  stats[id] = { ...stats[id], features: 1 };
  setCount(def, '1 landmark');
  loaded.set(id, true);
}

/* ------------------------------------------------------------------ */
/* Ported from the Cesium app (2026-11-18): navigation quality (GPS    */
/* jamming context from ADS-B), GDACS alerts, local ADS-B receivers.   */
/* ------------------------------------------------------------------ */
const NAVQ_COLORS = { 'integrity-loss-reported': '#dc2626', 'low-accuracy-reported': '#ff7a00', 'insufficient-samples': '#64748b' };
const NAVQ_OTHER = '#22c55e';
/* Every health layer that carries facility points (Nepal HDX/OSM, global
 * Overture health POIs, the facility hazard-exposure points). */
const FACILITY_SOURCES = () => LAYERS.filter((d) => d.kind === 'facility' || d.kind === 'hazard').map((d) => d.id);
function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi) inside = !inside;
  }
  return inside;
}
function pointInGeom(x, y, g) {
  const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  for (const poly of polys) {
    if (!poly?.[0] || !pointInRing(x, y, poly[0])) continue;
    if (poly.slice(1).some((hole) => pointInRing(x, y, hole))) continue;
    return true;
  }
  return false;
}
function geomBbox(g) {
  let w = 180, s = 90, e = -180, n = -90;
  const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  for (const poly of polys) for (const [x, y] of poly[0] || []) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
}
async function sourceFeatures(id) {
  const src = map.getSource(id);
  if (!src) return [];
  try { const d = typeof src.getData === 'function' ? await src.getData() : src._data; return Array.isArray(d?.features) ? d.features : []; } catch { return []; }
}
function addLegendRow(def, html) {
  const row = document.getElementById('row-' + def.id);
  if (!row || document.getElementById('lg-' + def.id)) return;
  const lg = document.createElement('div');
  lg.className = 'cg-legend';
  lg.id = 'lg-' + def.id;
  lg.style.cssText = 'margin:2px 0 6px 26px;font-size:11px';
  lg.innerHTML = html;
  row.after(lg);
  const ts = document.getElementById('ts-' + def.id); if (ts) ts.style.display = '';
}
async function addNavQuality(def) {
  const id = def.id;
  map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource(id + '-fac', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const color = ['match', ['get', 'state'], ...Object.entries(NAVQ_COLORS).flat(), NAVQ_OTHER];
  map.addLayer({ id: id + '-fill', type: 'fill', source: id, paint: { 'fill-color': color, 'fill-opacity': ['match', ['get', 'state'], 'integrity-loss-reported', 0.42, 'low-accuracy-reported', 0.32, 'insufficient-samples', 0.03, 0.05] } });
  map.addLayer({ id: id + '-outline', type: 'line', source: id, paint: { 'line-color': color, 'line-width': 1, 'line-opacity': ['match', ['get', 'state'], 'integrity-loss-reported', 0.7, 'low-accuracy-reported', 0.6, 0.12] } });
  map.addLayer({ id: id + '-fac', type: 'circle', source: id + '-fac',
    paint: { 'circle-color': 'rgba(255,122,0,0.15)', 'circle-stroke-color': '#ff7a00', 'circle-stroke-width': 2, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 5, 10, 10, 15, 14] } });
  trackLayers(def, [id + '-fill', id + '-outline', id + '-fac']);
  pickLayers.set(id + '-fill', id);
  pickLayers.set(id + '-fac', id);
  addLegendRow(def, `<div><i style="background:${NAVQ_COLORS['integrity-loss-reported']}"></i>GNSS integrity lost (ADS-B NIC 0 &amp; NACp 0, ≥2 aircraft, ≥10%) - jamming-like, cause Not reported</div>
    <div><i style="background:${NAVQ_COLORS['low-accuracy-reported']}"></i>Low position accuracy reported (NACp ≤ 5)</div>
    <div><i style="background:${NAVQ_OTHER}"></i>Accuracy reported, not low</div>
    <div><i style="background:${NAVQ_COLORS['insufficient-samples']}"></i>Too few aircraft samples</div>
    <div><i style="background:transparent;border:2px solid #ff7a00"></i>Health facility inside a degraded cell (card: eyes on the area)</div>
    <div style="opacity:.8">Worldwide 1° cells (0.5° from zoom 6) · rolling adsb.lol + adsb.fi sweep, known GNSS-interference regions first · cause, coverage and route safety Not reported · no cell = no aircraft heard, not "no jamming"</div>`);
  let ctrl = null;
  const refresh = async () => {
    if (wanted.get(id) === false) return;
    ctrl?.abort(); ctrl = new AbortController();
    /* Worldwide: 1-degree cells for the whole planet when zoomed out; from
     * zoom 6 the view's bbox at 0.5 degree. The server sweeps adsb.lol
     * worldwide and caches it, so this is one cheap request. */
    const z = map.getZoom();
    let q = 'scope=world&res=1';
    if (z >= 6) { const b = map.getBounds(); q = `scope=world&res=0.5&bbox=${[b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((v) => v.toFixed(2)).join(',')}`; }
    const r = await fetch(`/api/caregap/navigation-quality?${q}`, { signal: ctrl.signal });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'source unavailable');
    const feats = (j.features || []).map((f) => ({ ...f, properties: { ...f.properties,
      name: `Aircraft navigation quality (${j.cell_deg || 1}° cell)`, observed_at: f.properties.observed_at || 'Not reported',
      note: j.interpretation || 'Reported accuracy only.', source: `${j.source || 'adsb.lol'} (${j.license || 'ODbL'})${j.stale ? ' · STALE' : ''}` } }));
    // Health facilities inside degraded cells.
    const cellDeg = j.cell_deg || 1;
    const bad = new Map();
    for (const f of feats) if (f.properties.state === 'low-accuracy-reported' || f.properties.state === 'integrity-loss-reported') {
      const [x0, y0] = f.geometry.coordinates[0][0]; bad.set(`${Math.round(x0 / cellDeg)},${Math.round(y0 / cellDeg)}`, { f });
    }
    const hits = [];
    const ix = bad.size ? await eyesIndex() : null;
    if (bad.size) {
      let navIter = 0;
      for (const sid of FACILITY_SOURCES()) {
        for (const h of await sourceFeatures(sid)) {
          if (++navIter % 300 === 0) await nextFrame();
          const [x, y] = h.geometry?.coordinates || [];
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          const cell = bad.get(`${Math.floor(x / cellDeg)},${Math.floor(y / cellDeg)}`);
          if (!cell) continue;
          hits.push({ type: 'Feature', geometry: h.geometry, properties: { ...h.properties, name: h.properties?.name || 'Health facility (name not reported)',
            navigation_quality: cell.f.properties.state === 'integrity-loss-reported'
              ? `Inside a ${cellDeg}° cell where ${cell.f.properties.integrity_lost}/${cell.f.properties.adsb_samples} ADS-B aircraft broadcast with GNSS integrity lost (NIC 0, NACp 0) - consistent with jamming, cause Not reported`
              : `Inside a ${cellDeg}° cell where aircraft reported low position accuracy (${cell.f.properties.low_accuracy}/${cell.f.properties.reported} reports NACp ≤ 5)`,
            observed_at: cell.f.properties.observed_at, source_layer: sid, ...(hits.length < 1500 ? eyesFor(ix, x, y) : { eyes_note: 'Eyes-on-area summary computed for the first 1,500 facilities only; zoom in to refresh.' }) } });
          cell.f.properties.facilities_in_cell = (cell.f.properties.facilities_in_cell || 0) + 1;
          if (hits.length > 5000) break;
        }
      }
    }
    map.getSource(id)?.setData({ type: 'FeatureCollection', features: feats });
    map.getSource(id + '-fac')?.setData({ type: 'FeatureCollection', features: hits });
    const low = bad.size;
    const lost = feats.filter((f) => f.properties.state === 'integrity-loss-reported').length;
    stats[id] = { ...stats[id], features: feats.length, enabled: true, low, lost, facilities: hits.length, observed: j.observed_at };
    const sw = j.sweep;
    stats[id].sweep = sw;
    setCount(def, `${feats.length} cells · ${low} degraded (${lost} integrity-loss)${hits.length ? ' · ' + hits.length + ' facilities' : ''}${sw && sw.anchors_planned ? ` · sweep ${sw.anchors_answered}/${sw.anchors_planned}` : ''}`);
  };
  await refresh();
  every(def, def.refreshSec || 60, refresh);
  let t = 0;
  let lastKey = '';
  map.on('moveend', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      // World cells do not change with a pan when zoomed out - only refetch for a new bbox.
      const key = map.getZoom() >= 6 ? map.getBounds().toArray().flat().map((v) => v.toFixed(1)).join(',') : 'world';
      if (key === lastKey || wanted.get(id) === false) return;
      lastKey = key; refresh().catch(() => {});
    }, 2000);
  });
  loaded.set(id, true);
}

/* ------------------------------------------------------------------ */
/* "Eyes on the area" - indirect live signals around a health facility */
/* inside a degraded (GPS jamming) or blackout area: aircraft overhead  */
/* (OpenSky, global), nearest satellite sub-points (Satellites layer),  */
/* military ADS-B, GDACS alerts, quakes and fires already in the app.   */
/* None of these confirm conditions on the ground.                      */
/* ------------------------------------------------------------------ */
const EYES_NOTE = 'Indirect evidence only: aircraft, satellites and alerts near this site do not confirm conditions on the ground, the facility status, or that help can reach it.';
const kmBetween = (x1, y1, x2, y2) => {
  const r = Math.PI / 180, a = Math.sin(((y2 - y1) * r) / 2) ** 2 + Math.cos(y1 * r) * Math.cos(y2 * r) * Math.sin(((x2 - x1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
};
const utcClock = (sec) => (sec ? new Date(sec * 1000).toISOString().slice(11, 19) + ' UTC' : 'Not reported');
let eyesCache = { at: 0, p: null };
function eyesIndex() {
  if (eyesCache.p && Date.now() - eyesCache.at < 55000) return eyesCache.p;
  eyesCache = { at: Date.now(), p: (async () => {
    const grid = new Map();
    let states = [];
    try { const r = await fetch('/api/flights'); if (r.ok) states = (await r.json()).states || []; } catch { /* Not reported */ }
    for (const st of states) {
      const x = Number(st[5]), y = Number(st[6]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || st[8] === true) continue;
      const k = `${Math.floor(x)},${Math.floor(y)}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([x, y, Number(st[4]) || 0, String(st[1] || st[0] || '').trim()]);
    }
    const pts = async (sid) => (await sourceFeatures(sid)).filter((f) => f.geometry?.type === 'Point' && Number.isFinite(f.geometry.coordinates?.[0]))
      .map((f) => ({ x: f.geometry.coordinates[0], y: f.geometry.coordinates[1], p: f.properties || {} }));
    return { grid, flightsOk: states.length > 0, sats: await pts('live-satellites'), mil: await pts('live-military'),
      gdacs: await pts('gdacs-alerts'), quakes: await pts('live-earthquakes'), fires: await pts('live-fires') };
  })() };
  return eyesCache.p;
}
function planesNear(ix, x, y, km) {
  const d = Math.ceil(km / 100) + 0;
  let n = 0, last = 0;
  for (let i = Math.floor(x) - d; i <= Math.floor(x) + d; i++) for (let j = Math.floor(y) - d; j <= Math.floor(y) + d; j++) {
    for (const p of ix.grid.get(`${i},${j}`) || []) if (kmBetween(x, y, p[0], p[1]) <= km) { n++; if (p[2] > last) last = p[2]; }
  }
  return { n, last };
}
function eyesFor(ix, x, y) {
  const pl = planesNear(ix, x, y, 50);
  const out = {
    eyes_planes_overhead: ix.flightsOk ? `${pl.n} aircraft within 50 km now` : 'Not reported (flight feed unavailable)',
    eyes_planes_last_seen: pl.n ? utcClock(pl.last) : 'Not reported',
  };
  if (ix.sats.length) {
    let d1 = Infinity, n1 = '', d2 = Infinity, n2 = '', d3 = Infinity, n3 = '';
    for (let i = 0; i < ix.sats.length; i++) {
      const s = ix.sats[i];
      const d = kmBetween(x, y, s.x, s.y);
      if (d < d1) {
        d3 = d2; n3 = n2; d2 = d1; n2 = n1; d1 = d; n1 = s.p.name || 'Satellite';
      } else if (d < d2) {
        d3 = d2; n3 = n2; d2 = d; n2 = s.p.name || 'Satellite';
      } else if (d < d3) {
        d3 = d; n3 = s.p.name || 'Satellite';
      }
    }
    const near = [];
    if (d1 < Infinity) near.push(`${n1} (${Math.round(d1)} km to sub-point)`);
    if (d2 < Infinity) near.push(`${n2} (${Math.round(d2)} km to sub-point)`);
    if (d3 < Infinity) near.push(`${n3} (${Math.round(d3)} km to sub-point)`);
    out.eyes_satellites_nearest = near.join('; ');
  } else out.eyes_satellites_nearest = 'Not reported (Satellites layer off or not loaded)';
  const within = (list, km) => list.filter((o) => kmBetween(x, y, o.x, o.y) <= km);
  const sig = [];
  const mil = within(ix.mil, 150).length; if (mil) sig.push(`${mil} military ADS-B aircraft within 150 km`);
  const g = within(ix.gdacs, 300); if (g.length) sig.push(`GDACS: ${g.slice(0, 2).map((o) => o.p.name || o.p.eventname || 'alert').join('; ')}`);
  const q = within(ix.quakes, 200).length; if (q) sig.push(`${q} earthquake(s) past day within 200 km`);
  const f = within(ix.fires, 25).length; if (f) sig.push(`${f} active fire detection(s) within 25 km`);
  out.eyes_other_signals = sig.join(' · ') || 'None reported by the layers that are on';
  out.eyes_note = EYES_NOTE;
  return out;
}

/* ------------------------------------------------------------------ */
/* Blackout areas - plane coverage.                                     */
/*  Power: ORNL ODIN live county outages (United States utilities that */
/*   report to ODIN only). Elsewhere power outages are Not reported.   */
/*  Communications: IODA (Georgia Tech) country-level internet outage  */
/*   events, ongoing in the last 2 h. The affected area inside the     */
/*   country is Not reported, so the country is outlined, not filled,  */
/*   and its hospitals are not ringed.                                  */
/* ------------------------------------------------------------------ */
const ODIN_URL = 'https://ornl.opendatasoft.com/api/explore/v2.1/catalog/datasets/odin-real-time-outages-county/exports/geojson?select=communitydescriptor,county,state,name,metersaffected,cause,reportedstarttime,estimatedrestorationtime,geom';
const NE_COUNTRIES_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson';
async function addBlackout(def) {
  const id = def.id;
  for (const sfx of ['', '-comms', '-commspt', '-planes', '-fac']) map.addSource(id + sfx, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: id + '-fill', type: 'fill', source: id, paint: { 'fill-color': '#7c3aed', 'fill-opacity': ['interpolate', ['linear'], ['to-number', ['get', 'customers_out'], 0], 0, 0.12, 1000, 0.3, 20000, 0.5] } });
  map.addLayer({ id: id + '-outline', type: 'line', source: id, paint: { 'line-color': '#c4b5fd', 'line-width': 1.2 } });
  map.addLayer({ id: id + '-comms', type: 'line', source: id + '-comms', paint: { 'line-color': '#f472b6', 'line-width': 1.6, 'line-dasharray': [2, 2] } });
  map.addLayer({ id: id + '-commspt', type: 'circle', source: id + '-commspt',
    paint: { 'circle-color': 'rgba(244,114,182,0.25)', 'circle-stroke-color': '#f472b6', 'circle-stroke-width': 2, 'circle-radius': 9 } });
  map.addLayer({ id: id + '-planes', type: 'circle', source: id + '-planes', minzoom: 3,
    paint: { 'circle-color': '#7dd3fc', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 2.5, 9, 5], 'circle-stroke-color': '#0b1420', 'circle-stroke-width': 1 } });
  map.addLayer({ id: id + '-fac', type: 'circle', source: id + '-fac',
    paint: { 'circle-color': 'rgba(196,181,253,0.18)', 'circle-stroke-color': '#a78bfa', 'circle-stroke-width': 2, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 5, 10, 10, 15, 14] } });
  trackLayers(def, [id + '-fill', id + '-outline', id + '-comms', id + '-commspt', id + '-planes', id + '-fac']);
  for (const x of ['-fill', '-commspt', '-planes', '-fac']) pickLayers.set(id + x, id);
  addLegendRow(def, `<div><i style="background:#7c3aed"></i>Power outage area - ORNL ODIN (US counties; darker = more customers out)</div>
    <div><i style="background:transparent;border:2px dashed #f472b6"></i>Internet outage signal - IODA (country level; area inside Not reported)</div>
    <div><i style="background:#7dd3fc"></i>Aircraft over a power-outage area now (OpenSky)</div>
    <div><i style="background:transparent;border:2px solid #a78bfa"></i>Health facility inside a power-outage area</div>
    <div style="opacity:.8">Power outages outside ODIN coverage: Not reported. Planes and satellites overhead do not confirm conditions on the ground.</div>`);
  let areas = [], comms = [], countries = null, fetched = 0;
  const loadSources = async () => {
    fetched = Date.now();
    try {
      const j = await (await fetch(ODIN_URL)).json();
      const by = new Map();
      for (const f of j.features || []) {
        const p = f.properties || {}; const key = p.communitydescriptor || (p.county + ',' + p.state);
        let a = by.get(key);
        if (!a) { a = { geometry: f.geometry, county: p.county || 'Not reported', state: p.state || 'Not reported', out: 0, n: 0, utilities: new Set(), causes: new Set(), start: null, ert: null }; by.set(key, a); }
        a.out += Number(p.metersaffected) || 0; a.n++;
        if (p.name) a.utilities.add(String(p.name).replace(/,\d+$/, ''));
        if (p.cause) a.causes.add(p.cause);
        if (p.reportedstarttime && (!a.start || p.reportedstarttime < a.start)) a.start = p.reportedstarttime;
        if (p.estimatedrestorationtime) a.ert = p.estimatedrestorationtime;
      }
      areas = [...by.values()].map((a) => ({ ...a, bbox: geomBbox(a.geometry) }));
      stats[id] = { ...stats[id], power_error: null };
    } catch (e) { stats[id] = { ...stats[id], power_error: String(e.message || e) }; }
    // IODA endpoint blocks browser CORS; short-circuit cleanly to avoid recurring console/HUD errors.
    comms = [];
    stats[id] = { ...stats[id], comms_error: null, comms_note: 'Not reported' };
  };
  const refresh = async () => {
    if (wanted.get(id) === false) return;
    if (!fetched || Date.now() - fetched > 600000) await loadSources();
    eyesCache.at = 0;
    const ix = await eyesIndex();
    const facPts = [];
    for (const sid of FACILITY_SOURCES()) for (const h of await sourceFeatures(sid)) {
      const c = h.geometry?.coordinates; if (h.geometry?.type === 'Point' && Number.isFinite(c?.[0]) && Number.isFinite(c?.[1])) facPts.push([c[0], c[1], h, sid]);
    }
    const planes = [], facs = [];
    const feats = [];
    let blackoutIter = 0;
    for (const a of areas) {
      const [w, s, e, n] = a.bbox;
      let count = 0, last = 0;
      for (let i = Math.floor(w); i <= Math.floor(e); i++) for (let j = Math.floor(s); j <= Math.floor(n); j++) for (const p of ix.grid.get(`${i},${j}`) || []) {
        if (!pointInGeom(p[0], p[1], a.geometry)) continue;
        count++; if (p[2] > last) last = p[2];
        if (planes.length < 4000) planes.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[0], p[1]] }, properties: { name: p[3] || 'Aircraft', over: `Power outage area: ${a.county}, ${a.state}`, last_seen: utcClock(p[2]), source: 'OpenSky (global ADS-B)', note: 'An aircraft overhead does not confirm conditions on the ground.' } });
      }
      let fc = 0;
      for (const [x, y, h, sid] of facPts) {
        if (++blackoutIter % 300 === 0) await nextFrame();
        if (!(x >= w && x <= e && y >= s && y <= n) || !pointInGeom(x, y, a.geometry)) continue;
        fc++;
        if (facs.length < 3000) facs.push({ type: 'Feature', geometry: h.geometry, properties: { ...h.properties, name: h.properties?.name || 'Health facility (name not reported)',
          power_outage: `Inside a reported power-outage area: ${a.county}, ${a.state} (${a.out} customers out)`, outage_source: 'ORNL ODIN', source_layer: sid, ...(facs.length < 1500 ? eyesFor(ix, x, y) : { eyes_note: 'Eyes-on-area summary computed for the first 1,500 facilities only.' }) } });
      }
      feats.push({ type: 'Feature', geometry: a.geometry, properties: {
        name: `Power outage - ${a.county}, ${a.state}`, customers_out: a.out, incidents: a.n, utilities: [...a.utilities].slice(0, 4).join('; ') || 'Not reported',
        cause: [...a.causes].join('; ') || 'Not reported', started: a.start || 'Not reported', restoration_estimate: a.ert || 'Not reported',
        planes_overhead_now: count, planes_last_seen: last ? utcClock(last) : 'Not reported', hospitals_affected: fc,
        source: 'ORNL ODIN (outages) · OpenSky (aircraft)', note: 'Aircraft overhead do not confirm conditions on the ground. Power-outage coverage: US utilities reporting to ODIN only; elsewhere Not reported.' } });
    }
    const commsLines = [], commsPts = [];
    for (const c of comms) {
      if (c.geometry) commsLines.push({ type: 'Feature', geometry: c.geometry, properties: { name: c.name } });
      if (!c.label || !Number.isFinite(c.label[0])) continue;
      const pl = c.geometry ? (() => { let n = 0, last = 0; const [w, s, e, nn] = geomBbox(c.geometry);
        for (let i = Math.floor(w); i <= Math.floor(e); i++) for (let j = Math.floor(s); j <= Math.floor(nn); j++) for (const p of ix.grid.get(`${i},${j}`) || []) if (pointInGeom(p[0], p[1], c.geometry)) { n++; if (p[2] > last) last = p[2]; }
        return { n, last }; })() : { n: 0, last: 0 };
      commsPts.push({ type: 'Feature', geometry: { type: 'Point', coordinates: c.label }, properties: {
        name: `Internet outage signal - ${c.name}`, signal: `IODA ${[...c.sources].join(', ')} (score ${Math.round(c.score)})`, started: utcClock(c.start),
        affected_area: 'Not reported (country-level signal; the part of the country affected is unknown)', planes_over_country_now: ix.flightsOk ? pl.n : 'Not reported',
        planes_last_seen: pl.last ? utcClock(pl.last) : 'Not reported', hospitals_affected: 'Not reported (area inside the country unknown)',
        source: 'IODA, Georgia Tech (internet outages) · OpenSky (aircraft)', note: 'An outage signal is not confirmation of a communications blackout; aircraft overhead do not confirm ground conditions.' } });
    }
    map.getSource(id)?.setData({ type: 'FeatureCollection', features: feats });
    map.getSource(id + '-comms')?.setData({ type: 'FeatureCollection', features: commsLines });
    map.getSource(id + '-commspt')?.setData({ type: 'FeatureCollection', features: commsPts });
    map.getSource(id + '-planes')?.setData({ type: 'FeatureCollection', features: planes });
    map.getSource(id + '-fac')?.setData({ type: 'FeatureCollection', features: facs });
    const totalFac = feats.reduce((t, f) => t + f.properties.hospitals_affected, 0);
    stats[id] = { ...stats[id], features: feats.length + commsPts.length, enabled: true, power_areas: feats.length, comms_countries: commsPts.length, planes: planes.length, facilities: totalFac };
    setCount(def, `${feats.length} power · ${commsPts.length} internet · ${planes.length} planes · ${totalFac} facilities`);
  };
  await refresh();
  every(def, def.refreshSec || 60, refresh);
  loaded.set(id, true);
}

const GDACS_URL = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;DR;WF&alertlevel=green;orange;red';
const GDACS_COLOR = ['match', ['get', 'alertlevel'], 'Red', '#ef4444', 'Orange', '#f97316', '#22c55e'];
let gdacsAll = [];
async function addGdacs(def) {
  const id = def.id;
  map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: id + '-ring', type: 'circle', source: id,
    paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': GDACS_COLOR, 'circle-stroke-width': 2.2,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['match', ['get', 'alertlevel'], 'Red', 11, 'Orange', 8, 6], 8, ['match', ['get', 'alertlevel'], 'Red', 22, 'Orange', 16, 12]] } });
  map.addLayer({ id: id + '-dot', type: 'circle', source: id, paint: { 'circle-color': GDACS_COLOR, 'circle-radius': 3.5, 'circle-stroke-color': '#0b1420', 'circle-stroke-width': 1 } });
  map.addLayer({ id: id + '-labels', type: 'symbol', source: id, minzoom: 3,
    layout: { 'text-field': ['concat', ['get', 'eventtype'], ' · ', ['get', 'alertlevel']], 'text-size': 10, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'text-color': '#fde68a', 'text-halo-color': '#1f1300', 'text-halo-width': 1.2 } });
  trackLayers(def, [id + '-ring', id + '-dot', id + '-labels']);
  pickLayers.set(id + '-ring', id); pickLayers.set(id + '-dot', id);
  addLegendRow(def, `<div><i style="background:#ef4444"></i>Red alert</div><div><i style="background:#f97316"></i>Orange</div><div><i style="background:#22c55e"></i>Green</div>
    <div style="opacity:.8">GDACS (EC JRC / UN OCHA) · EQ quake, TC cyclone, FL flood, VO volcano, DR drought, WF wildfire</div>`);
  const refresh = async () => {
    const j = await (await fetch(GDACS_URL)).json();
    gdacsAll = (j.features || []).filter((f) => f?.geometry?.type === 'Point').map((f) => {
      const p = f.properties || {};
      return { type: 'Feature', geometry: { type: 'Point', coordinates: f.geometry.coordinates.slice(0, 2) }, properties: {
        name: (p.name || p.eventname || 'GDACS event').slice(0, 120), eventtype: p.eventtype || 'Not reported', alertlevel: p.alertlevel || 'Not reported',
        country: p.country || 'Not reported', fromdate: p.fromdate || 'Not reported', todate: p.todate || 'Not reported', iscurrent: String(p.iscurrent ?? 'Not reported'),
        severity: p.severitydata?.severitytext || 'Not reported',
        report: Number.isFinite(Number(p.eventid)) ? `https://www.gdacs.org/report.aspx?eventid=${p.eventid}&episodeid=${p.episodeid}&eventtype=${p.eventtype}` : 'Not reported',
        source: 'GDACS', _from: Date.parse(p.fromdate) || null, _to: Date.parse(p.todate) || null } };
    });
    applyGdacsTime();
    stats[id] = { ...stats[id], features: gdacsAll.length, enabled: true };
    setCount(def, gdacsAll.length);
  };
  await refresh();
  every(def, def.refreshSec || 900, refresh);
  loaded.set(id, true);
}
function applyGdacsTime() {
  const t = scrub.targetMs();
  const feats = scrub.offset === 0 ? gdacsAll : gdacsAll.filter((f) => (f.properties._from == null || f.properties._from <= t) && (f.properties._to == null || f.properties._to >= t - 86400000));
  map.getSource('gdacs-alerts')?.setData({ type: 'FeatureCollection', features: feats });
}

async function addLocalAdsb(def) {
  const id = def.id;
  const r = await fetch('/api/local-receivers/aircraft');
  const j = await r.json().catch(() => ({}));
  if (!j.configured) {
    stats[id] = { error: 'needs LOCAL_RECEIVER_FEEDS in .env', enabled: true };
    setCount(def, 'needs receiver');
    loaded.set(id, true);
    return;
  }
  map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: id + '-dots', type: 'circle', source: id, paint: { 'circle-color': '#e879f9', 'circle-radius': 4, 'circle-stroke-color': '#2a0a2e', 'circle-stroke-width': 1 } });
  trackLayers(def, [id + '-dots']);
  pickLayers.set(id + '-dots', id);
  const refresh = async () => {
    const d = await (await fetch('/api/local-receivers/aircraft')).json();
    const feats = (d.records || []).filter((a) => Number.isFinite(a.lat) && Number.isFinite(a.lon)).map((a) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
      properties: { name: (a.flight || a.hex || 'Aircraft').toString().trim(), hex: a.hex || 'Not reported', altitude_ft: a.alt_baro ?? 'Not reported', source: 'Local receiver' } }));
    map.getSource(id)?.setData({ type: 'FeatureCollection', features: feats });
    stats[id] = { ...stats[id], features: feats.length, enabled: true };
    setCount(def, feats.length);
  };
  await refresh();
  every(def, def.refreshSec || 10, refresh);
  loaded.set(id, true);
}

/* ------------------------------------------------------------------ */
/* 4D time scrubber (ported from caregapPanel.js): -24 h replay to     */
/* +6 h forecast. Drives the weather radar / IR / lightning frames,    */
/* the USGS earthquakes and GDACS by their own timestamps. Nothing     */
/* is extrapolated: a layer with no frame for that time keeps its      */
/* nearest earlier frame and says so.                                  */
/* ------------------------------------------------------------------ */
let quakeCache = null;
const scrub = {
  offset: 0, timer: null,
  targetMs() { return Date.now() + this.offset * 3600000; },
};
function nearestFrame(times, target) {
  let best = null;
  for (const t of times) { const ms = Date.parse(String(t).endsWith('Z') || /[+-]\d\d:?\d\d$/.test(String(t)) ? t : t + 'Z'); if (Number.isFinite(ms) && ms <= target) best = t; }
  return best ?? times[0];
}
function apply4DTime(hrs) {
  scrub.offset = Number(hrs) || 0;
  const target = scrub.targetMs();
  const lab = document.getElementById('t4d-label');
  const sign = scrub.offset > 0 ? `+${scrub.offset}h Forecast` : scrub.offset < 0 ? `${scrub.offset}h Replay` : 'LIVE (T+0h)';
  const notes = [];
  for (const [lid, st] of weatherState) {
    if (!st.times?.length) continue;
    const t = scrub.offset === 0 ? st.times[st.times.length - 1] : nearestFrame(st.times, target);
    const def = [...LAYERS, ...LIVE].find((d) => d.id === lid);
    if (def && t !== st.time) { setWeatherTime(def, t); updateTimeSlider(def, st.times, t); }
    notes.push(`${lid.replace('weather-', '')} ${String(t).slice(11, 16)}Z`);
  }
  if (quakeCache && map.getSource('live-earthquakes')) {
    const feats = scrub.offset >= 0 ? quakeCache.features : quakeCache.features.filter((f) => Number(f.properties?.time) <= target);
    map.getSource('live-earthquakes').setData({ ...quakeCache, features: feats });
    notes.push(`quakes ${feats.length}`);
  }
  if (gdacsAll.length) { applyGdacsTime(); }
  if (scrub.offset > 0) notes.push('forecast frames Not reported - showing latest');
  if (lab) lab.textContent = `◷ 4D: ${sign}`;
  const nt = document.getElementById('t4d-note');
  if (nt) nt.textContent = new Date(target).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' + (notes.length ? ' · ' + notes.join(' · ') : ' · no time-stamped layer on');
  window.__scrub4d = { offset: scrub.offset, target, notes };
}
function build4DScrubber() {
  if (document.getElementById('t4d')) return;
  const bar = document.createElement('div');
  bar.id = 't4d';
  bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:34px;z-index:20;display:flex;align-items:center;gap:8px;padding:5px 10px;border-radius:8px;background:rgba(15,23,42,.9);border:1px solid rgba(56,189,248,.35);color:#bae6fd;font:11px/1.3 system-ui,sans-serif;max-width:min(640px,92vw)';
  bar.innerHTML = `<span id="t4d-label" style="font-weight:700;min-width:120px">◷ 4D Time: LIVE (T+0h)</span>
    <input id="t4d-range" type="range" min="-24" max="6" step="1" value="0" style="flex:1;min-width:140px;accent-color:#38bdf8;cursor:pointer" aria-label="4D Spatiotemporal Time Scrubber (-24h Past to +6h Future)">
    <button id="t4d-live" type="button" style="cursor:pointer;font-size:11px;padding:1px 6px;border-radius:4px;border:1px solid #34d399;background:rgba(16,185,129,.2);color:#d1fae5">LIVE</button>
    <button id="t4d-play" type="button" style="cursor:pointer;font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;border:1px solid #38bdf8;background:rgba(56,189,248,.18);color:#e0f2fe">▶ 4D</button>
    <span id="t4d-note" style="opacity:.8;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px"></span>`;
  document.body.append(bar);
  // Narrow screens: the layer panel is a bottom sheet (46vh) - sit above it.
  const mq = window.matchMedia('(max-width: 640px)');
  const place = () => { bar.style.bottom = mq.matches ? 'calc(46vh + 14px)' : '34px'; };
  place(); mq.addEventListener?.('change', place);
  const range = bar.querySelector('#t4d-range'), play = bar.querySelector('#t4d-play');
  range.addEventListener('input', () => apply4DTime(range.value));
  bar.querySelector('#t4d-live').addEventListener('click', () => { if (scrub.timer) { clearInterval(scrub.timer); scrub.timer = null; play.textContent = '▶ 4D'; } range.value = '0'; apply4DTime(0); });
  play.addEventListener('click', () => {
    if (scrub.timer) { clearInterval(scrub.timer); scrub.timer = null; play.textContent = '▶ 4D'; return; }
    play.textContent = '❚❚ 4D';
    let cur = Number(range.value); if (cur >= 6) cur = -24;
    scrub.timer = setInterval(() => { cur += 2; if (cur > 6) cur = -24; range.value = String(cur); apply4DTime(cur); }, 1200);
  });
  apply4DTime(0);
}

/* Keyboard zoom, as src/camera.js: + / = / PageUp in, - / _ / PageDown out.
 * Ignored while typing in an input, textarea, select or editable element. */
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  const zin = e.key === '+' || e.key === '=' || e.key === 'PageUp';
  const zout = e.key === '-' || e.key === '_' || e.key === 'PageDown';
  if (!zin && !zout) return;
  e.preventDefault();
  e.stopPropagation(); // the map's own keyboard handler would zoom a second time
  map.easeTo({ zoom: map.getZoom() + (zin ? 1 : -1), duration: 250 });
}, true);

async function loadLiveLayer(def) {
  if (def.kind === 'keyed') {
    let configured = false;
    try { configured = !!(await (await fetch('/api/mapillary/status')).json()).configured; } catch { /* down */ }
    stats[def.id] = { error: configured ? 'token present - viewer not ported' : 'needs MAPILLARY token in .env', enabled: true };
    setCount(def, configured ? 'token set' : 'needs token');
    say(def.name + (configured ? ': token present; the street-level viewer is not ported yet' : ': needs a Mapillary token (.env)'), !configured);
    loaded.set(def.id, true);
    return;
  }
  try {
    if (def.feed === 'harmandir') { await addHarmandir(def); return; }
    if (def.feed === 'navquality') { await addNavQuality(def); return; }
    if (def.feed === 'blackout') { await addBlackout(def); return; }
    if (def.feed === 'gdacs') { await addGdacs(def); return; }
    if (def.feed === 'localadsb') { await addLocalAdsb(def); return; }
    if (def.feed === 'gurdwaras') { await addGurdwaras(def); return; }
    if (def.feed === 'earthquakes') {
      const url = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson';
      map.addSource('live-earthquakes', { type: 'geojson', data: url, cluster: true, clusterRadius: 38, clusterMaxZoom: MARKER_CUTOFF_ZOOM - 1 });
      addClusterChips(def.id, 'live-earthquakes', def.kind);
      // M>=5.0 drawn as significant, like the Cesium layer — with the icons, not below the cutoff.
      map.addLayer({ id: 'live-earthquakes-sig', type: 'circle', source: 'live-earthquakes',
        minzoom: MARKER_CUTOFF_ZOOM,
        filter: ['all', unclusteredFilter, ['>=', ['to-number', ['coalesce', ['get', 'mag'], 0]], 5]],
        paint: { 'circle-color': 'rgba(244,114,182,0.18)', 'circle-stroke-color': '#f472b6', 'circle-stroke-width': 1.6,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 8, 6, 18, 10, 30] } });
      const magFactor = ['max', 0.55, ['min', 2.4, ['/', ['to-number', ['coalesce', ['get', 'mag'], 1]], 3]]];
      map.addLayer({ id: 'live-earthquakes-icons', type: 'symbol', source: 'live-earthquakes',
        minzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter,
        layout: pointIconLayout('hazard-quake',
          ['interpolate', ['linear'], ['zoom'], 0.9, ['*', 0.14, magFactor], 6, ['*', 0.20, magFactor], 10, ['*', 0.26, magFactor]]) });
      map.addLayer({ id: 'live-earthquakes-labels', type: 'symbol', source: 'live-earthquakes',
        minzoom: MARKER_CUTOFF_ZOOM, filter: unclusteredFilter,
        layout: { 'text-field': ['concat', 'M', ['to-string', ['coalesce', ['get', 'mag'], '?']]], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true },
        paint: { 'text-color': '#ffd6e8', 'text-halo-color': '#2b0716', 'text-halo-width': 1.3 } });
      trackLayers(def, ['live-earthquakes-clusters', 'live-earthquakes-singles', 'live-earthquakes-sig', 'live-earthquakes-icons', 'live-earthquakes-labels']);
      stats[def.id] = { features: 'live', enabled: true };
      fetch(url).then((r) => r.json()).then((j) => { quakeCache = j; if (scrub.offset < 0) apply4DTime(scrub.offset); stats[def.id].features = j.features?.length ?? 0; setCount(def, stats[def.id].features); }).catch(() => {});
      every(def, 60, async () => {
        const j = await (await fetch(url + '?t=' + Date.now())).json();
        quakeCache = j;
        if (scrub.offset < 0) apply4DTime(scrub.offset); else map.getSource('live-earthquakes')?.setData(j);
        stats[def.id].features = j.features?.length ?? 0;
        setCount(def, stats[def.id].features);
      });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'flights') {
      const ids = clusteredPoints(def, 'live-flights', { type: 'FeatureCollection', features: [] }, { radius: 34, iconSize: POINT_ICON_SIZE, rotate: true, labels: true });
      trackLayers(def, ids);
      let liveFlightBase = [];
      let liveFlightAt = 0;
      const poll = async () => {
        try {
          const r = await fetch('/api/flights');
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const payload = await r.json();
          const features = (payload.states || [])
            .filter((row) => Number.isFinite(row[5]) && Number.isFinite(row[6]))
            .map((row) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [row[5], row[6]] },
              properties: { name: String(row[1] || row[0] || '').trim(), _icon: 'aircraft', rotate: Number.isFinite(row[10]) ? row[10] : 0,
                origin_country: row[2] || '', altitude_m: row[7] ?? '', velocity_ms: row[9] ?? '', icao24: row[0] || '' } }));
          liveFlightBase = features;
          liveFlightAt = Date.now();
          map.getSource('live-flights')?.setData({ type: 'FeatureCollection', features });
          stats['live-flights'] = { features: features.length, enabled: stats['live-flights']?.enabled !== false };
          setCount(def, features.length);
        } catch (e) {
          stats['live-flights'] = { error: String(e.message || e), enabled: true };
          setCount(def, 'rate-limited');
        }
      };
      poll();
      refreshTimers.set(def.id, setInterval(() => { if (stats[def.id]?.enabled !== false) poll(); }, (def.refreshSec || 45) * 1000));
      /* Smooth dead-reckoning flight animation between 45 s OpenSky polls:
       * advances each airborne jet along its live heading and velocity. */
      const animTimer = setInterval(() => {
        if (document.hidden || gestureMoving || stats['live-flights']?.enabled === false || !liveFlightBase.length) return;
        const dt = Math.min(60, (Date.now() - liveFlightAt) / 1000);
        if (dt <= 0.5) return;
        const moved = liveFlightBase.map((f) => {
          const v = Number(f.properties.velocity_ms);
          if (!Number.isFinite(v) || v < 10) return f;
          const [lon0, lat0] = f.geometry.coordinates;
          const rad = (Number(f.properties.rotate) || 0) * (Math.PI / 180);
          const dist = v * dt;
          const lat = Math.max(-85, Math.min(85, lat0 + (dist * Math.cos(rad)) / 111320));
          const cosLat = Math.max(0.15, Math.cos(lat0 * Math.PI / 180));
          let lon = lon0 + (dist * Math.sin(rad)) / (111320 * cosLat);
          if (lon > 180) lon -= 360; else if (lon < -180) lon += 360;
          return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: f.properties };
        });
        map.getSource('live-flights')?.setData({ type: 'FeatureCollection', features: moved });
      }, 2000);
      refreshTimers.set(def.id + ':anim', animTimer);
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'military' || def.feed === 'awareness') {
      const r = await feeds.military();
      if (def.feed === 'military') {
        trackLayers(def, clusteredPoints(def, def.id, r.features, { radius: 34, iconSize: POINT_ICON_SIZE, rotate: true }));
      } else {
        map.addSource(def.id, { type: 'geojson', data: r.features });
        map.addLayer({ id: def.id + '-heat', type: 'heatmap', source: def.id,
          paint: { 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 1, 14, 8, 40], 'heatmap-opacity': 0.7,
            'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.2, '#78350f', 0.5, '#d97706', 0.8, '#fbbf24', 1, '#fff7d6'] } });
        trackLayers(def, [def.id + '-heat']);
      }
      stats[def.id] = { features: r.raw, enabled: true, note: def.feed === 'awareness' ? 'derived density, not a threat assessment' : '' };
      setCount(def, r.raw);
      every(def, def.refreshSec || 30, async () => {
        const n = await feeds.military();
        map.getSource(def.id)?.setData(n.features);
        stats[def.id].features = n.raw; setCount(def, n.raw);
      });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'globalSatellites') {
      const r = await feeds.globalSatellites();
      map.addSource(def.id, { type: 'geojson', data: r.features });
      map.addLayer({ id: def.id + '-ring', type: 'circle', source: def.id,
        paint: { 'circle-radius': 13, 'circle-color': 'rgba(168,85,247,0.28)', 'circle-stroke-color': '#ffd166', 'circle-stroke-width': 2 } });
      map.addLayer({ id: def.id + '-icons', type: 'symbol', source: def.id,
        layout: { ...pointIconLayout('satellite', 0.34),
          'text-field': ['concat', '#', ['to-string', ['get', 'rank']], ' ', ['get', 'iso2']], 'text-size': 10, 'text-font': ['Noto Sans Regular'],
          'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-optional': true },
        paint: { 'text-color': '#ffe2a8', 'text-halo-color': '#120e06', 'text-halo-width': 1.4 } });
      pickLayers.set(def.id + '-ring', def.id);
      trackLayers(def, [def.id + '-ring', def.id + '-icons']);
      window.__globalSatItems = r.items;
      stats[def.id] = { features: r.raw, enabled: true, generatedAt: r.generatedAt };
      setCount(def, `${r.raw} sites`);
      every(def, def.refreshSec, async () => {
        const n = await feeds.globalSatellites();
        map.getSource(def.id)?.setData(n.features);
        window.__globalSatItems = n.items;
        setCount(def, `${n.raw} sites`);
      });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'satellites' || def.feed === 'starlink') {
      await addSatellites(def, def.feed === 'starlink');
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'disasterEo') {
      await addDisasterEo(def);
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'orbits') {
      const r = await feeds.satelliteOrbits();
      trackLayers(def, await addLines(def, r.features, '#c7d2fe', 1.1, [2, 2]));
      stats[def.id] = { features: r.raw, enabled: true };
      setCount(def, r.raw);
      every(def, def.refreshSec, async () => { const n = await feeds.satelliteOrbits(); map.getSource(def.id)?.setData(n.features); });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'perimeters') {
      const r = await feeds.perimeterPolygons();
      map.addSource(def.id + '-poly', { type: 'geojson', data: r.polygons });
      map.addLayer({ id: def.id + '-fill', type: 'fill', source: def.id + '-poly', paint: { 'fill-color': '#ef4444', 'fill-opacity': 0.32 } });
      map.addLayer({ id: def.id + '-outline', type: 'line', source: def.id + '-poly', paint: { 'line-color': '#ff8a80', 'line-width': 1.4 } });
      pickLayers.set(def.id + '-fill', def.id);
      const ids = [def.id + '-fill', def.id + '-outline', ...clusteredPoints(def, def.id, r.points, { radius: 30, iconSize: 0.42 })];
      trackLayers(def, ids);
      stats[def.id] = { features: r.raw, enabled: true };
      setCount(def, r.raw);
      let perimAbort = null;
      every(def, def.refreshSec, async () => {
        perimAbort?.abort();
        const ac = new AbortController();
        perimAbort = ac;
        try {
          const n = await feeds.perimeterPolygons({ signal: ac.signal });
          if (ac.signal.aborted) return;
          if (!n.changed) return;
          map.getSource(def.id + '-poly')?.setData(n.polygons);
          map.getSource(def.id)?.setData(n.points);
          stats[def.id].features = n.raw;
          setCount(def, n.raw);
        } catch (err) {
          if (err?.name === 'AbortError') return;
          throw err;
        }
      });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'cyclones') {
      const r = await feeds.cyclonesFull();
      map.addSource(def.id + '-cone', { type: 'geojson', data: r.cones });
      map.addLayer({ id: def.id + '-cone', type: 'fill', source: def.id + '-cone', paint: { 'fill-color': '#7fe6ed', 'fill-opacity': 0.22 } });
      map.addSource(def.id + '-track', { type: 'geojson', data: r.tracks });
      map.addLayer({ id: def.id + '-track', type: 'line', source: def.id + '-track', paint: { 'line-color': '#7fe6ed', 'line-width': 2, 'line-dasharray': [2, 1.5] } });
      map.addSource(def.id + '-fc', { type: 'geojson', data: r.forecast });
      map.addLayer({ id: def.id + '-fc', type: 'circle', source: def.id + '-fc', paint: { 'circle-color': '#7fe6ed', 'circle-radius': 4, 'circle-stroke-color': '#0b1420', 'circle-stroke-width': 1 } });
      map.addSource(def.id, { type: 'geojson', data: r.centers });
      map.addLayer({ id: def.id + '-icons', type: 'symbol', source: def.id, layout: pointIconLayout('hazard-cyclone', 0.34) });
      ['-cone', '-track', '-fc'].forEach((x) => pickLayers.set(def.id + x, def.id));
      trackLayers(def, [def.id + '-cone', def.id + '-track', def.id + '-fc', def.id + '-icons']);
      stats[def.id] = { features: r.raw, enabled: true, note: r.coverage };
      setCount(def, r.raw ? r.raw : '0 active');
      every(def, def.refreshSec, async () => {
        const n = await feeds.cyclonesFull();
        map.getSource(def.id + '-cone')?.setData(n.cones); map.getSource(def.id + '-track')?.setData(n.tracks);
        map.getSource(def.id + '-fc')?.setData(n.forecast); map.getSource(def.id)?.setData(n.centers);
        setCount(def, n.raw ? n.raw : '0 active');
      });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'windlines') {
      const r = await feeds.windStreamlines();
      map.addSource(def.id, { type: 'geojson', data: r.features });
      map.addLayer({ id: def.id + '-glow', type: 'line', source: def.id,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['interpolate', ['linear'], ['get', 'speed'], 0, '#38bdf8', 6, '#34d399', 12, '#facc15', 18, '#fb923c', 25, '#f43f5e'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.2, 6, 4.5],
          'line-blur': 2.5,
          'line-opacity': 0.28,
        } });
      map.addLayer({ id: def.id + '-lines', type: 'line', source: def.id,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['interpolate', ['linear'], ['get', 'speed'], 0, '#7dd3fc', 6, '#6ee7b7', 12, '#fde68a', 18, '#fb923c', 25, '#fda4af'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.85, 6, 1.8, 10, 2.4],
          'line-opacity': 0.88,
          'line-dasharray': [4, 2],
        } });
      pickLayers.set(def.id + '-lines', def.id);
      trackLayers(def, [def.id + '-glow', def.id + '-lines']);
      const dashSeq = [[0, 0, 4, 2], [0, 1, 4, 1], [0, 2, 4, 0], [1, 2, 3, 0], [2, 2, 2, 0], [3, 2, 1, 0]];
      let dashIdx = 0;
      if (refreshTimers.has(def.id + ':tick')) clearInterval(refreshTimers.get(def.id + ':tick'));
      refreshTimers.set(def.id + ':tick', setInterval(() => {
        if (stats[def.id]?.enabled === false || liveTicksPaused()) return;
        dashIdx = (dashIdx + 1) % dashSeq.length;
        if (map.getLayer(def.id + '-lines')) map.setPaintProperty(def.id + '-lines', 'line-dasharray', dashSeq[dashIdx]);
      }, 160));
      stats[def.id] = { features: r.raw, enabled: true, note: r.valid };
      setCount(def, r.raw);
      every(def, def.refreshSec || 10800, async () => {
        const n = await feeds.windStreamlines();
        map.getSource(def.id)?.setData(n.features);
        stats[def.id].features = n.raw;
        setCount(def, n.raw);
      });
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'bhote') {
      const r = await feeds.bhoteEvent();
      const ids = [];
      const rect = r.imagery?.rectangle;
      if (rect && r.imagery.after?.path) {
        map.addSource(def.id + '-after', { type: 'image', url: '/events/bhote-koshi-2026/' + r.imagery.after.path,
          coordinates: [[rect.west, rect.north], [rect.east, rect.north], [rect.east, rect.south], [rect.west, rect.south]] });
        map.addLayer({ id: def.id + '-after', type: 'raster', source: def.id + '-after', paint: { 'raster-opacity': 0.9 } });
        ids.push(def.id + '-after');
      }
      ids.push(...await addLines(def, r.lines, '#38bdf8', 3));
      map.addSource(def.id + '-pts', { type: 'geojson', data: r.points });
      map.addLayer({ id: def.id + '-icons', type: 'symbol', source: def.id + '-pts', layout: pointIconLayout('bhote', 0.30) });
      map.addLayer({ id: def.id + '-labels', type: 'symbol', source: def.id + '-pts', minzoom: 10,
        layout: { 'text-field': ['get', 'name'], 'text-size': 10, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1], 'text-anchor': 'top', 'text-optional': true },
        paint: { 'text-color': '#fff3d6', 'text-halo-color': '#0b1420', 'text-halo-width': 1.3 } });
      ids.push(def.id + '-icons', def.id + '-labels');
      trackLayers(def, ids);
      stats[def.id] = { features: r.raw, enabled: true };
      setCount(def, r.raw);
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'bhotelocator') {
      const r = await feeds.bhoteLocator();
      const ids = await addLines(def, r.line, '#fbbf24', 2.4);
      map.addSource(def.id + '-pts', { type: 'geojson', data: r.points });
      map.addLayer({ id: def.id + '-icons', type: 'symbol', source: def.id + '-pts', layout: pointIconLayout('bhote', 0.4) });
      ids.push(def.id + '-icons');
      trackLayers(def, ids);
      stats[def.id] = { features: r.raw, enabled: true };
      setCount(def, r.raw);
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'traffic') { await addTraffic(def); loaded.set(def.id, true); return; }
    if (def.kind === 'raster') {
      if (def.feed === 'gibs') await addGibs(def);
      else await addWeatherStrips(def);
    } else if (def.feed === 'alpr') {
      await addAlprVector(def);
    } else if (def.kind === 'cables' || def.kind === 'cables-points') {
      await addCables(def);
    } else {
      await addFeedPoints(def);
    }
    if (def.refreshSec && !refreshTimers.has(def.id) && def.kind !== 'raster') {
      every(def, def.refreshSec, async () => {
        const src = map.getSource(def.id);
        if (!src?.setData) return;
        const fn = feeds[def.feed === 'wind' ? 'windArrows' : def.feed];
        if (!fn) return;
        const r = def.feed === 'installations' ? await fn(viewBox())
          : def.feed === 'transit' ? await fn({ lat: map.getCenter().lat, lon: map.getCenter().lng, zoom: map.getZoom(), ...viewBox() })
          : await fn();
        const fcNext = r.features || r;
        src.setData(fcNext);
        if (def.feed === 'transit') {
          transitBase = fcNext?.features || [];
          transitAt = Date.now();
        }
        if (def.feed === 'cctv') {
          window.__cctvList = fcNext?.features || [];
          map.getSource('live-cctv-cones')?.setData(buildCctvConesFc(window.__cctvList));
          window.__refreshAmbientCctv?.();
        }
        if (def.id === 'live-fires') {
          const feats = (r.features || r)?.features;
          if (Array.isArray(feats)) {
            if (gpuIconsActive) feedGpuIconEngine(def, feats);
            if (gpuThermalEnabled) {
              gpuThermalCache.fires = feats;
              gpuThermalLayer.setFeatures(wanted.get(def.id) !== false ? feats : [], 'fires');
            }
          }
        }
        stats[def.id] = { ...stats[def.id], features: r.raw ?? (r.features?.features?.length ?? 0), enabled: true };
        setCount(def, feedCountLabel(def, r));
      });
    }
    loaded.set(def.id, true);
  } catch (e) {
    stats[def.id] = { error: String(e.message || e), enabled: true };
    setCount(def, errorLabel(def, e));
    say(def.name + ': ' + String(e.message || e).slice(0, 60), true);
  }
}

/* Say why a feed is empty when the server tells us (e.g. AIS needs a key). */
function errorLabel(def, e) {
  const msg = String(e?.message || e || '');
  if (/\b503\b/.test(msg) && def.feed === 'vessels') return 'needs AIS key';
  if (/\b(401|403)\b/.test(msg)) return 'key refused';
  if (/\b429\b/.test(msg)) return 'rate-limited';
  if (/\b503\b/.test(msg)) return 'not configured';
  return 'unavailable';
}
function feedCountLabel(def, r) {
  if (def.feed === 'fires' && Number.isFinite(r.shown) && r.shown !== r.raw) return `${r.shown.toLocaleString()} of ${r.raw.toLocaleString()}`;
  if (def.feed === 'transit' && Number.isFinite(r.feeds)) return `${(r.raw ?? 0).toLocaleString()} · ${r.feeds} feeds`;
  return r.raw ?? (r.features?.features?.length ?? 0);
}

const loading = new Map();
const wanted = new Map(); // def.id -> checkbox state

const IMPORT_COLORS = ['#ffd166', '#7dd3fc', '#86efac', '#f5c16c', '#c4b5fd', '#f9a8d4'];
const importLayers = [];
let importSeq = 0;

function importLayerIds(id) {
  return [id + '-fill', id + '-line', id + '-dots', id + '-labels'];
}

function bboxOfFeatures(features) {
  let minX = 180, minY = 90, maxX = -180, maxY = -90, n = 0;
  const walk = (node) => {
    if (!node) return;
    if (typeof node[0] === 'number') {
      minX = Math.min(minX, node[0]); maxX = Math.max(maxX, node[0]);
      minY = Math.min(minY, node[1]); maxY = Math.max(maxY, node[1]);
      n += 1;
      return;
    }
    if (Array.isArray(node)) for (const c of node) walk(c);
  };
  for (const f of features) walk(f?.geometry?.coordinates);
  if (!n || maxX - minX > 180) return null;
  return [minX, minY, maxX, maxY];
}

function setImportVisibility(id, on) {
  for (const lid of importLayerIds(id)) {
    if (map.getLayer(lid)) map.setLayoutProperty(lid, 'visibility', on ? 'visible' : 'none');
  }
  const rec = importLayers.find((r) => r.def.id === id);
  if (rec) rec.def.on = on;
  if (stats[id]) stats[id].enabled = on;
  wanted.set(id, on);
}

function removeImportLayer(id) {
  const i = importLayers.findIndex((r) => r.def.id === id);
  if (i < 0) return;
  for (const lid of importLayerIds(id)) {
    if (map.getLayer(lid)) map.removeLayer(lid);
    pickLayers.delete(lid);
  }
  if (map.getSource(id)) map.removeSource(id);
  defLayers.delete(id);
  wanted.delete(id);
  loaded.delete(id);
  delete stats[id];
  importLayers.splice(i, 1);
  renderImportList();
}

function renderImportList() {
  const list = document.getElementById('imp-list');
  if (!list) return;
  list.innerHTML = '';
  for (const rec of importLayers) {
    const row = document.createElement('div');
    row.className = 'row imp-row';
    row.id = 'row-' + rec.def.id;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = rec.def.on !== false;
    cb.setAttribute('aria-label', 'Toggle ' + rec.def.name);
    cb.addEventListener('change', () => setImportVisibility(rec.def.id, cb.checked));
    const sw = document.createElement('span');
    sw.className = 'sw';
    sw.style.background = rec.def.color;
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = rec.def.name;
    const ct = document.createElement('span');
    ct.className = 'ct';
    ct.textContent = String(rec.result.counts?.features ?? rec.result.features.length);
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'imp-remove';
    rm.textContent = 'Remove';
    rm.setAttribute('aria-label', 'Remove ' + rec.def.name);
    rm.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); removeImportLayer(rec.def.id); });
    row.append(cb, sw, nm, ct, rm);
    list.append(row);
  }
}

function addImportedFc(result) {
  if (importLayers.length >= (localFiles.IMPORT_LIMITS?.maxLayers || 8)) {
    throw new localFiles.ImportError('limit', 'Already at the 8-file on-device limit');
  }
  importSeq += 1;
  const id = 'local-import-' + importSeq;
  const color = IMPORT_COLORS[(importSeq - 1) % IMPORT_COLORS.length];
  const label = result.name.replace(/^.*[\\/]/, '');
  const def = { id, name: label, color, kind: 'import', on: true };
  const fc = { type: 'FeatureCollection', features: result.features };
  map.addSource(id, { type: 'geojson', data: fc });
  map.addLayer({ id: id + '-fill', type: 'fill', source: id, filter: ['any', ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon']],
    paint: { 'fill-color': color, 'fill-opacity': 0.28 } });
  map.addLayer({ id: id + '-line', type: 'line', source: id, filter: ['any',
      ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString'],
      ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon']],
    paint: { 'line-color': color, 'line-width': 1.8, 'line-opacity': 0.9 } });
  map.addLayer({ id: id + '-dots', type: 'circle', source: id, filter: ['any', ['==', ['geometry-type'], 'Point'], ['==', ['geometry-type'], 'MultiPoint']],
    paint: { 'circle-color': color, 'circle-radius': 5, 'circle-stroke-color': '#1a1206', 'circle-stroke-width': 1 } });
  map.addLayer({ id: id + '-labels', type: 'symbol', source: id, filter: ['any', ['==', ['geometry-type'], 'Point'], ['==', ['geometry-type'], 'MultiPoint']],
    layout: {
      'text-field': ['get', 'name'], 'text-size': 10, 'text-font': ['Noto Sans Regular'],
      'text-offset': [0, 1], 'text-anchor': 'top',
      'text-allow-overlap': true, 'text-ignore-placement': true, 'text-optional': true,
    },
    paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#0b1420', 'text-halo-width': 1.2 } });
  pickLayers.set(id + '-fill', id);
  pickLayers.set(id + '-line', id);
  pickLayers.set(id + '-dots', id);
  trackLayers(def, importLayerIds(id));
  wanted.set(id, true);
  loaded.set(id, true);
  const note = result.truncated
    ? 'truncated to the Vega 8 on-device limit'
    : (result.ignoredNetworkLinks ? 'NetworkLinks ignored · stayed on this device' : 'on this device only');
  stats[id] = { features: result.features.length, enabled: true, note };
  importLayers.push({ def, result });
  renderImportList();
  const box = bboxOfFeatures(result.features);
  if (box) {
    try { map.fitBounds(box, { padding: 48, duration: 800, essential: false }); } catch { /* bounds */ }
  }
}

function setImportStatus(msg, isError) {
  const el = document.getElementById('imp-status');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.toggle('imp-err', !!isError);
}

async function importLocalFiles(fileList) {
  const files = [...(fileList || [])].filter(Boolean);
  if (!files.length) return;
  for (const file of files) {
    if (importLayers.length >= (localFiles.IMPORT_LIMITS?.maxLayers || 8)) {
      setImportStatus('Already at the 8-file on-device limit.', true);
      break;
    }
    if (file.size > (localFiles.IMPORT_LIMITS?.maxFileBytes || 2 * 1048576)) {
      setImportStatus(`${file.name} is over the 2 MB on-device limit.`, true);
      continue;
    }
    try {
      const buf = await file.arrayBuffer();
      const result = await localFiles.parseLocalImport(file.name, buf);
      addImportedFc(result);
      const extra = result.truncated ? ' (truncated to the Vega 8 limit)' : '';
      setImportStatus(`Imported ${file.name} — ${result.features.length} features${extra}. Files stay on this device.`, false);
      say(`imported ${file.name}: ${result.features.length} features`);
    } catch (err) {
      setImportStatus(`${file.name}: ${err.message || err}`, true);
      say(`import failed: ${file.name}`, true);
    }
  }
}

function isFileDrag(e) {
  try { return Array.from(e.dataTransfer?.types || []).includes('Files'); } catch { return false; }
}

function wireFileDrop(el) {
  if (!el || el.dataset.impDrop === '1') return;
  el.dataset.impDrop = '1';
  el.addEventListener('dragover', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    el.classList.add('imp-over');
  });
  el.addEventListener('dragleave', () => el.classList.remove('imp-over'));
  el.addEventListener('drop', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    el.classList.remove('imp-over');
    importLocalFiles(e.dataTransfer.files);
  });
}

function addLocalImportPanel(parent) {
  const wrap = document.createElement('div');
  wrap.id = 'local-import';
  const grp = document.createElement('div');
  grp.className = 'grp';
  grp.textContent = 'On-device files';
  const drop = document.createElement('div');
  drop.className = 'imp-drop';
  drop.id = 'imp-drop';
  const input = document.createElement('input');
  input.type = 'file';
  input.id = 'imp-file';
  input.multiple = true;
  input.accept = '.geojson,.json,.kml,.kmz,.gpx,application/geo+json,application/gpx+xml,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz';
  input.addEventListener('change', () => { importLocalFiles(input.files); input.value = ''; });
  const hint = document.createElement('div');
  hint.innerHTML = 'Drop GeoJSON, KML, KMZ or GPX here, or <label for="imp-file" class="imp-browse">choose files</label>.';
  const note = document.createElement('div');
  note.className = 'imp-note';
  note.textContent = 'Files never leave this device. Max 2 MB each, 8 files, 2,500 features (sized for this PC).';
  drop.append(input, hint, note);
  const list = document.createElement('div');
  list.id = 'imp-list';
  const status = document.createElement('div');
  status.id = 'imp-status';
  status.className = 'imp-note';
  wrap.append(grp, drop, list, status);
  parent.append(wrap);
  wireFileDrop(drop);
  if (typeof map !== 'undefined' && map.getContainer) wireFileDrop(map.getContainer());
}

function applyVisibility(def) {
  const on = wanted.get(def.id) !== false;
  if (def.feed === 'gibs' && gibsState.has(def.id)) {
    const gb = document.getElementById('gb-' + def.id);
    if (gb) gb.style.display = on ? '' : 'none';
    applyGibsMode(def);
    if (stats[def.id]) stats[def.id].enabled = on;
    return;
  }
  const ids = defLayers.get(def.id) || ['-clusters', '-singles', '-band', '-icons', '-labels'].map((x) => def.id + x);
  const gpuSuppressed = gpuIconsActive && GPU_ICON_LAYERS.has(def.id);
  for (const id of ids) {
    if (!map.getLayer(id)) continue;
    const hideForGpu = gpuSuppressed && (id.endsWith('-icons') || id.endsWith('-band') || id.endsWith('-labels'));
    map.setLayoutProperty(id, 'visibility', on && !hideForGpu ? 'visible' : 'none');
  }
  const ts = document.getElementById('ts-' + def.id);
  if (ts) ts.style.display = on ? '' : 'none';
  const lg = document.getElementById('lg-' + def.id);
  if (lg) lg.style.display = on ? '' : 'none';
  if (gpuIconsActive && GPU_ICON_LAYERS.has(def.id)) gpuIconEngine.setLayerVisible(def.id, on);
  if (gpuThermalEnabled) {
    if (def.id === 'live-fires') gpuThermalLayer.setFeatures(on ? gpuThermalCache.fires : [], 'fires');
    else if (def.id === 'local-caregap-hazard') gpuThermalLayer.setFeatures(on ? gpuThermalCache.hazard : [], 'hazard');
  }
  if (stats[def.id]) stats[def.id].enabled = on;
  if (def.id === 'live-cctv') window.__refreshAmbientCctv?.();
}
function ensureLoaded(def) {
  if (loaded.has(def.id)) return Promise.resolve();
  if (!loading.has(def.id)) {
    const ct = document.getElementById('ct-' + def.id);
    if (ct && ['—', '', 'queued'].includes(ct.textContent)) ct.textContent = 'loading…';
    loading.set(def.id, loadLayer(def)
      .catch((e) => { stats[def.id] = { error: String(e?.message || e) }; setCount(def, 'unavailable'); })
      .finally(() => { loading.delete(def.id); applyVisibility(def); }));
  }
  return loading.get(def.id);
}
function setLayer(def, on) {
  wanted.set(def.id, on);
  applyVisibility(def);
  if (on) return ensureLoaded(def);
  return Promise.resolve();
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */
const rows = document.getElementById('rows');
const sub = document.getElementById('panel-sub');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Warm a layer file in parallel. cache:'no-cache' sends If-None-Match so an
 * updated hazard file (new ETag) is downloaded immediately; an unchanged file
 * comes back as 304 with the cached body. The map is only a single in-flight
 * / first-result slot and is cleared after use so it cannot go stale. */
const prefetchCache = new Map();
function prefetchLayerText(url) {
  if (!prefetchCache.has(url)) {
    prefetchCache.set(url, fetch(url, { cache: 'no-cache' }).then((r) => r.text()));
  }
  return prefetchCache.get(url);
}
function warmupBundled(defs) {
  for (const def of defs) {
    if (def.live || !manifest.data[def.id]) continue;
    const url = assetUrl(manifest.data[def.id].file);
    prefetchLayerText(url);
    if (def.id === 'local-caregap-hazard' && typeof feeds?.freshAsset === 'function') {
      feeds.freshAsset('/src/data/local_data/hospitals/global/caregap-hazard-global.geojsonl')
        .then((live) => { if (live) prefetchLayerText(live); })
        .catch(() => {});
    }
  }
}

function panelRow(def, parent = rows) {
  const row = document.createElement('label');
  row.className = 'row';
  row.id = 'row-' + def.id;
  row.dataset.layer = def.id;
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.autocomplete = 'off';
  cb.checked = !!def.on;
  cb.dataset.layer = def.id;
  cb.setAttribute('aria-label', 'Toggle ' + def.name);
  const sw = document.createElement('span');
  sw.className = def.live ? 'liveDot' : 'sw';
  sw.style.background = def.live ? '' : def.color;
  const nm = document.createElement('span');
  nm.className = 'nm';
  nm.textContent = def.name;
  const ct = document.createElement('span');
  ct.className = 'ct';
  ct.id = `ct-${def.id}`;
  ct.textContent = def.on ? 'queued' : '—';
  if (def.gold) row.classList.add('gold');
  row.append(cb, sw, nm, ct);
  parent.append(row);
  wanted.set(def.id, !!def.on);
  cb.addEventListener('change', () => setLayer(def, cb.checked));
  return row;
}

/* Load lightweight live feeds first, then bundled CareGap datasets one at a
 * time (smallest first), skipping any dataset unchecked before its turn so
 * switching presets never starves live APIs or tiles on HTTP/1.1. */
async function loadDefaultsStaggered(defs) {
  const wantedDefs = defs.filter((def) => def.on && wanted.get(def.id) !== false);
  const live = wantedDefs.filter((def) => def.live);
  const bundled = wantedDefs
    .filter((def) => !def.live)
    .sort((a, b) => (manifest.data[a.id]?.bytes || 0) - (manifest.data[b.id]?.bytes || 0));
  await Promise.all(live.map((def) => (wanted.get(def.id) === false ? Promise.resolve() : ensureLoaded(def))));
  for (const def of bundled) {
    if (wanted.get(def.id) === false) continue;
    await ensureLoaded(def);
    await nextFrame();
  }
  say('default CareGap layers loaded');
}

/* ---------------- CareGap summary + legend (slim port of caregapPanel.js) */
const SUMMARY_PATHS = {
  pop: '/src/data/local_data/hospitals/global/caregap-deserts-global-pop-core-f7fdc24e9ac2.summary.json',
  hazard: '/src/data/local_data/hospitals/global/caregap-hazard-global.summary.json',
  traveltime: '/src/data/local_data/hospitals/global/caregap-deserts-global-traveltime.summary.json',
  overture: '/src/data/local_data/hospitals/global/overture-healthcare-global-overview.summary.json',
};
async function readSummary(path) {
  try {
    const r = await fetch(path, { cache: 'no-store' });
    const t = await r.text();
    return r.ok && t.trimStart().startsWith('{') ? JSON.parse(t) : null;
  } catch { return null; }
}
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Number.isFinite(Number(n)) && n !== null && n !== '' ? Number(n).toLocaleString() : 'Not reported');
const hhmm = (d = new Date()) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
/* Everything in the gold menu is read live: the model summaries are re-read
 * every SUMMARY_REFRESH_MIN (no cache), the "Live now" block re-reads the
 * running layers every LIVE_BLOCK_SEC, and each block carries its own
 * "updated" time. Nothing here is a typed-in number. */
const SUMMARY_REFRESH_MIN = 10;
const LIVE_BLOCK_SEC = 15;
const HAZARD_LIVE_MIN = 90; // same LIVE/STALE threshold as the Cesium gold menu
const CAREGAP_PRESETS = [
  { key: 'all', label: 'All CareGap', color: '#0ea5e9', layers: ['local-hospitals', 'local-overture-healthcare', 'local-caregap', 'local-caregap-pop', 'local-caregap-traveltime', 'local-caregap-dam-downstream', 'local-caregap-netctx', 'local-caregap-fac-netctx', 'local-caregap-hazard', 'local-caregap-ind-overture', 'live-fires', 'live-perimeters', 'live-earthquakes'] },
  { key: 'hospitals', label: '✚ Hospitals', color: '#22c55e', layers: ['local-hospitals', 'local-overture-healthcare'] },
  { key: 'hazard', label: '▲ Hazards', color: '#ef4444', layers: ['local-caregap-hazard', 'live-fires', 'live-perimeters', 'live-earthquakes', 'gdacs-alerts'] },
  { key: 'smoke', label: '💨 Smoke/Fires', color: '#fb923c', layers: ['live-fires', 'live-perimeters', 'local-caregap-hazard', 'local-hospitals', 'local-overture-healthcare'] },
  { key: 'medevac', label: '🚁 Medevac/Air', color: '#eab308', layers: ['live-military', 'live-flights', 'nav-quality', 'local-hospitals', 'local-overture-healthcare', 'local-caregap-hazard'] },
  { key: 'jamming', label: '📡 Jamming & Blackout', color: '#a855f7', layers: ['nav-quality', 'blackout-planes', 'live-flights', 'live-military', 'local-hospitals', 'local-overture-healthcare', 'local-caregap-fac-netctx'] },
  { key: 'cameras', label: '📷 CCTV, ALPR & Transit', color: '#facc15', layers: ['live-cctv', 'live-alpr', 'live-transit', 'live-traffic', 'local-hospitals', 'local-overture-healthcare'] },
  { key: 'water', label: '≈ Dams/Water', color: '#06b6d4', layers: ['local-caregap-dam-downstream', 'local-dams'] },
  { key: 'network', label: '((•)) Network', color: '#3b82f6', layers: ['local-caregap-netctx', 'local-caregap-fac-netctx', 'local-datacenters'] },
  { key: 'gaps', label: '◆ Care Gaps', color: '#f97316', layers: ['local-caregap', 'local-caregap-pop', 'local-caregap-traveltime', 'local-caregap-ind-overture'] },
];
const CAREGAP_PRESET_MANAGED_IDS = [...new Set(CAREGAP_PRESETS.flatMap((g) => g.layers))];

function enableCaregapLayerIds(ids) {
  const allDefs = [...LAYERS, ...LIVE];
  for (const id of ids) {
    const def = allDefs.find((d) => d.id === id);
    if (!def) continue;
    const cb = document.querySelector(`#row-${CSS.escape(id)} input`);
    if (cb && !cb.checked) cb.checked = true;
    if (wanted.get(id) !== true) setLayer(def, true);
  }
}

async function buildCaregapPanel(parent) {
  const box = document.createElement('details');
  box.id = 'caregap-summary';
  box.className = 'cg';
  box.open = true;
  box.innerHTML = `<summary>Sarbat Da Bhalla · CareGap summary</summary>
    <div class="cg-legend"><b>Access band</b> (straight-line distance to a documented POI)
      ${[['served', 'Near documented POI', '<5 km'], ['limited', 'Limited access', '5-10 km'], ['gap', 'Access gap', '10-20 km'], ['desert', 'Access desert', '>=20 km']]
        .map(([b, l, r]) => `<div><i style="background:${ACCESS_BAND_COLORS[b]}"></i>${l} <span>${r}</span></div>`).join('')}
      <b>Hazard exposure risk</b> (model estimate)
      ${[['#ff3b30', 'High'], ['#ff7a00', 'Medium'], ['#ffb300', 'Low'], ['#8bc34a', 'Low, minor source']]
        .map(([c, l]) => `<div><i style="background:${c}"></i>${l}</div>`).join('')}
    </div>
    <div class="cg-h">● Live now <span class="cg-upd" id="cg-live-upd"></span></div>
    <div class="cg-stats" id="cg-live">waiting for live layers…</div>
    <div class="cg-presets" id="cg-presets"></div>
    <button type="button" class="cg-triage-toggle" id="cg-triage-toggle">⚡ Live Golden-Hour Triage (Top 10) ▸</button>
    <div class="cg-triage" id="cg-triage" style="display:none"></div>
    <div class="cg-stats" id="cg-stats">loading summaries…</div>`;
  parent.append(box);

  const presetsHost = box.querySelector('#cg-presets');
  let activePreset = 'all';
  const presetBtns = new Map();
  const stylePreset = (btn, g, on) => {
    btn.style.borderColor = g.color;
    btn.style.background = on ? g.color : 'rgba(15,23,42,.75)';
  };
  for (const g of CAREGAP_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = g.label;
    stylePreset(btn, g, g.key === activePreset);
    btn.addEventListener('click', () => {
      activePreset = g.key;
      for (const [k, b] of presetBtns) {
        const grp = CAREGAP_PRESETS.find((x) => x.key === k);
        if (grp) stylePreset(b, grp, k === activePreset);
      }
      const keepSet = new Set(g.layers);
      const allDefs = [...LAYERS, ...LIVE];
      // Disable removed layers first so pending loaders skip them, then enable live feeds before heavy bundled datasets.
      for (const lid of CAREGAP_PRESET_MANAGED_IDS) {
        if (keepSet.has(lid)) continue;
        const def = allDefs.find((d) => d.id === lid);
        if (!def) continue;
        const cb = document.querySelector(`#row-${CSS.escape(lid)} input`);
        if (cb && cb.checked) cb.checked = false;
        if (wanted.get(lid) !== false) setLayer(def, false);
      }
      const enableIds = CAREGAP_PRESET_MANAGED_IDS
        .filter((lid) => keepSet.has(lid))
        .sort((a, b) => {
          const da = allDefs.find((d) => d.id === a);
          const db = allDefs.find((d) => d.id === b);
          return (da?.live ? 0 : 1) - (db?.live ? 0 : 1);
        });
      for (const lid of enableIds) {
        const def = allDefs.find((d) => d.id === lid);
        if (!def) continue;
        const cb = document.querySelector(`#row-${CSS.escape(lid)} input`);
        if (cb && !cb.checked) cb.checked = true;
        if (wanted.get(lid) !== true) setLayer(def, true);
      }
    });
    presetBtns.set(g.key, btn);
    presetsHost.append(btn);
  }

  const triageBtn = box.querySelector('#cg-triage-toggle');
  const triageTray = box.querySelector('#cg-triage');
  triageBtn.addEventListener('click', () => {
    const open = triageTray.style.display === 'none';
    triageTray.style.display = open ? 'block' : 'none';
    triageBtn.textContent = open
      ? '⚡ Hide Golden-Hour Triage (Top 10) ▾'
      : '⚡ Live Golden-Hour Triage (Top 10) ▸';
  });

  renderLiveBlock();
  setInterval(() => { if (!document.hidden) renderLiveBlock(); }, LIVE_BLOCK_SEC * 1000);
  await renderCaregapStats();
  setInterval(() => { if (!document.hidden) renderCaregapStats().catch(() => {}); }, SUMMARY_REFRESH_MIN * 60000);
}

/* "Live now": counts straight from the running layers (stats[]), so they move
 * with every feed refresh. A layer that is off or failed says so. */
function renderLiveBlock() {
  const el = document.getElementById('cg-live');
  if (!el) return;
  const row = (id, label) => {
    const st = stats[id];
    const m = countMeta.get(id);
    let v;
    if (st && st.enabled === false) v = '<span class="cg-off">hidden</span>';
    else if (m && typeof m.value === 'number') v = `<b>${fmt(m.value)}</b> <span class="cg-upd">${hhmm(new Date(m.at))}</span>`;
    else if (m && m.value && m.value !== 'queued' && m.value !== '—') v = `<span class="cg-off">${esc(m.value)}</span>`;
    else if (st) v = `<b>${fmt(st.features)}</b>`;
    else v = '<span class="cg-off">off</span>';
    return `<div>${label}: ${v}</div>`;
  };
  const out = [
    row('live-satellites', '🛰️ Satellites tracked (CelesTrak core)'),
    row('live-starlink', 'Starlink (dense)'),
    row('caregap-global-satellites', 'Golden-Hour triage sites'),
    row('live-gurdwaras', 'Gurdwaras in view (langar, OSM)'),
    row('live-earthquakes', 'Earthquakes, past day (USGS)'),
    row('live-fires', 'Active fires (FIRMS, sampled)'),
    row('live-flights', 'Aircraft (OpenSky)'),
    row('live-cyclones', 'Cyclone centres (NHC)'),
  ];
  const per = stats['live-satellites']?.perGroup;
  if (per && typeof per === 'object') {
    const parts = Object.entries(per).filter(([, n]) => Number(n) > 0).map(([g, n]) => `${esc(g)} ${fmt(n)}`);
    if (parts.length) out.push(`<div class="cg-sub">by group: ${parts.join(' · ')}</div>`);
  }
  const all = [...LAYERS, ...LIVE];
  const on = all.filter((d) => stats[d.id] && stats[d.id].enabled !== false).length;
  out.push(`<div class="cg-sub">${on} of ${all.length} layers on</div>`);
  el.innerHTML = out.join('');
  const upd = document.getElementById('cg-live-upd');
  if (upd) upd.textContent = `updated ${hhmm()} · every ${LIVE_BLOCK_SEC} s`;
}
window.__renderLiveBlock = renderLiveBlock;

let lastSummaries = null;
async function renderCaregapStats() {
  const [pop, hz, tt, ov] = await Promise.all(Object.values(SUMMARY_PATHS).map(readSummary));
  lastSummaries = { pop, hz, tt, ov, at: Date.now() };
  window.__caregapSummaries = lastSummaries;
  applySummaryNames();
  const out = [];
  const nr = 'Not reported';
  out.push(`<div class="cg-h">CareGap model <span class="cg-upd">read ${hhmm()} · re-read every ${SUMMARY_REFRESH_MIN} min</span></div>`);
  if (pop) {
    const pct = Number(pop.pct_pop_in_gap_plus_desert);
    out.push(`<div>Population in gap + desert: <b>${Number.isFinite(pct) ? pct.toFixed(1) + '%' : nr}</b> of ${fmt(pop.total_pop)} (<abbr class="cg-tip" title="Global Human Settlement Layer (EU Joint Research Centre) — gridded population density model">GHSL</abbr> model estimate)</div>`);
    out.push(`<div>Facilities in the access model: ${fmt(pop.facilities)}</div>`);
  } else out.push(`<div>Population access model: ${nr}</div>`);
  const med = Number(tt?.motor_min?.median_pop_weighted);
  out.push(`<div>Pop-weighted median motor travel to care: ${Number.isFinite(med) ? Math.round(med) + ' min (<abbr class="cg-tip" title="Malaria Atlas Project — global motorised travel-time friction surface model">MAP</abbr> model estimate)' : nr}</div>`);
  out.push(`<div class="cg-sub">Network resilience context uses <abbr class="cg-tip" title="PeeringDB — global database of Internet Exchange Points (IXPs) and network interconnection facilities">PeeringDB</abbr> IXP &amp; infrastructure records.</div>`);
  if (ov) out.push(`<div>Overture health POIs: ${fmt(ov.total_rows)} rows, ${fmt(ov.countries)} countries (overview shows ${fmt(ov.overview_points)})</div>`);
  else out.push(`<div>Overture health POIs: ${nr}</div>`);
  if (hz) {
    const gen = Date.parse(hz.generated_at || '');
    const ageMin = Number.isFinite(gen) ? Math.max(0, Math.round((Date.now() - gen) / 60000)) : null;
    const age = ageMin === null ? `hazard model time ${nr}`
      : `${ageMin <= HAZARD_LIVE_MIN ? '<span class="cg-live">● LIVE</span>' : '<span class="cg-stale">⚠ STALE</span>'} · hazard model updated ${ageMin < 120 ? ageMin + ' min' : Math.round(ageMin / 60) + ' h'} ago`;
    out.push(`<div class="cg-warn">${esc(hz.label || 'EXPOSURE ESTIMATE - not confirmed impact.')}</div>`);
    out.push(`<div>${age}</div>`);
    out.push(`<div>Facilities in modelled exposure: ${fmt(hz.counts?.facilities_exposed)} · severity ≥0.35: ${fmt(hz.counts?.facilities_severity_ge_0_35)}</div>`);
    const areas = (hz.top_areas_025deg || []).slice(0, 5);
    if (areas.length) {
      out.push('<div class="cg-h">Top exposed corridors (0.25° cells)</div>');
      areas.forEach((a, i) => out.push(`<div class="cg-fly" data-lon="${a.cell_lon}" data-lat="${a.cell_lat}">${i + 1}. ${esc(a.main_hazard || 'hazard')} · ${esc(a.iso2 || '—')} · ${fmt(a.facilities)} facilities ›</div>`));
    }
    const quakes = (hz.quakes || []).slice(0, 3);
    if (quakes.length) {
      out.push('<div class="cg-h">Recent quake zones</div>');
      quakes.forEach((q) => out.push(`<div class="cg-fly" data-lon="${q.lon}" data-lat="${q.lat}">M${Number(q.mag).toFixed(1)} · ${esc(q.place || '')} · ${fmt(q.facilities)} facilities ›</div>`));
    }
  } else out.push(`<div>Hazard exposure model: ${nr}</div>`);
  // The gold menu's two satellite lists, as in Cesium: the Satellites layer
  // (CelesTrak core) and the Golden-Hour Triage "Global Satellites" tab.
  out.push('<div class="cg-h" id="cg-sat-h">🛰️ Satellites (two lists, as in the Cesium gold menu)</div>');
  out.push(`<div class="cg-sub">1. Satellites - CelesTrak core catalog: <b id="cg-sat-count">${fmt(stats['live-satellites']?.features)}</b> tracked now (stations, visual, GPS, GLONASS, Galileo, GEO; toggle "Satellites &amp; GNSS"). Starlink is a separate dense toggle.</div>`);
  out.push('<div class="cg-sub">2. Global Satellites - Golden-Hour Triage sites (from the hazard model run, one per country, top 12). Tap a site for the live N2YO overhead sweep:</div>');
  out.push('<div id="cg-globalsat">loading…</div>');
  out.push('<div class="cg-note">Records and feeds come from public datasets and live APIs; coverage varies by region and completeness is not reported as a percentage. Map appearance does not verify that a facility is operating, its beds, or safe access.</div>');
  out.push('<div class="cg-note">Langar - free community meals - is offered by gurdwaras widely across the countries covered, many 24/7, not only at Harmandir Sahib. Turn on \"Gurdwaras - langar\" to see gurdwaras mapped in OpenStreetMap for the area in view; langar times are shown only where OSM records them.</div>');
  out.push(`<div class="cg-credit">Sarbat Da Bhalla &amp; Global Satellite Intelligence · Done by Guru's Grace<br>Orbital data: CelesTrak (celestrak.org), Dr. T.S. Kelso</div>`);
  const statsEl = document.getElementById('cg-stats');
  if (!statsEl) return;
  statsEl.innerHTML = out.join('');
  statsEl.querySelectorAll('.cg-fly').forEach((el) => el.addEventListener('click', () => {
    const lon = Number(el.dataset.lon), lat = Number(el.dataset.lat);
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      map.flyTo({ center: [lon, lat], zoom: 9, pitch: 30, duration: 3500, essential: true });
      const label = el.textContent.replace(/\s*›\s*$/, '').trim();
      say(`${label} · ${lat.toFixed(2)}, ${lon.toFixed(2)}`);
    }
  }));
  renderTriageTray(hz);
  fillGlobalSatList().catch((e) => { const el = document.getElementById('cg-globalsat'); if (el) el.textContent = 'Global Satellites unavailable: ' + e.message; });
}

let triageTourTimer = null;
function triageBadgeLabel(item) {
  const sev = Number(item.severity) || 0;
  const agri = new Set(['IN', 'CN', 'PK', 'BD', 'EG', 'NG', 'GH', 'ML', 'BR', 'ID']);
  if (item.hazard === 'wildfire') {
    if (sev >= 0.45) return agri.has(item.iso2) ? 'MAJOR BIOMASS / FIRE' : 'MAJOR WILDFIRE';
    if (sev >= 0.25) return agri.has(item.iso2) ? 'MODERATE BIOMASS / FIRE' : 'MODERATE WILDFIRE';
    return 'DEVELOPING WILDFIRE CLUSTER';
  }
  if (item.hazard === 'smoke-plume') return sev >= 0.45 ? 'MAJOR SMOKE / BIOMASS' : 'MODERATE SMOKE / BIOMASS';
  if (item.hazard === 'medevac-airbridge') return 'HELI & DRONE AIRBRIDGE';
  if (item.hazard === 'earthquake') return 'EARTHQUAKE';
  if (item.hazard === 'GDACS storm/flood') return 'STORM / FLOOD';
  return String(item.hazard || 'HAZARD').toUpperCase();
}
function fmtTriagePop(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 'Not reported';
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  return String(Math.round(v));
}
function buildTriageTabsFromHz(hz) {
  if (!hz) return [];
  const rawTop = Array.isArray(hz.top_facilities_diverse) && hz.top_facilities_diverse.length
    ? hz.top_facilities_diverse
    : (Array.isArray(hz.top_facilities) ? hz.top_facilities : []);
  const topCorridors = rawTop.filter((f) => {
    if (!f || !Number.isFinite(Number(f.lat)) || !Number.isFinite(Number(f.lon))) return false;
    if (f.hazard === 'wildfire') {
      const sev = Number(f.severity) || 0;
      const ev = String(f.event || '');
      const near5 = Number((ev.match(/(\d+)\s*fires<=5km/) || [])[1]) || 0;
      const near25 = Number((ev.match(/(\d+)<=25km/) || [])[1]) || 0;
      if (sev < 0.25 && near5 < 2 && near25 < 5) return false;
    }
    return true;
  }).slice(0, 10).map((f, i) => ({
    rank: i + 1, id: f.id || `fac-${i}`, name: f.name || 'Healthcare facility', iso2: f.iso2 || '—',
    lat: Number(f.lat), lon: Number(f.lon), hazard: f.hazard || 'hazard', event: f.event || '',
    severity: Number(f.severity) || 0, catchmentPop: fmtTriagePop(f.catchment_pop),
    altFacilityKm: Number.isFinite(Number(f.alt_facility_km)) ? Number(f.alt_facility_km) : null,
  }));
  const quakes = Array.isArray(hz.quakes) ? hz.quakes
    .filter((q) => q && Number.isFinite(Number(q.lat)) && Number.isFinite(Number(q.lon)) && (!q.time_utc || Date.now() - Date.parse(q.time_utc) <= 7 * 86_400_000))
    .sort((a, b) => (Date.parse(b.time_utc) || 0) - (Date.parse(a.time_utc) || 0))
    .slice(0, 10)
    .map((q, i) => ({
      rank: i + 1, id: q.id || `quake-${i}`, name: q.place || `M${q.mag} Earthquake`, iso2: `M${Number(q.mag).toFixed(1)}`,
      lat: Number(q.lat), lon: Number(q.lon), hazard: 'earthquake',
      event: `${q.time_utc ? `${Math.max(0, Math.round((Date.now() - Date.parse(q.time_utc)) / 3_600_000))} h ago · ` : ''}${q.facilities || 0} facilities in ${q.radius_km || 0} km radius · depth ${Math.round(Number(q.depth_km) || 0)} km`,
      severity: Number(q.mag) || 0, catchmentPop: `${q.facilities || 0} clinics`,
      altFacilityKm: Number.isFinite(Number(q.radius_km)) ? Number(q.radius_km) : null,
    })) : [];
  const floods = Array.isArray(hz.top_areas_025deg) ? hz.top_areas_025deg
    .filter((a) => a && a.main_hazard === 'GDACS storm/flood' && Number.isFinite(Number(a.cell_lat)) && Number.isFinite(Number(a.cell_lon)))
    .slice(0, 10)
    .map((a, i) => ({
      rank: i + 1, id: `flood-${i}`, name: `Storm / Flood Corridor (${a.iso2 || 'Global'})`, iso2: a.iso2 || '—',
      lat: Number(a.cell_lat), lon: Number(a.cell_lon), hazard: 'GDACS storm/flood',
      event: `${a.facilities || 0} exposed facilities in 0.25° cell`,
      severity: 0.5, catchmentPop: fmtTriagePop(a.catchment_pop), altFacilityKm: null,
    })) : [];
  const liveFlat = (byCountry) => Object.values(byCountry || {}).flatMap((rows) => (Array.isArray(rows) ? rows : []))
    .filter((r) => r && Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)));
  const liveName = (r) => (r.name && !/^osm_/.test(r.name) ? r.name : `${String(r.category || 'Healthcare facility').replace(/^osm_/, '').replace(/_/g, ' ')} (${r.iso2 || '—'})`);
  const liveRow = (r, idx, extra = {}) => ({
    rank: idx + 1, id: r.id || `live-${idx}`, name: liveName(r), iso2: r.iso2 || '—',
    lat: Number(r.lat), lon: Number(r.lon), hazard: r.hazard || 'hazard', severity: Number(r.severity) || 0,
    event: String(r.event || '').replace(/fires/g, 'VIIRS fires '), catchmentPop: fmtTriagePop(r.catchment_pop),
    altFacilityKm: Number.isFinite(Number(r.alt_facility_km)) ? Number(r.alt_facility_km) : null, ...extra,
  });
  const fireSmoke = liveFlat(hz.top_fire_by_country)
    .sort((a, b) => (Number(b.priority_score) || 0) - (Number(a.priority_score) || 0))
    .slice(0, 12)
    .map((r, i) => liveRow(r, i, { event: `${String(r.event || '').replace(/fires/g, 'VIIRS fires ')} · live FIRMS rolling 24 h` }));
  const seenSatIso = new Set();
  const satItems = topCorridors.filter((c) => {
    if (seenSatIso.has(c.iso2)) return false;
    seenSatIso.add(c.iso2);
    return true;
  }).slice(0, 12).map((c, i) => ({ ...c, rank: i + 1, id: `sat-${c.id}` }));
  const medevac = [...liveFlat(hz.top_by_country), ...liveFlat(hz.top_fire_by_country)]
    .filter((r, i, all) => Number(r.alt_facility_km) >= 20 && all.findIndex((x) => x.id === r.id) === i)
    .sort((a, b) => (Number(b.alt_facility_km) * (Number(b.severity) || 0.1)) - (Number(a.alt_facility_km) * (Number(a.severity) || 0.1)))
    .slice(0, 10)
    .map((r, i) => liveRow(r, i, {
      hazard: 'medevac-airbridge',
      event: `${String(r.event || r.hazard || '').replace(/fires/g, 'VIIRS fires ')} · nearest backup ${Number(r.alt_facility_km).toFixed(0)} km · rotor/drone airbridge candidate`,
    }));
  return [
    { key: 'all', label: '🔥 Top Facilities', color: '#f43f5e', items: topCorridors },
    { key: 'quake', label: '🌎 Earthquakes', color: '#f59e0b', items: quakes },
    { key: 'flood', label: '🌊 Cyclones/Floods', color: '#38bdf8', items: floods },
    { key: 'smoke', label: '💨 Fire & Smoke', color: '#fb923c', items: fireSmoke },
    { key: 'sat', label: '🛰️ Global Satellites', color: '#a855f7', items: satItems },
    { key: 'heli', label: '🚁 Heli & Drone Medevac', color: '#eab308', items: medevac },
  ];
}

function renderTriageTray(hz) {
  const tray = document.getElementById('cg-triage');
  if (!tray) return;
  if (triageTourTimer) { clearInterval(triageTourTimer); triageTourTimer = null; }
  tray.replaceChildren();
  const tabs = buildTriageTabsFromHz(hz);
  if (!tabs.length) {
    tray.innerHTML = '<div class="cg-note">Hazard model summary not reported yet.</div>';
    return;
  }
  let activeTab = 'all';
  let searchQuery = '';
  let tourIdx = 0;

  const searchRow = document.createElement('div');
  searchRow.className = 'cg-triage-search';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Filter hospital, country, or hazard…';
  searchInput.setAttribute('aria-label', 'Filter triage corridors');
  const tourBtn = document.createElement('button');
  tourBtn.type = 'button';
  tourBtn.className = 'cg-triage-tour';
  tourBtn.textContent = '▶ Auto-Tour';
  const stageBtn = document.createElement('button');
  stageBtn.type = 'button';
  stageBtn.className = 'cg-triage-stage';
  stageBtn.textContent = '⚡ Optimal Relief / Helipad Staging';
  searchRow.append(searchInput, tourBtn, stageBtn);

  const tabBar = document.createElement('div');
  tabBar.className = 'cg-triage-tabs';
  const listEl = document.createElement('div');

  function getVisibleItems() {
    const grp = tabs.find((t) => t.key === activeTab) || tabs[0];
    const items = (grp.items || []).filter((it) => {
      if (!searchQuery) return true;
      return `${it.name} ${it.iso2} ${it.hazard} ${it.event || ''}`.toLowerCase().includes(searchQuery);
    });
    return { grp, items };
  }

  function drawList() {
    listEl.replaceChildren();
    const { grp, items } = getVisibleItems();
    if (!items.length) {
      listEl.innerHTML = '<div class="cg-note">No matching triage corridors in this feed.</div>';
      return;
    }
    for (const item of items) {
      const badge = triageBadgeLabel(item);
      const card = document.createElement('div');
      card.className = 'cg-triage-card';
      card.style.borderLeftColor = grp.color;
      const top = document.createElement('div');
      top.className = 'cg-triage-top';
      top.textContent = `#${item.rank} ${item.name} (${item.iso2}) · [${badge}]`;
      const meta = document.createElement('div');
      meta.className = 'cg-triage-meta';
      const altTxt = Number.isFinite(item.altFacilityKm) ? `${item.altFacilityKm.toFixed(1)} km` : 'Not reported';
      meta.textContent = `Catchment ~${item.catchmentPop} · ${item.event || 'Active hazard'} · Nearest backup: ${altTxt}`;
      const acts = document.createElement('div');
      acts.className = 'cg-triage-acts';

      const flyBtn = document.createElement('button');
      flyBtn.type = 'button';
      flyBtn.textContent = 'Fly & Inspect';
      flyBtn.style.cssText = 'border:1px solid #38bdf8;background:rgba(14,165,233,.2)';
      flyBtn.addEventListener('click', () => {
        const layers = ['local-caregap-hazard', 'live-fires', 'live-perimeters', 'live-earthquakes', 'live-satellites', 'local-hospitals', 'local-overture-healthcare'];
        if (item.hazard === 'medevac-airbridge') layers.push('live-military', 'nav-quality', 'live-flights');
        enableCaregapLayerIds(layers);
        map.flyTo({ center: [item.lon, item.lat], zoom: item.hazard === 'earthquake' ? 8 : 11, pitch: 40, duration: 2200, essential: true });
        showBriefingPanel(item);
      });

      const driveBtn = document.createElement('button');
      driveBtn.type = 'button';
      driveBtn.textContent = 'Drive ↗';
      driveBtn.style.cssText = 'border:1px solid #34d399;background:rgba(16,185,129,.2)';
      driveBtn.addEventListener('click', () => {
        const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.lat},${item.lon}`)}&travelmode=driving`;
        window.open(url, '_blank', 'noopener,noreferrer');
      });

      const sitrepBtn = document.createElement('button');
      sitrepBtn.type = 'button';
      sitrepBtn.textContent = 'SitRep 📋';
      sitrepBtn.style.cssText = 'border:1px solid #2dd4bf;background:rgba(20,184,166,.2)';
      sitrepBtn.addEventListener('click', async () => {
        const brief = [
          '=== GOLDEN-HOUR DISPATCH SITREP ===',
          `Rank & Facility: #${item.rank} ${item.name} (${item.iso2}) [${badge}]`,
          `Timestamp (UTC): ${new Date().toISOString()}`,
          `Coordinates: ${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}`,
          `Hazard / Event: ${item.hazard} — ${item.event || 'Active hazard'}`,
          `Catchment / Scope: ${item.catchmentPop}`,
          `Nearest Backup Distance: ${altTxt}`,
          `Google Maps Route: https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lon}&travelmode=driving`,
          '==================================',
        ].join('\n');
        try {
          await navigator.clipboard.writeText(brief);
          sitrepBtn.textContent = 'Copied! ✓';
          setTimeout(() => { sitrepBtn.textContent = 'SitRep 📋'; }, 2000);
        } catch { /* ignore */ }
      });

      acts.append(flyBtn, driveBtn, sitrepBtn);
      card.append(top, meta, acts);
      listEl.append(card);
    }
  }

  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = t.label;
    b.style.border = `1px solid ${t.color}`;
    if (t.key === activeTab) b.style.background = t.color;
    b.addEventListener('click', () => {
      activeTab = t.key;
      for (const child of tabBar.children) {
        const m = tabs.find((x) => x.label === child.textContent);
        child.style.background = child === b ? (m?.color || '#f43f5e') : 'rgba(15,23,42,.8)';
      }
      drawList();
    });
    tabBar.append(b);
  }

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    drawList();
  });

  tourBtn.addEventListener('click', () => {
    if (triageTourTimer) {
      clearInterval(triageTourTimer);
      triageTourTimer = null;
      tourBtn.textContent = '▶ Auto-Tour';
      return;
    }
    tourBtn.textContent = '⏹ Stop Tour';
    const step = () => {
      const cards = Array.from(listEl.querySelectorAll('.cg-triage-card'));
      if (!cards.length) return;
      const fly = cards[tourIdx % cards.length]?.querySelector('.cg-triage-acts button');
      tourIdx += 1;
      fly?.click();
    };
    step();
    triageTourTimer = setInterval(step, 9000);
  });

  stageBtn.addEventListener('click', () => {
    const { items } = getVisibleItems();
    const pts = items
      .filter((it) => Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon)))
      .map((it) => ({
        lat: Number(it.lat),
        lon: Number(it.lon),
        weight: Math.max(0.1, (Number(it.severity) || 0.5) * Math.max(1, Number(it.altFacilityKm) || 1)),
        name: it.name,
      }));
    const opt = solveOptimalStagingPoint(pts);
    if (!opt) {
      say('No triage corridors available to compute optimal staging.');
      return;
    }
    const fc = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [opt.lon, opt.lat] },
          properties: {
            kind: 'staging',
            name: 'Optimal Relief / Helipad Staging',
            avgWeightedKm: Number(opt.avgWeightedKm.toFixed(1)),
            maxDistKm: Number(opt.maxDistKm.toFixed(1)),
            servedCount: opt.servedCount,
          },
        },
        ...pts.map((p) => ({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[opt.lon, opt.lat], [p.lon, p.lat]] },
          properties: { target: p.name },
        })),
      ],
    };
    const src = map.getSource('caregap-optimal-staging');
    if (src) {
      src.setData(fc);
    } else {
      map.addSource('caregap-optimal-staging', { type: 'geojson', data: fc });
      map.addLayer({
        id: 'caregap-optimal-staging-rays',
        type: 'line',
        source: 'caregap-optimal-staging',
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-color': '#fbbf24', 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': 0.85 },
      });
      map.addLayer({
        id: 'caregap-optimal-staging-glow',
        type: 'circle',
        source: 'caregap-optimal-staging',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 18, 'circle-color': '#fbbf24', 'circle-opacity': 0.28, 'circle-blur': 0.6 },
      });
      map.addLayer({
        id: 'caregap-optimal-staging-pt',
        type: 'circle',
        source: 'caregap-optimal-staging',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 7, 'circle-color': '#fef08a', 'circle-stroke-width': 2.5, 'circle-stroke-color': '#f59e0b' },
      });
    }
    map.flyTo({ center: [opt.lon, opt.lat], zoom: 7, pitch: 35, duration: 2200, essential: true });
    showBriefingPanel({
      rank: 'OPT',
      name: 'Optimal Relief / Helipad Staging',
      iso2: `${opt.servedCount} sites`,
      lat: opt.lat,
      lon: opt.lon,
      hazard: 'medevac-airbridge',
      severity: 0.9,
      catchmentPop: `${opt.servedCount} triage corridors`,
      altFacilityKm: opt.avgWeightedKm,
      event: `Fermat-Weber geometric median (${opt.iterations} iters) · avg weighted ${opt.avgWeightedKm.toFixed(1)} km · max ${opt.maxDistKm.toFixed(1)} km · Model staging coordinate only — terrain, road access & landing safety Not verified`,
    });
  });

  tray.append(searchRow, tabBar, listEl);
  drawList();
}

/* Layer names carry no typed-in totals: where a total is known it comes from
 * the summary just read, otherwise the name stays plain. */
function applySummaryNames() {
  const ov = lastSummaries?.ov;
  const setName = (id, text) => { const el = document.querySelector(`#row-${CSS.escape(id)} .nm`); if (el) el.textContent = text; };
  const ovDef = LAYERS.find((d) => d.id === 'local-overture-healthcare');
  if (ovDef) {
    ovDef.name = Number.isFinite(Number(ov?.countries)) ? `Global health POIs (Overture, ${fmt(ov.countries)} countries)` : 'Global health POIs (Overture)';
    setName(ovDef.id, ovDef.name);
  }
}

/* Golden-Hour "Global Satellites" list. Fly & inspect turns on the same layers
 * Cesium's Fly & Inspect enables (hazard, fires, perimeters, quakes,
 * satellites, health sites) and reads /api/n2yo/above for that site. */
async function fillGlobalSatList() {
  const host = document.getElementById('cg-globalsat');
  if (!host) return;
  const r = await feeds.globalSatellites();
  window.__globalSatItems = r.items;
  if (!r.items.length) { host.textContent = 'No triage sites in the current hazard model run.'; return; }
  host.innerHTML = r.items.map((it, i) => `<div class="cg-gs" data-i="${i}"><span class="cg-fly">#${it.rank} ${esc(it.name)} (${esc(it.iso2)}) · ${esc(it.hazard)} ›</span>
    <button class="cg-n2yo" data-i="${i}">Overhead now</button><div class="cg-n2yo-out" id="cg-n2yo-${i}"></div></div>`).join('');
  host.querySelectorAll('.cg-gs .cg-fly').forEach((el) => el.addEventListener('click', async () => {
    const it = r.items[Number(el.parentElement.dataset.i)];
    for (const id of ['local-caregap-hazard', 'live-fires', 'live-perimeters', 'live-earthquakes', 'live-satellites', 'local-hospitals', 'local-overture-healthcare', 'caregap-global-satellites']) {
      const cb = document.querySelector(`#row-${CSS.escape(id)} input`);
      const def = [...LAYERS, ...LIVE].find((d) => d.id === id);
      if (cb && def && !cb.checked) { cb.checked = true; setLayer(def, true); }
    }
    map.flyTo({ center: [it.lon, it.lat], zoom: 9, pitch: 35, duration: 3500, essential: true });
    say(`${it.name} (${it.iso2}) · ${it.lat.toFixed(2)}, ${it.lon.toFixed(2)}`);
  }));
  host.querySelectorAll('.cg-n2yo').forEach((b) => b.addEventListener('click', async () => {
    const i = Number(b.dataset.i);
    const it = r.items[i];
    const outEl = document.getElementById('cg-n2yo-' + i);
    outEl.textContent = 'Querying N2YO…';
    try {
      outEl.innerHTML = n2yoHtml(await feeds.n2yoAbove(it.lat, it.lon));
    } catch (e) { outEl.textContent = 'N2YO unavailable: ' + e.message; }
  }));
}
function n2yoHtml(n) {
  if (!n || n.status !== 'ok') return esc(n?.reason || n?.error || 'N2YO not configured on this server');
  const lines = [`<div><b>${fmt(n.totalAbove)}</b> objects in the 45° sky cone (${n.fullCatalog ? 'full N2YO catalog' : 'named groups only'}, ${fmt(n.categoryCatalogSize)} documented categories)</div>`];
  for (const c of n.categories || []) {
    const names = (c.satellites || []).map((x) => x.name).filter(Boolean).slice(0, 4).join(', ');
    lines.push(`<div>${esc(c.category)}: ${fmt(c.count)}${names ? ` <span>(${esc(names)})</span>` : ''}</div>`);
  }
  lines.push(`<div class="cg-note">Checked ${esc(String(n.checkedAt || '').replace('T', ' ').slice(0, 16))} UTC · N2YO live overhead; an overpass is not imagery of this site.</div>`);
  return lines.join('');
}
window.__n2yoHtml = n2yoHtml;

/* ---------------- Search: coordinates, loaded layers, then places ------- */
/* 1) "lat, lon" typed directly; 2) names in the layers already loaded (no
 * network); 3) places near the view through the server's Google proxy (key
 * stays server-side), falling back to OpenStreetMap Nominatim worldwide. */
const NAME_KEYS = ['name', 'name_en', 'Name', 'NAME', 'title', 'facility', 'facility_name', 'site', 'label'];
function searchLoaded(q, limit = 8) {
  const needle = q.toLowerCase();
  const hits = [];
  for (const [id, entry] of loaded) {
    if (!entry || typeof entry !== 'object') continue;
    const def = [...LAYERS, ...LIVE].find((d) => d.id === id);
    if (Array.isArray(entry.compactIndex)) {
      for (const pt of entry.compactIndex) {
        const lo = pt[0], la = pt[1], nm = pt[2];
        if (!nm || !nm.toLowerCase().includes(needle)) continue;
        if (!Number.isFinite(lo) || !Number.isFinite(la)) continue;
        hits.push({ name: nm, sub: def?.name || id, lon: lo, lat: la, zoom: 14 });
        if (hits.length >= limit) return hits;
      }
      continue;
    }
    if (!Array.isArray(entry.features)) continue;
    for (const f of entry.features) {
      const p = f.properties || {};
      let nm = null;
      for (const k of NAME_KEYS) if (typeof p[k] === 'string' && p[k]) { nm = p[k]; break; }
      if (!nm || !nm.toLowerCase().includes(needle)) continue;
      const c = f.geometry?.coordinates;
      if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
      hits.push({ name: nm, sub: def?.name || id, lon: c[0], lat: c[1], zoom: 14 });
      if (hits.length >= limit) return hits;
    }
  }
  return hits;
}
let googlePlacesOff = false; // set after the first refusal: Places is not enabled for this server's key
async function searchPlaces(q) {
  const c = map.getCenter();
  if (!googlePlacesOff) try {
    const r = await fetch(`/api/google/text-search?${new URLSearchParams({ q, lat: c.lat.toFixed(5), lon: c.lng.toFixed(5), radiusM: 50000 })}`);
    if (!r.ok) googlePlacesOff = true;
    if (r.ok) {
      const j = await r.json();
      if (j.configured === false) googlePlacesOff = true;
      const places = (j.places || []).filter((p) => Number.isFinite(p.longitude) && Number.isFinite(p.latitude)).slice(0, 6);
      if (places.length) return places.map((p) => ({ name: p.name || p.displayName || q, sub: p.address || p.formattedAddress || 'Google Places', lon: p.longitude, lat: p.latitude, zoom: 15 }));
    }
  } catch { /* fall through to OSM */ }
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: 'json', limit: 6 })}`, { headers: { Accept: 'application/json' } });
    if (!r.ok) return [];
    const j = await r.json();
    return (Array.isArray(j) ? j : []).map((p) => ({ name: String(p.display_name || q).split(',')[0], sub: `${p.display_name || ''} · OpenStreetMap`, lon: Number(p.lon), lat: Number(p.lat), zoom: p.type === 'country' ? 5 : 13 }))
      .filter((p) => Number.isFinite(p.lon) && Number.isFinite(p.lat));
  } catch { return []; }
}
let searchMarker = null;
function goTo(hit) {
  map.flyTo({ center: [hit.lon, hit.lat], zoom: hit.zoom || 12, duration: 3000, essential: true });
  try {
    searchMarker?.remove();
    searchMarker = new maplibregl.Marker({ color: '#ffd166' }).setLngLat([hit.lon, hit.lat]).addTo(map);
  } catch { /* marker optional */ }
  say(`${hit.name} · ${hit.lat.toFixed(4)}, ${hit.lon.toFixed(4)}`);
}
const WORLD_COUNTRIES = [
  ['United Kingdom', 'uk great britain britain gb england scotland wales', -1.8, 53.8, 5.2],
  ['England', 'uk united kingdom london', -1.5, 52.5, 6.0],
  ['Scotland', 'uk united kingdom edinburgh glasgow', -4.2, 56.8, 6.0],
  ['Wales', 'uk united kingdom cardiff', -3.7, 52.1, 7.0],
  ['Ireland', 'eire dublin', -8.2, 53.3, 6.2],
  ['United States', 'usa us america united states of america', -98.5, 39.8, 3.8],
  ['Canada', 'ca ottawa toronto vancouver', -96.8, 56.1, 3.4],
  ['Mexico', 'mx mexico city', -102.5, 23.6, 4.6],
  ['Brazil', 'br brasilia sao paulo rio', -51.9, -14.2, 3.8],
  ['Argentina', 'ar buenos aires', -63.6, -38.4, 4.0],
  ['Chile', 'cl santiago', -71.5, -35.7, 4.2],
  ['Colombia', 'co bogota', -74.3, 4.6, 5.2],
  ['Peru', 'pe lima', -75.0, -9.2, 5.0],
  ['Haiti', 'ht port-au-prince', -72.3, 19.0, 7.2],
  ['Cuba', 'cu havana', -77.8, 21.5, 6.2],
  ['India', 'in bharat delhi mumbai', 78.96, 20.59, 4.4],
  ['Punjab / Amritsar', 'punjab amritsar chandigarh ludhiana jalandhar', 74.87, 31.63, 7.5],
  ['Nepal', 'np kathmandu himalayas', 84.12, 28.39, 6.5],
  ['Pakistan', 'pk islamabad lahore karachi', 69.35, 30.38, 5.0],
  ['Bangladesh', 'bd dhaka', 90.35, 23.68, 6.4],
  ['Sri Lanka', 'lk colombo', 80.77, 7.87, 6.8],
  ['Afghanistan', 'af kabul', 67.71, 33.94, 5.6],
  ['China', 'cn prc beijing shanghai', 104.2, 35.86, 3.8],
  ['Japan', 'jp nippon tokyo osaka', 138.25, 36.2, 5.0],
  ['South Korea', 'kr korea seoul republic of korea', 127.77, 35.91, 6.5],
  ['Taiwan', 'tw taipei', 120.96, 23.7, 7.0],
  ['Indonesia', 'id jakarta bali', 113.92, -0.79, 4.4],
  ['Philippines', 'ph manila', 121.77, 12.88, 5.4],
  ['Vietnam', 'vn hanoi ho chi minh', 108.28, 14.06, 5.4],
  ['Thailand', 'th bangkok', 100.99, 15.87, 5.4],
  ['Malaysia', 'my kuala lumpur', 101.98, 4.21, 5.6],
  ['Singapore', 'sg', 103.82, 1.35, 10.5],
  ['Myanmar', 'mm burma yangon', 95.96, 21.92, 5.4],
  ['Australia', 'au sydney melbourne', 133.78, -25.27, 3.8],
  ['New Zealand', 'nz auckland wellington', 174.89, -40.9, 5.2],
  ['Germany', 'de deutschland berlin munich', 10.45, 51.17, 5.4],
  ['France', 'fr paris', 2.21, 46.23, 5.4],
  ['Italy', 'it italia rome milan', 12.57, 41.87, 5.4],
  ['Spain', 'es espana madrid barcelona', -3.75, 40.46, 5.4],
  ['Portugal', 'pt lisbon', -8.22, 39.4, 6.2],
  ['Poland', 'pl polska warsaw', 19.15, 51.92, 5.6],
  ['Ukraine', 'ua kyiv kiev', 31.17, 48.38, 5.2],
  ['Russia', 'ru russian federation moscow', 96.0, 61.52, 2.8],
  ['Sweden', 'se stockholm', 18.64, 60.13, 4.8],
  ['Norway', 'no oslo', 8.47, 60.47, 4.8],
  ['Finland', 'fi helsinki', 25.75, 61.92, 4.8],
  ['Switzerland', 'ch zurich bern geneva', 8.23, 46.82, 7.0],
  ['Netherlands', 'nl holland amsterdam', 5.29, 52.13, 6.8],
  ['Belgium', 'be brussels', 4.47, 50.5, 7.2],
  ['Austria', 'at vienna', 14.55, 47.52, 6.4],
  ['Greece', 'gr athens', 21.82, 39.07, 6.0],
  ['Türkiye / Turkey', 'tr turkey turkiye ankara istanbul', 35.24, 38.96, 5.2],
  ['Syria', 'sy damascus aleppo', 38.99, 34.8, 6.2],
  ['Iraq', 'iq baghdad', 43.68, 33.22, 5.6],
  ['Iran', 'ir tehran', 53.69, 32.43, 4.8],
  ['Israel', 'il tel aviv jerusalem', 34.85, 31.05, 7.2],
  ['Palestine / Gaza', 'ps gaza west bank ramallah', 34.31, 31.35, 9.0],
  ['Jordan', 'jo amman', 36.24, 30.59, 6.4],
  ['Lebanon', 'lb beirut', 35.86, 33.85, 7.8],
  ['Saudi Arabia', 'sa ksa riyadh jeddah', 45.08, 23.89, 4.8],
  ['United Arab Emirates', 'uae dubai abu dhabi', 53.85, 23.42, 6.8],
  ['Egypt', 'eg cairo', 30.8, 26.82, 5.2],
  ['Morocco', 'ma rabat casablanca', -7.09, 31.79, 5.4],
  ['Nigeria', 'ng abuja lagos', 8.68, 9.08, 5.4],
  ['Kenya', 'ke nairobi', 37.91, -0.02, 5.8],
  ['Ethiopia', 'et addis ababa', 40.49, 9.15, 5.4],
  ['South Africa', 'za johannesburg cape town', 22.94, -30.56, 4.8],
  ['Mozambique', 'mz maputo', 35.53, -18.67, 5.2],
  ['Sudan', 'sd khartoum', 30.22, 12.86, 5.2],
  ['Congo (DRC)', 'cd drc kinshasa democratic republic of congo', 21.76, -4.04, 4.8],
];
function searchCountries(q, limit = 6) {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const exact = [];
  const partial = [];
  for (const [name, aliases, lon, lat, zoom] of WORLD_COUNTRIES) {
    const nLow = name.toLowerCase();
    const aLow = aliases.toLowerCase();
    const aliasWords = aLow.split(/\s+/);
    if (nLow === needle || aliasWords.includes(needle)) {
      exact.push({ name, sub: 'Country · instant fly-to', lon, lat, zoom });
    } else if (nLow.startsWith(needle) || nLow.includes(needle) || aLow.includes(needle)) {
      partial.push({ name, sub: 'Country · instant fly-to', lon, lat, zoom });
    }
  }
  return [...exact, ...partial].slice(0, limit);
}
function buildSearch(parent) {
  const wrap = document.createElement('div');
  wrap.className = 'searchRow';
  wrap.innerHTML = `<input id="gev-search" type="search" placeholder="Search a country, place, facility or lat, lon" aria-label="Search the map" autocomplete="off">
    <div id="gev-search-out" class="searchOut" role="listbox"></div>`;
  parent.append(wrap);
  const input = wrap.querySelector('input');
  const out = wrap.querySelector('#gev-search-out');
  let seq = 0;
  const render = (hits, note) => {
    out.innerHTML = hits.map((h, i) => `<div class="searchHit" data-i="${i}" role="option"><b>${esc(h.name)}</b><span>${esc(h.sub)}</span></div>`).join('') + (note ? `<div class="searchNote">${esc(note)}</div>` : '');
    out.querySelectorAll('.searchHit').forEach((el) => el.addEventListener('click', () => { goTo(hits[Number(el.dataset.i)]); out.innerHTML = ''; }));
  };
  const run = async () => {
    const q = input.value.trim();
    const my = ++seq;
    if (q.length < 2) { out.innerHTML = ''; return; }
    const m = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (m) {
      const lat = Number(m[1]), lon = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) { render([{ name: `${lat}, ${lon}`, sub: 'coordinates (lat, lon)', lat, lon, zoom: 13 }]); return; }
    }
    const countries = searchCountries(q);
    const local = searchLoaded(q);
    render([...countries, ...local], 'searching places…');
    const places = await searchPlaces(q);
    if (my !== seq) return;
    const all = [...countries, ...local, ...places];
    render(all, all.length ? '' : 'No matches in loaded layers or places.');
  };
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 450); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { clearTimeout(t); run().then(() => { const first = out.querySelector('.searchHit'); if (first) first.click(); }); }
    if (e.key === 'Escape') { out.innerHTML = ''; input.blur(); }
  });
  window.__search = { run: (q) => { input.value = q; return run(); }, searchLoaded, searchCountries };
}

map.on('load', async () => {
  say('loading approved icons…');
  const artItems = await Promise.all(preloadedArt);
  for (const item of artItems) {
    if (item) map.addImage(item.kind, item.img, { pixelRatio: iconPixelRatio(item.img) });
  }
  await registerGlyphs();

  /* Photorealistic 3D studio-rendered overrides (matching healthcare-building-realistic):
   * orbital launch rocket, cracked-earth earthquake, and surging-wave flood hazard. */
  const REALISTIC_ART = {
    launch: './maplibre/art/rocket-realistic.png?v=20261129',
    'hazard-quake': './maplibre/art/hazard-quake-realistic.png?v=20261129',
    'hazard-flood': './maplibre/art/hazard-flood-realistic.png?v=20261129',
  };
  await Promise.all(Object.entries(REALISTIC_ART).map(async ([kind, url]) => {
    try {
      const img = await sprite(url);
      if (map.hasImage(kind)) map.removeImage(kind);
      map.addImage(kind, img, { pixelRatio: iconPixelRatio(img) });
    } catch (e) { console.warn('realistic art override', kind, e.message); }
  }));

  /* Bilawal's exact God's Eye View nose-up aircraft silhouettes (src/data/aircraftIcons.js):
   * crisp white airliner for commercial flights, amber fastjet for military ADS-B,
   * plus a distinct amber-gold ALPR licence-plate reader badge. */
  const svgSprite = (svgBody, fill = '#ffffff', stroke = 'rgba(0,0,0,0.45)') => new Promise((res, rej) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="-48 -48 96 96">${svgBody.replaceAll('__FILL__', fill).replaceAll('__STROKE__', stroke)}</svg>`;
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const BILAWAL_SVGS = {
    aircraft: {
      fill: '#ffffff',
      stroke: 'rgba(0,0,0,0.45)',
      body: `<path d="M0,-42 C 3.8,-40 4.6,-34 4.6,-26 L 4.6,-14 L 32,4 L 34,6 L 34,10 L 31.4,9.2 L 4.6,2.4 L 4.2,20 L 14,28 L 14,32 L 0,28.6 L -14,32 L -14,28 L -4.2,20 L -4.6,2.4 L -31.4,9.2 L -34,10 L -34,6 L -32,4 L -4.6,-14 L -4.6,-26 C -4.6,-34 -3.8,-40 0,-42 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="1.8" stroke-linejoin="round"/><path d="M-15.5,-1.5 l3,7.6 4,-1.4 -1.5,-8.4 Z" fill="__FILL__"/><path d="M15.5,-1.5 l-3,7.6 -4,-1.4 1.5,-8.4 Z" fill="__FILL__"/><path d="M-1.6,33.5 L 1.6,33.5 L 1.6,40 L -1.6,40 Z" fill="__FILL__"/>`,
    },
    'aircraft-mil': {
      fill: '#fbbf24',
      stroke: 'rgba(0,0,0,0.55)',
      body: `<path d="M0,-43 L 3.5,-30 C 4,-24 4.6,-16 5,-8 L 27,20 L 27,26 L 6,16 L 8,30 L 8,34 L 3,31 L 3,38 L 6.5,42 L 6.5,44 L 0,41.5 L -6.5,44 L -6.5,42 L -3,38 L -3,31 L -8,34 L -8,30 L -6,16 L -27,26 L -27,20 L -5,-8 C -4.6,-16 -4,-24 -3.5,-30 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="1.8" stroke-linejoin="round"/>`,
    },
    alpr: {
      fill: '#facc15',
      stroke: '#0f172a',
      body: `<rect x="-34" y="-20" width="68" height="40" rx="8" fill="#0f172a" stroke="__FILL__" stroke-width="4"/><rect x="-26" y="-11" width="52" height="22" rx="4" fill="__FILL__"/><text x="0" y="5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="14" fill="#0f172a">ALPR</text>`,
    },
    cctv: {
      fill: '#0e1720',
      stroke: '#75e7ff',
      body: `<defs><radialGradient id="cctvLens" cx="42%" cy="42%" r="55%"><stop offset="0%" stop-color="#e0f7ff"/><stop offset="45%" stop-color="#6fd9ff"/><stop offset="100%" stop-color="#0b2236"/></radialGradient></defs><path d="M10,4 L26,14 L26,28" fill="none" stroke="#75e7ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="-32" y="-22" width="48" height="28" rx="6" fill="__FILL__" stroke="__STROKE__" stroke-width="3"/><circle cx="2" cy="-8" r="9.5" fill="url(#cctvLens)" stroke="#75e7ff" stroke-width="2"/><circle cx="-1" cy="-11" r="2.5" fill="#ffffff" opacity="0.9"/><circle cx="-22" cy="-14" r="3.8" fill="#4ade80"/>`,
    },
    transit: {
      fill: '#34d399',
      stroke: '#052e16',
      body: `<path d="M0,-40 C 12,-38 17,-26 17,-14 L 17,28 C 17,34 12,38 0,38 C -12,38 -17,34 -17,28 L -17,-14 C -17,-26 -12,-38 0,-40 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="2.4" stroke-linejoin="round"/><path d="M-11,-24 Q 0,-32 11,-24 L 10,-10 L -10,-10 Z" fill="#0f172a" stroke="#a7f3d0" stroke-width="1.2"/><rect x="-10" y="-4" width="20" height="28" rx="3" fill="#064e3b" opacity="0.65"/><circle cx="-8" cy="-31" r="2.2" fill="#fef08a"/><circle cx="8" cy="-31" r="2.2" fill="#fef08a"/>`,
    },
    'road-closed': {
      fill: '#dc2626',
      stroke: '#ffffff',
      body: `<circle cx="0" cy="0" r="34" fill="#0f172a"/><circle cx="0" cy="0" r="30" fill="__FILL__" stroke="__STROKE__" stroke-width="4.5"/><rect x="-19" y="-6.5" width="38" height="13" rx="3" fill="#ffffff"/>`,
    },
    'traffic-inc': {
      fill: '#f59e0b',
      stroke: '#0f172a',
      body: `<path d="M0,-34 L34,26 L-34,26 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="5" stroke-linejoin="round"/><rect x="-4" y="-12" width="8" height="19" rx="3" fill="#0f172a"/><circle cx="0" cy="15" r="4.5" fill="#0f172a"/>`,
    },
  };
  await Promise.all(Object.entries(BILAWAL_SVGS).map(async ([kind, cfg]) => {
    try {
      const img = await svgSprite(cfg.body, cfg.fill, cfg.stroke);
      if (map.hasImage(kind)) map.removeImage(kind);
      map.addImage(kind, img, { pixelRatio: 2 });
    } catch (e) { console.warn('bilawal svg override', kind, e.message); }
  }));

  // 9-slice high-contrast vehicle number pill badge ('transit-pill')
  try {
    const pw = 64, ph = 32;
    const pCanvas = document.createElement('canvas');
    pCanvas.width = pw; pCanvas.height = ph;
    const pCtx = pCanvas.getContext('2d');
    const r = 10;
    pCtx.beginPath();
    pCtx.moveTo(2 + r, 2);
    pCtx.lineTo(pw - 2 - r, 2);
    pCtx.quadraticCurveTo(pw - 2, 2, pw - 2, 2 + r);
    pCtx.lineTo(pw - 2, ph - 2 - r);
    pCtx.quadraticCurveTo(pw - 2, ph - 2, pw - 2 - r, ph - 2);
    pCtx.lineTo(2 + r, ph - 2);
    pCtx.quadraticCurveTo(2, ph - 2, 2, ph - 2 - r);
    pCtx.lineTo(2, 2 + r);
    pCtx.quadraticCurveTo(2, 2, 2 + r, 2);
    pCtx.closePath();
    pCtx.fillStyle = 'rgba(2, 44, 34, 0.94)';
    pCtx.fill();
    pCtx.lineWidth = 2.5;
    pCtx.strokeStyle = '#34d399';
    pCtx.stroke();
    if (map.hasImage('transit-pill')) map.removeImage('transit-pill');
    map.addImage('transit-pill', pCtx.getImageData(0, 0, pw, ph), {
      pixelRatio: 2,
      stretchX: [[14, 50]],
      stretchY: [[12, 20]],
      content: [10, 6, 54, 26],
    });
  } catch (e) { console.warn('transit-pill', e.message); }

  try {
    if (!map.getLayer('gev-gpu-thermal')) {
      const beforeId = map.getLayer('gev-fill-anchor') ? 'gev-fill-anchor' : undefined;
      map.addLayer(gpuThermalLayer, beforeId);
    }
    if (!map.getLayer('gev-gpu-icons')) {
      const styleLayers = map.getStyle()?.layers || [];
      const anchorIdx = styleLayers.findIndex((l) => l.id === 'gev-fill-anchor');
      const aboveAnchorBeforeId = anchorIdx >= 0 && anchorIdx + 1 < styleLayers.length
        ? styleLayers[anchorIdx + 1].id
        : undefined;
      map.addLayer(gpuIconEngine, aboveAnchorBeforeId);
    }
  } catch (e) { console.warn('[gpu-thermal]', e); }

  sub.textContent = `${Object.keys(manifest.data).length} bundled datasets · live layers · roads from OpenStreetMap · approved 3D icons`;

  buildSearch(rows);

  // Executive Quick-Jump City Strip right under #gev-search
  const quickStrip = document.createElement('div');
  quickStrip.className = 'qj-strip';
  const QUICK_CITIES = [
    { label: 'Harmandir Sahib', lon: 74.8765, lat: 31.6200, zoom: 14.5 },
    { label: 'Austin CCTV', lon: -97.7431, lat: 30.2672, zoom: 13.6, enable: ['live-cctv', 'live-alpr', 'live-transit', 'live-traffic'] },
    { label: 'Boston Transit', lon: -71.0589, lat: 42.3601, zoom: 13.2, enable: ['live-transit', 'live-traffic', 'live-cctv'] },
    { label: 'London Traffic', lon: -0.1276, lat: 51.5072, zoom: 13.2, enable: ['live-traffic', 'live-cctv'] },
    { label: 'Prague Transit', lon: 14.4378, lat: 50.0755, zoom: 13.2, enable: ['live-transit', 'live-traffic'] },
    { label: 'Rome Transit', lon: 12.4964, lat: 41.9028, zoom: 13.2, enable: ['live-transit', 'live-traffic'] },
    { label: 'Kathmandu', lon: 85.3240, lat: 27.7172, zoom: 12.5 },
  ];
  for (const c of QUICK_CITIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'qj-btn';
    btn.textContent = c.label;
    btn.addEventListener('click', () => {
      if (Array.isArray(c.enable)) {
        for (const lid of c.enable) {
          const cb = document.querySelector(`#row-${lid} input[type="checkbox"]`);
          if (cb && !cb.checked) cb.click();
        }
      }
      map.flyTo({ center: [c.lon, c.lat], zoom: c.zoom, duration: 1100 });
    });
    quickStrip.append(btn);
  }
  rows.append(quickStrip);

  // All / Active Only layer filter toggle pill right above #rows
  let activeOnlyFilter = false;
  const filterBar = document.createElement('div');
  filterBar.className = 'layer-filter-bar';
  const btnAll = document.createElement('button');
  btnAll.type = 'button';
  btnAll.className = 'lf-btn active';
  btnAll.textContent = 'All';
  const btnAct = document.createElement('button');
  btnAct.type = 'button';
  btnAct.className = 'lf-btn';
  btnAct.textContent = 'Active Only';
  const applyLayerFilter = () => {
    btnAll.classList.toggle('active', !activeOnlyFilter);
    btnAct.classList.toggle('active', activeOnlyFilter);
    rows.classList.toggle('active-only', activeOnlyFilter);
    for (const r of rows.querySelectorAll('.row')) {
      const cb = r.querySelector('input[type="checkbox"]');
      r.style.display = (!activeOnlyFilter || !cb || cb.checked) ? '' : 'none';
    }
    for (const grp of rows.querySelectorAll('.grp')) {
      if (!activeOnlyFilter) { grp.style.display = ''; continue; }
      let next = grp.nextElementSibling;
      let any = false;
      while (next && !next.classList.contains('grp')) {
        if (next.classList.contains('row') && next.style.display !== 'none') { any = true; break; }
        next = next.nextElementSibling;
      }
      grp.style.display = any ? '' : 'none';
    }
  };
  btnAll.addEventListener('click', () => { activeOnlyFilter = false; applyLayerFilter(); });
  btnAct.addEventListener('click', () => { activeOnlyFilter = true; applyLayerFilter(); });
  filterBar.append(btnAll, btnAct);
  rows.parentElement?.insertBefore(filterBar, rows);
  rows.addEventListener('change', (ev) => { if (activeOnlyFilter && ev.target?.type === 'checkbox') applyLayerFilter(); });

  // 3D mode switch
  const modeWrap = document.createElement('div');
  modeWrap.className = 'modeRow';
  for (const [m, label] of [['auto', 'Auto 3D'], ['3d', '3D always'], ['2d', 'Flat 2D']]) {
    const b = document.createElement('button');
    b.className = 'modeBtn' + (m === mode ? ' active' : '');
    b.dataset.mode = m;
    b.textContent = label;
    b.addEventListener('click', () => {
      mode = m;
      photorealOn = null; // force re-evaluate
      applyPhotorealVisibility();
      for (const x of document.querySelectorAll('.modeBtn')) x.classList.toggle('active', x.dataset.mode === m);
    });
    modeWrap.append(b);
  }
  rows.append(modeWrap);

  // Directions: click the map for A then B; the same /api/route engine (car | foot | bike, as directions/index.js).
  let routeMode = false;
  let routeProfile = 'car';
  const routePts = [];
  const routeWrap = document.createElement('div');
  routeWrap.className = 'modeRow';
  const routeBtn = document.createElement('button');
  routeBtn.className = 'modeBtn';
  routeBtn.id = 'routeBtn';
  routeBtn.textContent = 'Route: off';
  routeBtn.addEventListener('click', () => {
    routeMode = !routeMode;
    routeBtn.classList.toggle('active', routeMode);
    routeBtn.textContent = routeMode ? 'Route: click A then B' : 'Route: off';
    if (!routeMode) { routePts.length = 0; }
  });
  routeWrap.append(routeBtn);
  for (const [p, label] of [['car', 'Drive'], ['foot', 'Walk'], ['bike', 'Bike']]) {
    const b = document.createElement('button');
    b.className = 'modeBtn profBtn' + (p === 'car' ? ' active' : '');
    b.dataset.profile = p;
    b.textContent = label;
    b.addEventListener('click', () => {
      routeProfile = p;
      for (const x of document.querySelectorAll('.profBtn')) x.classList.toggle('active', x.dataset.profile === p);
    });
    routeWrap.append(b);
  }
  rows.append(routeWrap);
  /* /api/route answers { ok, profile, distanceM, durationS, geometry: [[lon,lat],...] }:
   * geometry is a plain point list, not a GeoJSON object. */
  const routeCoords = (r) => (Array.isArray(r?.geometry) ? r.geometry
    : r?.geometry?.coordinates || r?.routes?.[0]?.geometry?.coordinates || []);
  window.__routeCoords = routeCoords;
  map.on('click', async (e) => {
    if (!routeMode) return;
    routePts.push([e.lngLat.lng, e.lngLat.lat]);
    if (routePts.length < 2) { say('route: first point set - click the destination'); return; }
    const [a, b] = routePts.splice(0, 2);
    try {
      const r = await feeds.route(a, b, routeProfile);
      const coords = routeCoords(r).filter((c) => Number.isFinite(c?.[0]) && Number.isFinite(c?.[1]));
      if (coords.length < 2) throw new Error(r?.error || 'no route returned');
      const line = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords },
        properties: { name: 'Route (' + (r.profile || routeProfile) + ')', distance_km: Math.round((r.distanceM || 0) / 100) / 10, duration_min: Math.round((r.durationS || 0) / 60) } }] };
      const src = map.getSource('route-line');
      if (src) src.setData(line);
      else {
        map.addSource('route-line', { type: 'geojson', data: line });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route-line',
          paint: { 'line-color': '#ffd166', 'line-width': 4, 'line-opacity': 0.92 } });
      }
      window.__lastRoutePoints = coords.length;
      say(`route (${r.profile || routeProfile}): ${(Math.round((r.distanceM || 0) / 100) / 10).toLocaleString()} km · ${Math.round((r.durationS || 0) / 60)} min · ${coords.length} points`);
    } catch (err) { say('route failed: ' + err.message, true); }
  });

  map.on('click', (e) => {
    if (routeMode) return;
    if (zoomToCluster(e)) return;
  });
  // Left-side fire / health-facility panel (Cesium port).
  installFirePanel(() => routeMode, () => routeProfile);

  map.on('click', (e) => {
    if (routeMode) return;
    if (clusterClickConsumed) return;
    if (wanted.get('live-disaster-eo') !== true) return;
    if (!loaded.has('live-disaster-eo') && !(feeds.disasterEoList && feeds.disasterEoList())) return;
    const { lat, lng } = e.lngLat;
    setNextPassPoint(lat, lng);
  });

  // CareGap summary + legend sits above the layer list.
  buildCaregapPanel(rows).catch((e) => console.error('[caregap panel]', e));

  const ALL = [...LAYERS, ...LIVE];
  /* Imagery overlays (GIBS daily mosaics, weather IR/radar/lightning) are full-globe rasters: they stay a manual tick so "enable every layer" does not paint over the map. */
  const ALL_DATA = ALL.filter((d) => d.kind !== 'raster');
  for (const [gid, gname] of GROUPS) {
    const defs = ALL.filter((d) => d.group === gid);
    if (!defs.length) continue;
    const h = document.createElement('div');
    h.className = 'grp';
    h.textContent = gname;
    rows.append(h);
    for (const def of defs) panelRow(def);
    if (gid === 'caregap') {
      const gpuRow = document.createElement('label');
      gpuRow.className = 'row';
      gpuRow.id = 'row-gev-gpu-thermal';
      const gpuCb = document.createElement('input');
      gpuCb.type = 'checkbox';
      gpuCb.autocomplete = 'off';
      gpuCb.checked = false;
      gpuCb.setAttribute('aria-label', 'Toggle GPU Thermal Glow (WebGL2, 1-draw-call)');
      gpuCb.addEventListener('change', async () => {
        gpuThermalEnabled = gpuCb.checked;
        gpuThermalLayer.setEnabled(gpuThermalEnabled);
        if (!gpuThermalEnabled) return;
        if (wanted.get('local-caregap-hazard') !== false && loaded.has('local-caregap-hazard')) {
          if (!gpuThermalCache.hazard.length) {
            const entry = loaded.get('local-caregap-hazard');
            const feats = entry?.blobUrl ? await fetchBlobFeatures(entry.blobUrl).catch(() => null) : entry?.features;
            if (Array.isArray(feats)) gpuThermalCache.hazard = feats;
          }
          if (gpuThermalEnabled && wanted.get('local-caregap-hazard') !== false) {
            gpuThermalLayer.setFeatures(gpuThermalCache.hazard, 'hazard');
          }
        }
        if (wanted.get('live-fires') !== false && loaded.has('live-fires')) {
          if (!gpuThermalCache.fires.length) {
            const srcData = map.getSource('live-fires')?._data;
            let feats = Array.isArray(srcData?.features) ? srcData.features : null;
            if (!feats && typeof feeds?.fires === 'function') {
              const r = await feeds.fires().catch(() => null);
              feats = (r?.features || r)?.features || null;
            }
            if (Array.isArray(feats)) gpuThermalCache.fires = feats;
          }
          if (gpuThermalEnabled && wanted.get('live-fires') !== false) {
            gpuThermalLayer.setFeatures(gpuThermalCache.fires, 'fires');
          }
        }
      });
      const gpuSw = document.createElement('span');
      gpuSw.className = 'sw';
      gpuSw.style.background = '#f97316';
      const gpuNm = document.createElement('span');
      gpuNm.className = 'nm';
      gpuNm.textContent = 'GPU Thermal Glow (WebGL2, 1-draw-call)';
      const gpuCt = document.createElement('span');
      gpuCt.className = 'ct';
      gpuCt.textContent = 'WebGL2';
      gpuRow.append(gpuCb, gpuSw, gpuNm, gpuCt);
      rows.append(gpuRow);
    }
  }

  const allBtn = document.createElement('button');
  allBtn.id = 'allbtn';
  allBtn.textContent = 'Enable every data layer (imagery overlays stay manual)';
  let allRunning = false;
  let allCancel = false;
  allBtn.addEventListener('click', async () => {
    if (allRunning) {
      allCancel = true;
      return;
    }
    allRunning = true;
    allCancel = false;
    allLoadingActive = true;
    try {
      const bundledDefs = ALL_DATA.filter((d) => !d.live && manifest.data[d.id] && !loaded.has(d.id));
      let i = 0;
      const prewarmQueue = [...bundledDefs];
      const prewarmBatch = async () => {
        const batch = prewarmQueue.splice(0, 2);
        await Promise.all(batch.map((d) => {
          const entry = manifest.data[d.id];
          if (!entry) return Promise.resolve();
          return withTimeout(prewarmBundledParsed(assetUrl(entry.file), d.kind, FP_HEALTH_IDS.includes(d.id)), 12000, 'timed out').catch(() => {});
        }));
      };
      const nextPrewarm = prewarmBatch();
      for (const def of ALL_DATA) {
        if (allCancel) break;
        i++;
        allBtn.textContent = `Stop loading (${i}/${ALL_DATA.length})…`;
        const cb = document.querySelector(`#row-${CSS.escape(def.id)} input`);
        if (cb && !cb.checked) { cb.checked = true; }
        try {
          await withTimeout(setLayer(def, true), 12000, 'timed out');
        } catch { /* row shows the error or timed out */ }
        if (prewarmQueue.length) void prewarmBatch();
        await nextFrame();
        await sleep(def.live ? 120 : 220);
      }
      await nextPrewarm.catch(() => {});
      allBtn.textContent = allCancel
        ? 'Enable every data layer (imagery overlays stay manual)'
        : 'All data layers on (tick imagery by hand)';
      say(allCancel ? 'layer loading stopped' : 'every layer is on');
    } finally {
      allLoadingActive = false;
      allRunning = false;
      allCancel = false;
      flushHeldData();
    }
  });
  addLocalImportPanel(rows);
  rows.append(allBtn);
  const noneBtn = document.createElement('button');
  noneBtn.id = 'nonebtn';
  noneBtn.textContent = 'Hide every layer';
  noneBtn.addEventListener('click', () => {
    for (const def of ALL) {
      const cb = document.querySelector(`#row-${CSS.escape(def.id)} input`);
      if (cb) cb.checked = false;
      setLayer(def, false);
    }
    for (const rec of importLayers) {
      const cb = document.querySelector(`#row-${CSS.escape(rec.def.id)} input`);
      if (cb) cb.checked = false;
      setImportVisibility(rec.def.id, false);
    }
  });
  rows.append(noneBtn);
  const resetBtn = document.createElement('button');
  resetBtn.id = 'resetbtn';
  resetBtn.textContent = 'Back to default layers';
  resetBtn.style.cssText = 'width:100%;margin-top:6px;padding:6px;background:#16324a;color:#cfe9ff;border:1px solid #2b587c;border-radius:6px;cursor:pointer;font-size:11.5px';
  resetBtn.addEventListener('click', () => {
    for (const def of ALL) {
      const cb = document.querySelector(`#row-${CSS.escape(def.id)} input`);
      if (cb) cb.checked = !!def.on;
      setLayer(def, !!def.on);
    }
    say('back to the default layers');
  });
  rows.append(resetBtn);
  const CAREGAP_FOCUS_IDS = new Set([
    'harmandir-3d',
    'live-fires',
    'local-caregap-hazard',
    'local-hospitals',
    'local-overture-healthcare',
    'live-gurdwaras',
  ]);
  const focusBtn = document.createElement('button');
  focusBtn.id = 'focusbtn';
  focusBtn.textContent = 'CareGap Focus (smooth)';
  focusBtn.style.cssText = 'width:100%;margin-top:6px;padding:6px;background:#241c08;color:#ffd166;border:1px solid #8a6418;border-radius:6px;cursor:pointer;font-size:11.5px;font-weight:600';
  focusBtn.addEventListener('click', () => {
    for (const def of ALL) {
      const want = CAREGAP_FOCUS_IDS.has(def.id);
      const cb = document.querySelector(`#row-${CSS.escape(def.id)} input`);
      if (cb) cb.checked = want;
      setLayer(def, want);
    }
    for (const rec of importLayers) {
      const cb = document.querySelector(`#row-${CSS.escape(rec.def.id)} input`);
      if (cb) cb.checked = false;
      setImportVisibility(rec.def.id, false);
    }
    say('CareGap Focus (smooth): 6 core layers active');
  });
  rows.append(focusBtn);
  const gpuIconsBtn = document.createElement('button');
  gpuIconsBtn.id = 'gpuIconsBtn';
  gpuIconsBtn.style.cssText = 'width:100%;margin-top:6px;padding:6px;border:1px solid #10b981;border-radius:6px;cursor:pointer;font-size:11.5px;font-weight:600';
  const syncGpuIconsBtn = () => {
    gpuIconsBtn.textContent = gpuIconsActive ? 'GPU Icon Engine: ON (60 FPS)' : 'GPU Icon Engine (60 FPS)';
    gpuIconsBtn.style.background = gpuIconsActive ? '#0c3b2e' : '#0d2235';
    gpuIconsBtn.style.color = gpuIconsActive ? '#6ee7b7' : '#7dd3fc';
    gpuIconsBtn.style.borderColor = gpuIconsActive ? '#10b981' : '#1e4d6b';
  };
  syncGpuIconsBtn();
  gpuIconsBtn.addEventListener('click', async () => {
    gpuIconsActive = !gpuIconsActive;
    gpuIconEngine.setEnabled(gpuIconsActive);
    if (gpuIconsActive) {
      await Promise.all(ALL.filter((def) => GPU_ICON_LAYERS.has(def.id) && loaded.has(def.id)).map(async (def) => {
        const entry = loaded.get(def.id);
        let feats = null;
        if (entry?.blobUrl) {
          feats = await fetchBlobFeatures(entry.blobUrl).catch(() => null);
        } else if (Array.isArray(entry?.features)) {
          feats = entry.features;
        } else {
          const srcData = map.getSource(def.id)?._data;
          if (Array.isArray(srcData?.features)) feats = srcData.features;
        }
        if (gpuIconsActive && Array.isArray(feats)) feedGpuIconEngine(def, feats);
      }));
    }
    for (const def of ALL) {
      if (GPU_ICON_LAYERS.has(def.id)) applyVisibility(def);
    }
    syncGpuIconsBtn();
    say(gpuIconsActive ? 'GPU Icon Engine (60 FPS): 1-draw-call WebGL2 atlas active' : 'GPU Icon Engine off: standard MapLibre layers restored');
  });
  rows.append(gpuIconsBtn);

  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.textContent = `${ALL.length} toggleable layers covering every id of the Cesium catalog; CareGap layers and the feeds CareGap reads start on. Live feeds use the same endpoints as the Cesium app. Roads: © OpenStreetMap via OpenFreeMap. Icons: approved 3D CareGap art. 3D: Google Photorealistic Tiles.`;
  rows.append(foot);
  try { build4DScrubber(); } catch (e) { console.error('[4d]', e); }
  window.__layerDefs = ALL.map((d) => ({ id: d.id, cesium: d.cesium || d.id, name: d.name, group: d.group, defaultOn: !!d.on }));

  // photoreal layer (hidden until the zoom threshold or an explicit mode).
  // The renderer itself is created lazily by ensurePhotoreal() when the
  // camera first comes close enough for 3D tiles to be worth loading.
  try {
    document.getElementById('photoreal').style.opacity = '0';
    applyPhotorealVisibility();
  } catch (e) {
    console.error('[photoreal]', e);
  }

  window.__benchReady = true;
  say('ready — golden globe standing by');
  /* Light live feeds first (quakes, fires, aircraft, satellites appear within
   * seconds, as the Cesium app's fresh open does), then the heavy CareGap files. */
  loadDefaultsStaggered([...LIVE, ...LAYERS]);

  runStartup();
  /* An Enter click that arrived while the globe was still loading. The
   * button is disabled by then, so invoke the handler rather than clicking it. */
  if (pendingEnter) {
    pendingEnter = false;
    if (enterHandler) enterHandler(); else coverEnterButton?.click();
  }
});

/* ------------------------------------------------------------------ */
/* Golden startup: Harmandir Sahib cover -> dawn -> Amritsar            */
/* ------------------------------------------------------------------ */
function runStartup() {
  const skipIntro = /[?&](?:intro=0|skipIntro=1)\b/.test(location.search);
  // `?cover=0` — index.html already showed the launch cover and the visitor
  // pressed Enter there. Skip the duplicate cover and start the dawn at once.
  const skipCover = /[?&]cover=0/.test(location.search);
  // With either skip flag the cover leaves the DOM before anything else runs.
  // `cover` is then null, so the tail of this function starts the dawn at once
  // (calling runDawn here would hit its temporal dead zone further down).
  const skipAny = skipCover || skipIntro;
  if (skipAny) document.getElementById('gev-intro')?.remove();
  const cover = skipAny ? null : document.getElementById('gev-intro');

  /* Phase 3 — the actual 3D map opens. */
  const open3d = () => {
    document.getElementById('open3d')?.setAttribute('hidden', '');
    map.flyTo({ center: [AMRITSAR.lon, AMRITSAR.lat], zoom: 11.2, pitch: 58, bearing: 30, duration: 5200, curve: 1.25, essential: true });
    say('opening the 3D map over Amritsar…');
    setTimeout(() => say('Amritsar — Harmandir Sahib · golden globe live'), 5400);
    try { dawn?.dispose(); dawn = null; } catch { /* gone */ }
  };

  if (skipIntro) { open3d(); return; }

  /* Phase 1 - the exact dawn of globeIntro.js: the light front rising from
   * Harmandir Sahib over the night earth (Black Marble city lights + clouds),
   * driven with the original timeline: 700 ms seed, 6600 ms wave, 900 ms fade. */
  const WAVE_MS = 6600, PRE_MS = 700, FADE_MS = 900, MIN_WAVE_FRAMES = 34;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeInOutSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const unitFromLngLat = (lngLat) => {
    const lat = (lngLat.lat * Math.PI) / 180, lon = (lngLat.lng * Math.PI) / 180;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  };

  const driveDawn = () => {
    if (!dawn) return;
    const t = map._camera?.transform;
    if (!t) return;
    // Camera basis in maplibre's unit-sphere globe space (probe: |cameraPosition| ~ 1).
    const cam = t.cameraPosition;
    const c = [cam[0], cam[1], cam[2]];
    const center = map.getCenter();
    const g = unitFromLngLat(center);
    const fwd = [g[0] - c[0], g[1] - c[1], g[2] - c[2]];
    const fl = Math.hypot(...fwd) || 1;
    fwd[0] /= fl; fwd[1] /= fl; fwd[2] /= fl;
    const cl = Math.hypot(...c) || 1;
    const up0 = [c[0] / cl, c[1] / cl, c[2] / cl];
    const b = (map.getBearing() * Math.PI) / 180;
    const lam = (center.lng * Math.PI) / 180, phi = (center.lat * Math.PI) / 180;
    const east = [-Math.sin(lam), Math.cos(lam), 0];
    const north = [-Math.sin(phi) * Math.cos(lam), -Math.sin(phi) * Math.sin(lam), Math.cos(phi)];
    const fh = [north[0] * Math.cos(b) + east[0] * Math.sin(b), north[1] * Math.cos(b) + east[1] * Math.sin(b), north[2] * Math.cos(b) + east[2] * Math.sin(b)];
    let right = [fh[1] * up0[2] - fh[2] * up0[1], fh[2] * up0[0] - fh[0] * up0[2], fh[0] * up0[1] - fh[1] * up0[0]];
    const rl = Math.hypot(...right) || 1;
    right = [right[0] / rl, right[1] / rl, right[2] / rl];
    let up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    const ul = Math.hypot(...up) || 1;
    up = [up[0] / ul, up[1] / ul, up[2] / ul];
    const fov = (t.perspectiveFrustum && t.perspectiveFrustum.fov) || 0.6435;
    const tanY = Math.tan(fov / 2);
    const tanX = tanY * (map.getContainer().clientWidth / Math.max(1, map.getContainer().clientHeight));
    dawn.update({ camPos: c, fwd, right, up, tanX, tanY });
  };

  const runDawn = () => {
    if (!dawn) dawn = createDawn(document.getElementById('dawn-gl'), {
      night: assetUrl(manifest.textures.night),
      clouds: assetUrl(manifest.textures.clouds),
      marble: assetUrl(manifest.textures.marble),
    }, { fov: 36.87 });
    const u = dawn.uniforms;
    u.u_dark.value = 1;
    u.u_front.value = 0;
    u.u_soft.value = 0.16;
    u.u_seed.value = 0.25;
    u.u_clouds.value = 0.9;

    // Startup chrome stays back for the length of the cinematic, as the
    // original startup styles did (gev-intro-running).
    for (const id of ['panel', 'hud']) document.getElementById(id)?.style.setProperty('visibility', 'hidden');
    // Far night globe, held: START = Harmandir longitude, lat 22, as in the original.
    map.jumpTo({ center: [AMRITSAR.lon, 22], zoom: 2.6, pitch: 0, bearing: 0 });
    map.getContainer().style.visibility = 'hidden'; // first frame is already night

    const t0 = performance.now();
    let last = 0;
    let waveProgress = 0;
    let waveEndAt = 0;
    let endFadeStarted = 0;

    const frame = (now) => {
      if (!dawn) return;
      /* A slow frame must not stretch the intro: the wave is timeline driven,
       * so a long frame advances it further instead of being thrown away. */
      const dt = last ? Math.min(now - last, 900) : 16;
      last = now;
      const e = now - t0;
      driveDawn();

      // Original timeline (globeIntro.js): seed, front, soft, clouds.
      const pre = clamp01(e / PRE_MS);
      /* Original globeIntro.js behaviour: a frame may advance the wave by at
       * most 1/MIN_WAVE_FRAMES, so a struggling GPU still shows at least 34
       * frames of the light front, and a healthy GPU runs the full 6.6 s. */
      waveProgress = Math.min(1, waveProgress + Math.min(dt / WAVE_MS, 1 / MIN_WAVE_FRAMES));
      const w = waveProgress;
      u.u_seed.value = 0.25 + 0.75 * easeInOutSine(pre) * (1 - easeInOutSine(clamp01((w - 0.05) / 0.25)));
      u.u_front.value = Math.PI * 1.04 * easeInOutCubic(w);
      u.u_soft.value = 0.10 + 0.12 * easeInOutSine(w);
      if (w >= 1 && !waveEndAt) waveEndAt = now;
      if (waveEndAt) {
        if (!endFadeStarted) endFadeStarted = now;
        const endFade = clamp01((now - endFadeStarted) / FADE_MS);
        u.u_dark.value = 1 - easeInOutSine(endFade);
        u.u_seed.value *= 1 - easeInOutSine(endFade);
        if (endFade >= 1) {
          map.getContainer().style.visibility = '';
          document.getElementById('dawn-gl').style.opacity = '0';
          try { dawn.dispose(); } catch { /* gone */ }
          dawn = null;
          showCard();
          return;
        }
      }
      dawn.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  /* Phase 2 — the card: More information, then the 3D map opens. */
  const showCard = () => {
    for (const id of ['panel', 'hud']) document.getElementById(id)?.style.removeProperty('visibility');
    const card = document.getElementById('open3d');
    card?.removeAttribute('hidden');
    document.getElementById('open3dBtn')?.addEventListener('click', open3d, { once: true });
    say('the golden dawn has crossed the globe — open the 3D map');
  };

  /* Phase 0 — the original launch cover. Enter (or clicking the preview
   * globe) loads status, lifts the cover, and hands over to the dawn. When a
   * skip flag removed the cover, `cover` is null and the dawn starts here. */
  if (!cover || !cover.isConnected) { runDawn(); return; }
  let entered = false;
  const enter = () => {
    if (entered) return;
    entered = true;
    const status = cover.querySelector('.gev-loading');
    const button = cover.querySelector('.gev-enter');
    if (button) { button.disabled = true; button.textContent = 'Preparing live globe...'; }
    if (status) { status.hidden = false; status.textContent = 'Loading the 3D world and live layers'; }
    setTimeout(() => {
      if (status) status.textContent = 'Live globe ready · revealing Harmandir Sahib';
      cover.classList.add('gev-out');
      setTimeout(() => { cover.remove(); runDawn(); }, 950);
    }, 900);
  };
  /* From now on a click on Enter goes straight through. */
  enterHandler = enter;
  const button = cover.querySelector('.gev-enter');
  const core = cover.querySelector('.gev-core');
  // The original cover is pointer-events:none for first paint; the app enables
  // exactly this once it is wired (launchIntro does the same).
  if (core) { core.style.pointerEvents = 'auto'; core.style.cursor = 'pointer'; }
  button?.addEventListener('click', (e) => { e.stopPropagation(); enter(); });
  core?.addEventListener('click', (e) => { if (e.target?.closest?.('a, button')) return; enter(); });
}
/* ------------------------------------------------------------------ */
/* Left-side detail panel for fires and health facilities - port of   */
/* the Cesium FIRMS click panel (src/layers/firms/selection.js +        */
/* src/caregap/healthSitePanel.js). Kept: the reason / thermal class    */
/* from FRP, FRP + confidence + brightness, satellite + instrument +    */
/* pass time, coordinates, nearest health facilities with Google Maps   */
/* driving directions (new tab), route drawn on the map, Copernicus and */
/* FIRMS links, Copy SitRep. Left out on purpose: invented fallbacks    */
/* (a default "VIIRS NOAA-20/SNPP" when the record has none, a made-up  */
/* destination 0.025 deg away when no hospital is known), hard-coded    */
/* satellite counts and the "80-90% accuracy" claim.                    */
/* ------------------------------------------------------------------ */
const FP_HEALTH_IDS = ['local-hospitals', 'local-overture-healthcare', 'local-caregap-hazard'];
const FP_HEALTH_SRC = {
  'local-hospitals': 'HDX/OSM health facilities (Nepal)',
  'local-overture-healthcare': 'Overture health POIs (overview sample)',
  'local-caregap-hazard': 'CareGap facility hazard model',
};
const FP_LAYER_HELP = {
  'local-caregap-fac-netctx': 'Why a tower icon? This layer shows internet & network-connectivity context around health facilities (how resilient or outage-prone the local network is) — it is not a hospital directory and does not verify whether a clinic is open.',
  'local-caregap-netctx': 'City-level internet and network-resilience context used to spot regions where a communications blackout could isolate emergency care.',
  'local-overture-healthcare': 'Global health facilities (hospitals, clinics, pharmacies) from Overture Maps — an open world map dataset backed by Meta, Microsoft, AWS, TomTom, and Esri merging OpenStreetMap and open registries (overview sample).',
  'local-caregap-ind-overture': 'Healthcare access-gap analysis for India built from Overture Maps health facilities and population grids (model estimate).',
  'local-hospitals': 'Health facilities in Nepal from HDX and OpenStreetMap (hospital building icon). Map presence does not verify open status or beds.',
  'local-caregap-hazard': 'Modelled hazard exposure combining NASA FIRMS active fires, storms, and nearby health facilities. Exposure estimate only — not confirmed impact.',
  'local-caregap': 'CareGap modelled healthcare access zones: straight-line distance, population-weighted gaps, or estimated motor travel time to the nearest documented health facility.',
  'local-caregap-pop': 'CareGap modelled healthcare access zones: straight-line distance, population-weighted gaps, or estimated motor travel time to the nearest documented health facility.',
  'local-caregap-traveltime': 'CareGap modelled healthcare access zones: straight-line distance, population-weighted gaps, or estimated motor travel time to the nearest documented health facility.',
  'local-caregap-dam-downstream': 'Modelled downstream exposure zones below mapped dams (water icon) — estimate only, not an active flood warning.',
  'live-fires': 'Near-real-time thermal anomalies detected by NASA FIRMS satellites (VIIRS 375 m / MODIS 1 km). High FRP suggests intense burning; low FRP (<12 MW) can also be industrial, kiln, or flare heat.',
  'live-earthquakes': 'Live global earthquakes over the past 24 hours from the USGS earthquake feed (circle/icon scales with magnitude).',
  'gdacs-alerts': 'Global Disaster Alert and Coordination System (UN OCHA / EC JRC) live alerts for earthquakes, cyclones, floods, volcanoes, droughts, and wildfires.',
  'live-gurdwaras': 'Sikh Gurdwaras mapped in OpenStreetMap for the current view — community kitchens (langar) serve free meals widely; specific hours are shown only where OSM records them.',
  'harmandir-3d': 'Sri Harmandir Sahib (Golden Temple), Amritsar — simplified 3D landmark placed on real OpenStreetMap footprints.',
  'nav-quality': 'Worldwide GPS/GNSS interference context derived from ADS-B aircraft navigation accuracy (NACp/NIC via adsb.lol). Cause is not reported.',
  'blackout-planes': 'Reported US power outages (ORNL ODIN) and country-level internet outage signals (IODA) overlaid with live OpenSky aircraft overhead.',
  'local-dams': 'Mapped dams and reservoirs from global open hydro-infrastructure datasets.',
  'local-datacenters': 'Mapped data-center and cloud-hosting facilities from open infrastructure registries.',
  'submarine-cables': 'Subsea fiber-optic telecommunications cable routes connecting coastal landing stations.',
  'cable-landings': 'Coastal submarine cable landing stations where subsea telecom links come ashore.',
  'live-flights': 'Live commercial and general aviation aircraft positions from ADS-B / OpenSky telemetry.',
  'live-military': 'Live aircraft flagged with military ADS-B hex codes or callsigns.',
  'live-vessels': 'Live maritime vessel positions and tracks from AIS telemetry.',
  'live-satellites': 'Tracked orbital satellites computed from current TLE ephemeris data.',
  'live-disaster-eo': 'Earth-observation satellite footprints and acquisition passes over active disaster areas.',
  'caregap-global-satellites': 'Tracked Earth-observation and communications satellites relevant to CareGap disaster monitoring.',
};
function fpLayerTipHtml(layerId, subtitle, fallbackDesc) {
  const help = FP_LAYER_HELP[layerId] || fallbackDesc || `${subtitle} — map layer feature. Verify critical details against primary sources.`;
  return `<div class="fp-lyr-wrap"><span class="fp-lyr">${fpE(subtitle)}</span><button type="button" class="fp-tip-btn" aria-expanded="false" aria-label="What is this layer?">ⓘ What is this? ▾</button><div class="fp-tip-pop" role="tooltip">${fpE(help)}</div></div>`;
}
const FP_SAT = { N: 'Suomi NPP', N20: 'NOAA-20 (JPSS-1)', 1: 'NOAA-20 (JPSS-1)', N21: 'NOAA-21 (JPSS-2)', 2: 'NOAA-21 (JPSS-2)',
  T: 'Terra', A: 'Aqua', Terra: 'Terra', Aqua: 'Aqua' };
let fpEl = null;
let fpBody = null;
let fpGetProfile = () => 'car';
let fpLast = null;
const fpDecode = (v) => String(v ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const fpE = (v) => fpDecode(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fpKm = (la1, lo1, la2, lo2) => {
  const r = Math.PI / 180;
  const dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
const fpBearing = (la1, lo1, la2, lo2) => {
  const r = Math.PI / 180;
  const phi1 = la1 * r, phi2 = la2 * r, dLo = (lo2 - lo1) * r;
  const y = Math.sin(dLo) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLo);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
};
const fpLL = (lat, lon) => `${Number(lat).toFixed(5)},${Number(lon).toFixed(5)}`;
const fpGDir = (oLat, oLon, dLat, dLon) => `https://www.google.com/maps/dir/?api=1${oLat == null ? '' : `&origin=${fpLL(oLat, oLon)}`}&destination=${fpLL(dLat, dLon)}&travelmode=driving`;
const fpLink = (href, label, color = '#34d399') => `<a href="${fpE(href)}" target="_blank" rel="noopener noreferrer" style="border-color:${color}">${label}</a>`;
function fpAge(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const h = ms / 3600000;
  return h < 1 ? `${Math.round(ms / 60000)} min` : h < 48 ? `${h.toFixed(1)} h` : `${Math.round(h / 24)} days`;
}
function fpRoot() {
  if (fpEl) return fpEl;
  const st = document.createElement('style');
  st.textContent = `#fire-panel{position:fixed;z-index:30;left:10px;top:52px;width:min(360px,calc(100vw - 20px));max-height:calc(100vh - 110px);overflow-y:auto;
background:linear-gradient(170deg,rgba(10,16,26,.94),rgba(6,10,17,.96));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
border:1px solid rgba(255,214,140,.28);border-radius:12px;
box-shadow:0 18px 48px rgba(0,0,0,.65),0 2px 12px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.06);
color:#e8f0f6;font:12px/1.48 system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;padding:12px 14px;scrollbar-width:thin;scrollbar-color:rgba(255,214,140,.25) transparent}
#fire-panel h3{margin:0 56px 4px 0;font-size:14.5px;font-weight:700;letter-spacing:-.01em;color:#fff7e6}
#fire-panel .fp-lyr-wrap{position:relative;display:inline-flex;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap;min-width:100%}
#fire-panel .fp-lyr{color:#8fa8bc;font-size:11px;font-weight:500;letter-spacing:.02em}
#fire-panel .fp-tip-btn{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,214,140,.34);background:rgba(255,214,140,.09);color:#ffd98a;font:600 10.5px/1.25 system-ui,-apple-system,sans-serif;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}
#fire-panel .fp-tip-btn:hover,#fire-panel .fp-lyr-wrap.tip-open .fp-tip-btn{background:rgba(255,214,140,.2);border-color:rgba(255,214,140,.65);color:#fff7e6}
#fire-panel .fp-tip-pop{position:absolute;left:0;top:calc(100% + 6px);width:100%;max-width:326px;z-index:40;padding:9px 11px;border-radius:9px;background:linear-gradient(170deg,rgba(12,18,29,.97),rgba(7,11,19,.98));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,214,140,.38);box-shadow:0 14px 34px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.07);color:#e8f0f6;font:11.5px/1.45 system-ui,-apple-system,sans-serif;opacity:0;pointer-events:none;transform:translateY(-4px);transition:opacity .16s ease,transform .16s ease}
#fire-panel .fp-lyr-wrap:hover .fp-tip-pop,#fire-panel .fp-lyr-wrap:focus-within .fp-tip-pop,#fire-panel .fp-lyr-wrap.tip-open .fp-tip-pop{opacity:1;pointer-events:auto;transform:translateY(0)}
#fire-panel .fp-hero{display:flex;flex-direction:column;gap:6px;margin:0 0 10px;padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.035);border:1px solid rgba(255,214,140,.18)}
#fire-panel .fp-hero-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
#fire-panel .fp-badge{display:inline-flex;align-items:center;gap:5px;padding:2.5px 9px;border-radius:999px;font:700 10px/1.2 system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;border:1px solid transparent}
#fire-panel .fp-badge.high{background:rgba(244,63,94,.18);border-color:rgba(244,63,94,.55);color:#fecdd3}
#fire-panel .fp-badge.med{background:rgba(245,158,11,.18);border-color:rgba(245,158,11,.55);color:#fde68a}
#fire-panel .fp-badge.low{background:rgba(234,179,8,.15);border-color:rgba(234,179,8,.45);color:#fef08a}
#fire-panel .fp-badge.good{background:rgba(16,185,129,.16);border-color:rgba(16,185,129,.45);color:#a7f3d0}
#fire-panel .fp-badge.info{background:rgba(56,189,248,.16);border-color:rgba(56,189,248,.45);color:#bae6fd}
#fire-panel .fp-reason{font-size:11.5px;line-height:1.38;color:#f1f5f9;font-weight:500;overflow-wrap:anywhere;word-break:break-word}
#fire-panel .fp-sec{margin:11px 0 5px;font-weight:700;color:#ffd98a;font-size:10.5px;text-transform:uppercase;letter-spacing:.08em}
#fire-panel ul{margin:0;padding:0;list-style:none}
#fire-panel li{margin:0 0 5px;padding:6px 9px;border-radius:7px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07);overflow-wrap:anywhere;word-break:break-word}
#fire-panel li.why{background:rgba(244,63,94,.11);border-left:3px solid #f43f5e;color:#ffe4e6}
#fire-panel li.sat{background:rgba(99,102,241,.12);border-left:3px solid #818cf8;color:#e0e7ff}
#fire-panel li.src{background:rgba(16,185,129,.10);border-left:3px solid #10b981;color:#d1fae5}
#fire-panel li.hos{background:rgba(56,189,248,.09);border-left:3px solid #38bdf8;color:#e0f2fe}
#fire-panel li.fp-physics{background:rgba(56,189,248,.11);border-left:3px solid #38bdf8;color:#e0f2fe}
#fire-panel .fp-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
#fire-panel .fp-btns a,#fire-panel .fp-btns button{font:600 11px/1.2 system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;padding:5px 10px;border-radius:7px;border:1px solid rgba(52,211,153,.55);background:rgba(16,185,129,.14);color:#ecfdf5;text-decoration:none;cursor:pointer;transition:background .15s ease,border-color .15s ease,transform .12s ease}
#fire-panel .fp-btns a:hover,#fire-panel .fp-btns button:hover{background:rgba(16,185,129,.26);border-color:#6ee7b7;transform:translateY(-1px)}
#fire-panel .fp-btns a:active,#fire-panel .fp-btns button:active{transform:translateY(0)}
#fire-panel .fp-x{position:absolute;top:10px;right:10px;font:600 11px system-ui;padding:4px 9px;border-radius:7px;border:1px solid rgba(255,214,140,.22);background:rgba(24,39,48,.8);color:#dce8ee;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}
#fire-panel .fp-x:hover{background:rgba(255,214,140,.14);border-color:rgba(255,214,140,.5);color:#fff7e6}
#fire-panel .fp-note{color:#96b4c4;font-size:10.5px;margin-top:6px;line-height:1.4}
#fire-panel .fp-status{color:#ffd98a;font-size:11px;margin-top:5px;min-height:1em}`;
  document.head.append(st);
  fpEl = document.createElement('section');
  fpEl.id = 'fire-panel';
  fpEl.setAttribute('aria-label', 'Selected fire or health facility');
  fpEl.style.display = 'none';
  const x = document.createElement('button');
  x.className = 'fp-x';
  x.type = 'button';
  x.textContent = 'Close';
  x.addEventListener('click', () => { fpEl.style.display = 'none'; document.body.classList.remove('fp-open'); });
  fpBody = document.createElement('div');
  fpEl.append(x, fpBody);
  document.body.append(fpEl);
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && fpEl) { fpEl.style.display = 'none'; document.body.classList.remove('fp-open'); } });
  return fpEl;
}
function fpName(p) {
  let n = p.name ?? p['name:en'] ?? p.facility_name ?? p.facility ?? p.names;
  if (typeof n === 'string' && n.trim().startsWith('{')) { try { n = JSON.parse(n); } catch { /* keep text */ } }
  if (n && typeof n === 'object') n = n.primary || n.common?.en || '';
  return String(n || p.amenity || p.healthcare || 'Health facility (name not reported)');
}
function fpKind(p) {
  const k = p.amenity || p.healthcare || p.category || p.facility_type || p.type || '';
  return typeof k === 'string' ? k.replace(/_/g, ' ') : '';
}
function fpNearest(lat, lon, { limit = 3, maxKm = 250, skipSelf = false } = {}) {
  const out = [];
  const lonSpan = 3 / Math.max(0.2, Math.cos(lat * Math.PI / 180));
  for (const id of FP_HEALTH_IDS) {
    const entry = loaded.get(id);
    if (!entry) continue;
    if (Array.isArray(entry.compactIndex)) {
      for (const pt of entry.compactIndex) {
        const lo = Number(pt[0]), la = Number(pt[1]);
        if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
        if (Math.abs(la - lat) > 3 || Math.abs(lo - lon) > lonSpan) continue;
        const d = fpKm(lat, lon, la, lo);
        if (d > maxKm || (skipSelf && d < 0.05)) continue;
        out.push({ d, lat: la, lon: lo, name: pt[2] || pt[3] || 'Health facility (name not reported)', kind: pt[3] || '', layer: id });
      }
      continue;
    }
    if (!Array.isArray(entry.features)) continue;
    for (const f of entry.features) {
      const c = f.geometry?.coordinates;
      if (!c) continue;
      const lo = Number(c[0]), la = Number(c[1]);
      if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
      if (Math.abs(la - lat) > 3 || Math.abs(lo - lon) > lonSpan) continue;
      const d = fpKm(lat, lon, la, lo);
      if (d > maxKm || (skipSelf && d < 0.05)) continue;
      out.push({ d, lat: la, lon: lo, name: fpName(f.properties || {}), kind: fpKind(f.properties || {}), layer: id });
    }
  }
  out.sort((a, b) => a.d - b.d);
  const res = [];
  for (const h of out) {
    if (res.some((r) => fpKm(r.lat, r.lon, h.lat, h.lon) < 0.05)) continue;
    res.push(h);
    if (res.length >= limit) break;
  }
  return res;
}
async function fpRouteOnMap(a, b, statusEl) {
  const profile = fpGetProfile() || 'car';
  statusEl.textContent = 'Asking the route engine...';
  try {
    const r = await feeds.route(a, b, profile);
    const pick = window.__routeCoords || ((x) => (Array.isArray(x?.geometry) ? x.geometry : x?.geometry?.coordinates || []));
    const coords = pick(r).filter((c) => Number.isFinite(c?.[0]) && Number.isFinite(c?.[1]));
    if (coords.length < 2) throw new Error(r?.error || 'no route returned');
    const km = Math.round((r.distanceM || 0) / 100) / 10;
    const min = Math.round((r.durationS || 0) / 60);
    const line = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords },
      properties: { name: 'Route (' + (r.profile || profile) + ')', distance_km: km, duration_min: min } }] };
    const src = map.getSource('route-line');
    if (src) src.setData(line);
    else {
      map.addSource('route-line', { type: 'geojson', data: line });
      map.addLayer({ id: 'route-line', type: 'line', source: 'route-line', paint: { 'line-color': '#ffd166', 'line-width': 4, 'line-opacity': 0.92 } });
    }
    statusEl.textContent = `Route drawn on the map: ${km.toLocaleString()} km, about ${min} min (${r.profile || profile}, app route engine).`;
  } catch (e) {
    statusEl.textContent = 'Route on map failed (' + String(e?.message || e).slice(0, 80) + ') - use the Google Maps button instead.';
  }
}
function fpHospitalBlock(lat, lon, { skipSelf = false, fromLabel = 'here' } = {}) {
  const wrap = document.createElement('div');
  const draw = () => {
    const list = fpNearest(lat, lon, { skipSelf });
    const have = FP_HEALTH_IDS.filter((id) => {
      const e = loaded.get(id);
      return e && (Array.isArray(e.compactIndex) || Array.isArray(e.features));
    });
    const items = list.map((h, i) => `<li class="hos"><b>${fpE(h.name)}</b>${h.kind ? ` <span style="color:#9fb8c6">(${fpE(h.kind)})</span>` : ''}<br>
      ${h.d.toFixed(1)} km straight line from ${fpE(fromLabel)} - ${fpE(FP_HEALTH_SRC[h.layer] || h.layer)}
      <div class="fp-btns">${fpLink(fpGDir(lat, lon, h.lat, h.lon), 'Drive there - Google Maps')}
      <button type="button" data-i="${i}" class="fp-route" style="border-color:#ffd166;background:rgba(255,209,102,.14)">Route on map</button>
      ${fpLink(`https://www.openstreetmap.org/directions?from=${fpLL(lat, lon)}&to=${fpLL(h.lat, h.lon)}`, 'OSM directions', '#38bdf8')}</div></li>`).join('');
    const none = have.length
      ? '<li class="hos">No health facility within 250 km in the map\'s facility data. Use the Google Maps search below.</li>'
      : '<li class="hos">Health-facility layers are not loaded yet.</li>';
    wrap.innerHTML = `<div class="fp-sec">Nearest health facilities</div><ul>${items || none}</ul>
      <div class="fp-btns">${fpLink(`https://www.google.com/maps/search/hospital/@${fpLL(lat, lon)},12z`, 'Search hospitals near here - Google Maps', '#38bdf8')}</div>
      <div class="fp-status"></div>
      <div class="fp-note">Nearest = straight-line distance in the facilities this map has loaded (${fpE(have.map((id) => FP_HEALTH_SRC[id]).join(', ') || 'none')}); the Overture layer is an overview sample, so a closer facility may exist - check with the Google Maps search. Operation, capacity and safe access are not verified.</div>`;
    const status = wrap.querySelector('.fp-status');
    wrap.querySelectorAll('.fp-route').forEach((btn) => btn.addEventListener('click', () => {
      const h = list[Number(btn.dataset.i)];
      if (h) fpRouteOnMap([lon, lat], [h.lon, h.lat], status);
    }));
    return have.length;
  };
  if (!draw()) {
    const defs = [...LAYERS, ...LIVE].filter((d) => FP_HEALTH_IDS.includes(d.id) && !loaded.has(d.id));
    Promise.all(defs.map((d) => ensureLoaded(d).catch(() => {}))).then(() => { if (wrap.isConnected) draw(); });
  }
  return wrap;
}
/* ---- Verify with Telegraph (testnet) - buys route ETA + forecast via /api/telegraph ---- */
const TG_SIGNAL = (h) => `https://devnode.telegraphprotocol.com/engine/v1/signal/${encodeURIComponent(h)}`;
function tgResultText(p) {
  const r = p.result && typeof p.result === 'object' ? p.result : null;
  if (!p.ok) return `Not reported (Telegraph: ${p.error || 'no answer'})`;
  if (p.kind === 'route') {
    const s = Number(r?.duration);
    return Number.isFinite(s) ? `Drive time ${Math.round(s / 60)} min (bought route ETA)` : 'Drive time: Not reported (answer had no duration)';
  }
  if (!r) return 'Forecast: Not reported (empty answer)';
  const parts = [];
  if (r.when) parts.push(String(r.when));
  if (Number.isFinite(Number(r.temp_max_c))) parts.push(`high ${Math.round(Number(r.temp_max_c))} C`);
  if (Number.isFinite(Number(r.temp_min_c))) parts.push(`low ${Math.round(Number(r.temp_min_c))} C`);
  if (Number.isFinite(Number(r.precipitation_probability_pct))) parts.push(`rain chance ${Math.round(Number(r.precipitation_probability_pct))}%`);
  if (r.condition) parts.push(String(r.condition));
  return parts.length ? `Forecast: ${parts.join(', ')}` : 'Forecast: Not reported (no forecast fields in answer)';
}
function fpTelegraphBlock(lat, lon) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="fp-sec">Verify with Telegraph (testnet)</div>
    <div class="fp-btns"><button type="button" class="fp-tg" style="border-color:#a78bfa;background:rgba(139,92,246,.18)">Verify with Telegraph</button></div>
    <div class="fp-status fp-tg-status"></div><ul class="fp-tg-out"></ul>
    <div class="fp-note">Buys a 24 h forecast at the fire and drive times to the 2 nearest facilities from ranked Telegraph miners (testnet USDC, capped per click and per day). Only rounded coordinates are sent; Telegraph requests are public. A person should confirm before acting.</div>`;
  const btn = wrap.querySelector('.fp-tg');
  const status = wrap.querySelector('.fp-tg-status');
  const out = wrap.querySelector('.fp-tg-out');
  btn.addEventListener('click', async () => {
    const near = fpNearest(lat, lon, { limit: 2 });
    btn.disabled = true;
    status.textContent = 'Buying intelligence through Telegraph...';
    out.innerHTML = '';
    try {
      const r = await fetch('/api/telegraph/verify-fire', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fire: { lat, lon }, hospitals: near.map((h) => ({ lat: h.lat, lon: h.lon })) }),
      });
      let j = null;
      try { j = await r.json(); } catch { j = null; }
      if (!r.ok || !j) throw new Error(j?.error || (r.status === 404 ? 'verify service not available on this server' : `HTTP ${r.status}`));
      const rows = (j.purchases || []).map((p) => {
        const h = p.kind === 'route' ? near[p.hospitalIndex] : null;
        const label = p.kind === 'route' ? `Route to ${h ? h.name : 'facility'}` : 'Weather at the fire';
        const ev = p.ok
          ? `miner ${fpE(p.miner_id ?? 'Not reported')} - cost ${p.cost_usd != null ? '$' + fpE(p.cost_usd) : 'Not reported'} - ${p.latency_ms} ms<br>receipt: ${p.signal_hash ? `<a href="${fpE(TG_SIGNAL(p.signal_hash))}" target="_blank" rel="noopener noreferrer" style="color:#c4b5fd">${fpE(String(p.signal_hash).slice(0, 18))}...</a>` : 'Not reported'}`
          : `${fpE(p.intent)} - no charge recorded`;
        return { p, h, html: `<li class="sat"><b>${fpE(label)}</b><br>${fpE(tgResultText(p))}<br><span style="color:#c7d2fe;font-size:10.5px">${fpE(p.intent)} - ${ev}</span></li>` };
      });
      const routed = rows.filter((x) => x.p.kind === 'route' && x.p.ok && Number.isFinite(Number(x.p.result?.duration)) && x.h)
        .sort((a, b) => Number(a.p.result.duration) - Number(b.p.result.duration));
      const best = routed[0]
        ? `<li class="why"><b>Fastest by bought drive time:</b> ${fpE(routed[0].h.name)} - ${Math.round(Number(routed[0].p.result.duration) / 60)} min ${fpLink(fpGDir(lat, lon, routed[0].h.lat, routed[0].h.lon), 'Drive there - Google Maps')}</li>`
        : '';
      out.innerHTML = best + rows.map((x) => x.html).join('');
      status.textContent = `${fpE(j.network || 'Telegraph testnet')} - spent this click $${fpE(j.spent_this_click_usd)} - today $${fpE(j.spent_today_usd)} of $${fpE(j.caps_usd?.daily)} cap - wallet ${fpE(String(j.address || '').slice(0, 10))}...`;
    } catch (e) {
      status.textContent = `Not reported (Telegraph: ${String(e?.message || e).slice(0, 120)})`;
    } finally {
      btn.disabled = false;
    }
  });
  return wrap;
}
let fpLiveAbort = null;
function fpLiveContextBlock(lat, lon, opts = {}) {
  if (fpLiveAbort) { try { fpLiveAbort.abort(); } catch {} }
  const ac = new AbortController();
  fpLiveAbort = ac;
  const wrap = document.createElement('div');
  wrap.className = 'fp-live-ctx';
  const nearList = fpNearest(lat, lon, { skipSelf: fpLast?.kind === 'facility', limit: 8 });
  const phys = computeCarePotential(lat, lon, nearList.map((h) => ({ km: h.d, exposure: 0 })));
  const spofTag = phys.singlePointOfFailure ? ' · <span style="color:#fda4af">⚠ Single-Point-of-Failure</span>' : '';
  const airTag = phys.phase === 'AIRBRIDGE_CRITICAL' ? '🚁 AIRBRIDGE PHASE TRANSITION' : 'Ground-viable';
  const unosatUrl = 'https://unosat.org/products/';
  const oamUrl = `https://map.openaerialmap.org/#/${Number(lon).toFixed(4)},${Number(lat).toFixed(4)},12`;
  const rwUrl = 'https://reliefweb.int/disasters';

  wrap.innerHTML = `<div class="fp-sec">Live air, smoke, GPS &amp; medevac context</div>
    <ul class="fp-ctx-list">
      <li class="fp-physics"><b>Care Physics &amp; Resilience:</b> Golden-Hour Potential Φ = ${phys.phi.toFixed(2)} · Redundancy Entropy H = ${phys.entropy.toFixed(2)}${spofTag} · Airbridge Criticality Λ = ${phys.lambdaAir.toFixed(2)} (${airTag})<br><span style="color:#96b4c4;font-size:10.5px">(Mathematical proximity model — facility open status &amp; landing safety Not verified)</span></li>
      <li class="why fp-smoke-row">Smoke / aerosol plume: checking Open-Meteo / <abbr class="cg-tip" title="Copernicus Atmosphere Monitoring Service — European aerosol, PM2.5, and smoke plume forecast">CAMS</abbr>…</li>
      <li class="sat fp-medevac-row">Air / medevac context (120 NM): checking weather &amp; ADS-B…</li>
      <li class="sat fp-navq-row">GPS / GNSS navigation quality (<abbr class="cg-tip" title="Automatic Dependent Surveillance-Broadcast Navigation Accuracy Category for Position — aircraft-reported GNSS precision (0 = lost)">ADS-B NACp</abbr>): checking 250 NM…</li>
      <li class="src fp-pulse-row">Space weather &amp; Global Disaster Pulse: checking NOAA / EONET / UN OCHA…</li>
    </ul>
    <div class="fp-btns">
      <button type="button" class="fp-n2yo-btn" style="border-color:#ffd166;background:rgba(255,209,102,.12)">Check overhead satellites (N2YO)</button>
      <button type="button" class="fp-scenes-btn" style="border-color:#a855f7;background:rgba(168,85,247,.16)">Check Sentinel-2 &amp; Planet scenes</button>
      ${fpLink(unosatUrl, 'UNOSAT', '#38bdf8')}
      ${fpLink(oamUrl, 'OpenAerialMap', '#fbbf24')}
      ${fpLink(rwUrl, 'ReliefWeb', '#f97316')}
    </div>
    <div class="fp-note fp-n2yo-res"></div>
    <div class="fp-note fp-scenes-res"></div>`;
  const listEl = wrap.querySelector('.fp-ctx-list');
  const smokeEl = wrap.querySelector('.fp-smoke-row');
  const medEl = wrap.querySelector('.fp-medevac-row');
  const navEl = wrap.querySelector('.fp-navq-row');
  const pulseEl = wrap.querySelector('.fp-pulse-row');
  const n2Btn = wrap.querySelector('.fp-n2yo-btn');
  const n2Res = wrap.querySelector('.fp-n2yo-res');
  const scBtn = wrap.querySelector('.fp-scenes-btn');
  const scRes = wrap.querySelector('.fp-scenes-res');
  const q = `lat=${encodeURIComponent(lat.toFixed(4))}&lon=${encodeURIComponent(lon.toFixed(4))}`;

  const near = nearList[0];
  const nearKm = near ? Number(near.d ?? near.km) : null;
  const altKm = Number.isFinite(Number(opts.altFacilityKm)) ? Number(opts.altFacilityKm) : null;
  const isAirbridge = Boolean(opts.isAirbridge) || (altKm !== null && altKm >= 20) || !near || (nearKm !== null && nearKm >= 20);
  let airbridgeEl = null;
  const updateAirbridge = (m) => {
    if (!isAirbridge) return;
    if (!airbridgeEl) {
      airbridgeEl = document.createElement('li');
      airbridgeEl.className = 'fp-airbridge';
      listEl?.prepend(airbridgeEl);
    }
    const reason = near && nearKm !== null
      ? `nearest documented ground facility ${near.name} at ${nearKm.toFixed(1)} km`
      : altKm !== null
        ? `nearest documented backup ${altKm.toFixed(1)} km`
        : 'none within 250 km';
    const adsbPart = m?.status === 'ok'
      ? `ADS-B (120 NM): ${m.rotorcraftCount120nm ?? 0} rotorcraft, ${m.aircraftCount120nm ?? 0} aircraft` +
        (m.windKt != null ? ` · Wind ${m.windKt} kt, Vis ${m.visibilityKm ?? 'Not reported'} km` : '')
      : 'ADS-B & weather: Not reported';
    airbridgeEl.textContent = `Heli & Drone Medevac Airbridge Advisory: No documented ground hospital within 20 km (${reason}). ${adsbPart}. Landing conditions, aircraft availability & dispatch: Not verified`;
  };
  if (isAirbridge) updateAirbridge(null);

  fetch(`/api/air-quality/smoke?${q}`, { signal: ac.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((s) => {
      if (ac.signal.aborted) return;
      if (!s || s.status !== 'ok') {
        smokeEl.textContent = 'Smoke / aerosol plume: Not reported';
        return;
      }
      const parts = [s.plumeLevel || 'Not reported'];
      if (s.pm25 != null) parts.push(`PM2.5 ${s.pm25} µg/m³`);
      if (s.pm10 != null) parts.push(`PM10 ${s.pm10} µg/m³`);
      if (s.carbonMonoxide != null) parts.push(`CO ${s.carbonMonoxide} µg/m³`);
      if (s.aerosolOpticalDepth != null) parts.push(`AOD ${s.aerosolOpticalDepth}`);
      if (s.usAqi != null) parts.push(`US AQI ${s.usAqi}`);
      const line = `Smoke / aerosol plume (CAMS/Open-Meteo): ${parts.join(' · ')}`;
      smokeEl.innerHTML = `Smoke / aerosol plume (<abbr class="cg-tip" title="Copernicus Atmosphere Monitoring Service — European aerosol, PM2.5, and smoke plume forecast">CAMS</abbr>/Open-Meteo): ${fpE(parts.join(' · '))}`;
      if (fpLast) fpLast.lines.push(line);
    })
    .catch(() => { if (!ac.signal.aborted) smokeEl.textContent = 'Smoke / aerosol plume: Not reported'; });

  fetch(`/api/aviation/medevac?${q}`, { signal: ac.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((m) => {
      if (ac.signal.aborted) return;
      if (!m || m.status !== 'ok') {
        medEl.textContent = 'Air / medevac context: Not reported';
        return;
      }
      updateAirbridge(m);
      const wx = [];
      if (m.windKt != null) wx.push(`Wind ${m.windKt} kt${m.windDirDeg != null ? ` (${m.windDirDeg}°)` : ''}`);
      if (m.gustsKt != null) wx.push(`Gusts ${m.gustsKt} kt`);
      if (m.visibilityKm != null) wx.push(`Vis ${m.visibilityKm} km`);
      if (m.cloudCoverPct != null) wx.push(`Cloud ${m.cloudCoverPct}%`);
      const acft = m.nearestAirframe
        ? `Nearest ADS-B ${m.nearestAirframe.isHeli ? 'heli' : 'aircraft'}: ${m.nearestAirframe.callsign} (${m.nearestAirframe.type}) ${m.nearestAirframe.distanceKm} km away, ${m.nearestAirframe.speedKt} kt`
        : `ADS-B within 120 NM: ${m.rotorcraftCount120nm || 0} helis, ${m.aircraftCount120nm || 0} aircraft`;
      const line = `Air / medevac weather (Open-Meteo + adsb.lol): ${wx.join(', ') || 'Not reported'} · ${acft} · Landing/dispatch status: Not verified`;
      medEl.textContent = line;
      if (fpLast) fpLast.lines.push(line);
      if (fpLast?.kind === 'fire' && m.windDirDeg != null && m.windKt != null && Number.isFinite(Number(m.windDirDeg)) && Number(m.windKt) >= 5) {
        if (near) {
          const downwind = (Number(m.windDirDeg) + 180) % 360;
          const brg = fpBearing(lat, lon, near.lat, near.lon);
          const diff = Math.abs(((downwind - brg + 540) % 360) - 180);
          if (diff <= 45) {
            const caution = 'Wind caution: surface wind blowing generally toward nearest facility route — caregiver confirm before travel (road safety not verified).';
            const li = document.createElement('li');
            li.className = 'why';
            li.textContent = caution;
            listEl?.append(li);
            fpLast.lines.push(caution);
          }
        }
      }
    })
    .catch(() => { if (!ac.signal.aborted) medEl.textContent = 'Air / medevac context: Not reported'; });

  fetch(`/api/caregap/navigation-quality?${q}`, { signal: ac.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((nav) => {
      if (ac.signal.aborted) return;
      if (!nav || !Array.isArray(nav.features)) {
        navEl.innerHTML = 'GPS / GNSS navigation quality (<abbr class="cg-tip" title="Automatic Dependent Surveillance-Broadcast Navigation Accuracy Category for Position — aircraft-reported GNSS precision (0 = lost)">ADS-B NACp</abbr>): Not reported';
        return;
      }
      const sum = nav.features.reduce((acc, ft) => {
        const p = ft.properties || {};
        acc.samples += Number(p.samples) || 0;
        acc.reported += Number(p.reported) || 0;
        acc.low += Number(p.low_accuracy) || 0;
        if (p.state === 'low-accuracy-reported') acc.cells += 1;
        return acc;
      }, { samples: 0, reported: 0, low: 0, cells: 0 });
      const pct = sum.reported ? Math.round((sum.low / sum.reported) * 100) : null;
      const cond = sum.reported === 0
        ? 'No aircraft receiver coverage here right now — GPS condition unknown, not clear.'
        : pct >= 20
          ? '⚠ Possible GNSS jamming/conflict interference detected from overhead aircraft — ambulance, drone & relief teams near this site should use offline maps / backup navigation.'
          : 'No strong interference signature right now.';
      if (pct !== null && pct >= 20) navEl.className = 'fp-airbridge fp-navq-row';
      const line = `GPS / GNSS quality (ADS-B NACp, ${nav.source || 'adsb.lol'}${nav.stale ? ', stale' : ''}): ${sum.samples} samples, ${sum.low}/${sum.reported} degraded${pct !== null ? ` (${pct}%)` : ''}, ${sum.cells} affected 0.5° cells. ${cond} Cause: Not verified.`;
      navEl.innerHTML = `GPS / GNSS quality (<abbr class="cg-tip" title="Automatic Dependent Surveillance-Broadcast Navigation Accuracy Category for Position — aircraft-reported GNSS precision (0 = lost)">ADS-B NACp</abbr>, ${fpE(nav.source || 'adsb.lol')}${nav.stale ? ', stale' : ''}): ${sum.samples} samples, ${sum.low}/${sum.reported} degraded${pct !== null ? ` (${pct}%)` : ''}, ${sum.cells} affected 0.5° cells. ${fpE(cond)} Cause: Not verified.`;
      if (fpLast) fpLast.lines.push(line);
    })
    .catch(() => { if (!ac.signal.aborted) navEl.innerHTML = 'GPS / GNSS navigation quality (<abbr class="cg-tip" title="Automatic Dependent Surveillance-Broadcast Navigation Accuracy Category for Position — aircraft-reported GNSS precision (0 = lost)">ADS-B NACp</abbr>): Not reported'; });

  fetch(`/api/humanitarian/global-pulse?${q}`, { signal: ac.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((pulse) => {
      if (ac.signal.aborted) return;
      if (!pulse || pulse.status !== 'ok') {
        pulseEl.textContent = 'Space weather & Global Disaster Pulse: Not reported';
        return;
      }
      const eTop = pulse.nearestEonet?.[0];
      const eStr = eTop ? ` · Nearest NASA EONET: ${eTop.title} (${eTop.category}${eTop.distanceKm != null ? `, ${eTop.distanceKm} km` : ''})` : '';
      const rwTop = pulse.reliefWebDisasters?.[0];
      const rwStr = rwTop ? ` · UN OCHA ReliefWeb: ${rwTop.name}` : '';
      const line = `Global Pulse (NOAA SWPC / NASA EONET / UN OCHA): Kp ${pulse.kpIndex ?? 'Not reported'} (${pulse.spaceWeatherStatus || 'Not reported'})${eStr}${rwStr}`;
      pulseEl.textContent = line;
      if (fpLast) fpLast.lines.push(line);
    })
    .catch(() => { if (!ac.signal.aborted) pulseEl.textContent = 'Space weather & Global Disaster Pulse: Not reported'; });

  n2Btn.addEventListener('click', async () => {
    n2Btn.disabled = true;
    n2Res.textContent = 'Querying N2YO overhead satellites…';
    try {
      const n = await feeds.n2yoAbove(lat, lon);
      n2Res.innerHTML = n2yoHtml(n);
    } catch (e) {
      n2Res.textContent = `Overhead satellites: Not reported (${String(e?.message || e).slice(0, 80)})`;
    } finally {
      n2Btn.disabled = false;
    }
  });

  scBtn.addEventListener('click', async () => {
    scBtn.disabled = true;
    scRes.textContent = 'Querying Copernicus Sentinel-2 & Planet Labs scenes…';
    try {
      const [cop, pl] = await Promise.all([
        fetch(`/api/copernicus/scenes?${q}`, { cache: 'no-store' }).then((r) => r.json().catch(() => null)).catch(() => null),
        fetch(`/api/planet/scenes?${q}`, { cache: 'no-store' }).then((r) => r.json().catch(() => null)).catch(() => null),
      ]);
      const parts = [];
      if (cop?.status === 'ok' && cop.scenes?.length) {
        const top = cop.scenes[0];
        const dt = top.datetime ? `${String(top.datetime).slice(0, 16).replace('T', ' ')} UTC` : 'Not reported';
        parts.push(`<div><b>Sentinel-2 (10m):</b> ${fmt(cop.totalReturned ?? cop.scenes.length)} scenes · latest ${fpE(dt)} · ${top.cloudCover ?? 'Not reported'}% cloud</div>`);
      } else {
        parts.push(`<div><b>Sentinel-2 (10m):</b> ${fpE(cop?.reason || cop?.error || 'Not reported')}</div>`);
      }
      if (pl?.status === 'ok' && pl.scenes?.length) {
        const top = pl.scenes[0];
        const dt = top.acquired ? `${String(top.acquired).slice(0, 16).replace('T', ' ')} UTC` : 'Not reported';
        parts.push(`<div><b>Planet (0.5m–3m):</b> ${fmt(pl.totalReturned ?? pl.scenes.length)} scenes · latest ${fpE(dt)} · ${top.pixelResolutionM ?? '0.5–3'}m · ${top.cloudCover ?? 'Not reported'}% cloud</div>`);
      } else {
        parts.push(`<div><b>Planet (0.5m–3m):</b> ${fpE(pl?.reason || pl?.error || 'Not reported')}</div>`);
      }
      scRes.innerHTML = parts.join('');
    } catch (e) {
      scRes.textContent = `Satellite scenes: Not reported (${String(e?.message || e).slice(0, 80)})`;
    } finally {
      scBtn.disabled = false;
    }
  });
  return wrap;
}

function showBriefingPanel(item) {
  const el = fpRoot();
  const lat = Number(item.lat), lon = Number(item.lon);
  const badge = triageBadgeLabel(item);
  const sevCls = item.hazard === 'medevac-airbridge' || Number(item.severity) >= 0.45 ? 'high'
    : Number(item.severity) >= 0.25 ? 'med' : 'info';
  const title = `${item.name} (${item.iso2})`;
  const altTxt = Number.isFinite(item.altFacilityKm) ? `${item.altFacilityKm.toFixed(1)} km` : 'Not reported';
  const lines = [
    `Record source: CareGap Golden-Hour Triage (${item.hazard})`,
    `Matched event: ${item.event || 'Active hazard exposure'}`,
    `Catchment / scope: ${item.catchmentPop || 'Not reported'}`,
    `Nearest backup distance: ${altTxt}`,
    `Coordinates: ${lat.toFixed(5)}, ${lon.toFixed(5)}`,
  ];
  fpLast = { kind: 'triage', lat, lon, title, lines: [...lines] };
  fpBody.innerHTML = `<h3>${fpE(title)}</h3>${fpLayerTipHtml('local-caregap-hazard', 'Golden-Hour Multi-Hazard Triage')}
    <div class="fp-hero"><div class="fp-hero-top"><span class="fp-badge ${sevCls}">${fpE(badge)}</span><span style="color:#9fb8c6;font-size:10.5px">#${fpE(String(item.rank || '—'))}</span></div>
      <div class="fp-reason">${fpE(item.event || 'Active hazard exposure')}</div></div>
    <ul>${lines.map((t) => `<li${/^Record source/.test(t) ? ' class="src"' : ''}>${fpE(t)}</li>`).join('')}</ul>
    <div class="fp-btns">${fpLink(fpGDir(null, null, lat, lon), 'Drive here - Google Maps')}
    ${fpLink(`https://www.openstreetmap.org/directions?to=${fpLL(lat, lon)}`, 'OSM directions', '#38bdf8')}
    <button type="button" class="fp-sitrep" style="border-color:#2dd4bf;background:rgba(20,184,166,.16)">Copy SitRep</button></div>`;
  fpBody.append(fpLiveContextBlock(lat, lon, {
    altFacilityKm: item.altFacilityKm,
    isAirbridge: item.hazard === 'medevac-airbridge',
  }));
  fpBody.append(fpHospitalBlock(lat, lon, { fromLabel: 'this triage site' }));
  fpWireSitrep();
  fpWireTips();
  el.style.display = 'block';
  document.body.classList.add('fp-open');
  el.scrollTop = 0;
}
function fpFireInfo(p) {
  const tok = String(p.name || '').split(/\s+/);
  const clean = (v) => (v && v !== 'undefined' && v !== 'null' && v !== 'FRP' ? v : '');
  const satRaw = String(p.satellite ?? clean(tok[0]) ?? '');
  const instRaw = String(p.instrument ?? clean(tok[1]) ?? '').toUpperCase();
  const sat = satRaw ? (FP_SAT[satRaw] ? `${FP_SAT[satRaw]} (${satRaw})` : satRaw) : 'Not reported';
  const pixel = instRaw.startsWith('VIIRS') ? '375 m pixel' : instRaw.startsWith('MODIS') ? '1 km pixel' : 'pixel size not reported';
  const frp = Number(p.frp);
  const cs = String(p.confidence ?? '').trim().toLowerCase();
  const cn = Number(cs);
  const conf = !cs ? 'Not reported' : cs === 'l' || cs === 'low' ? 'low' : cs === 'n' || cs === 'nominal' ? 'nominal'
    : cs === 'h' || cs === 'high' ? 'high' : Number.isFinite(cn) ? `${cn}% (${cn >= 80 ? 'high' : cn >= 30 ? 'nominal' : 'low'})` : cs;
  const m = String(p.acq || '').trim().match(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,4})$/);
  let acq = String(p.acq || '').trim() || 'Not reported';
  let acqMs = NaN;
  if (m) {
    const t = m[2].padStart(4, '0');
    acq = `${m[1]} ${t.slice(0, 2)}:${t.slice(2)} UTC`;
    acqMs = Date.parse(`${m[1]}T${t.slice(0, 2)}:${t.slice(2)}:00Z`);
  }
  const dn = String(p.daynight || '').toUpperCase();
  return { sat, inst: instRaw || 'Not reported', pixel, frp, conf, acq, acqMs, pass: dn === 'D' ? 'daytime pass' : dn === 'N' ? 'night-time pass' : 'day/night not reported',
    bt: Number(p.brightness), version: p.version };
}
function showFirePanel(p, lat, lon) {
  const el = fpRoot();
  const f = fpFireInfo(p);
  const frpTxt = Number.isFinite(f.frp) ? `${f.frp.toFixed(1)} MW` : 'Not reported';
  const cls = !Number.isFinite(f.frp) ? 'FRP not reported, so no intensity class.'
    : f.frp >= 45 ? 'High FRP (45 MW or more): intense burning - typical of an uncontained wildfire or a large biomass/crown fire.'
      : f.frp >= 12 ? 'Medium FRP (12-45 MW): typical of brush fires, crop/stubble burning or a partly contained wildfire.'
        : 'Low FRP (under 12 MW): a small or cooler heat source - e.g. a contained ground burn, industrial/factory or kiln heat, gas flare, or campus/HVAC anomaly.';
  const age = Number.isFinite(f.acqMs) ? ` (${fpAge(Date.now() - f.acqMs)} ago)` : '';
  fpLast = { kind: 'fire', lat, lon, title: `Active fire - FRP ${frpTxt}`, lines: [] };
  const lines = [
    ['why', `Why it is shown: the satellite's thermal-infrared channels saw this ${f.pixel} much hotter than its surroundings (a thermal anomaly), and NASA's active-fire algorithm classed it as fire.`],
    ['why', `Intensity: ${cls} FIRMS does not say what is burning - the type is a guide from FRP only.`],
    ['why', `Fire Radiative Power: ${frpTxt} - confidence: ${f.conf}${Number.isFinite(f.bt) ? ` - brightness temperature: ${Math.round(f.bt)} K` : ''}`],
    ['sat', `Satellite: ${f.sat} - instrument: ${f.inst} (${f.pixel})`],
    ['sat', `Acquired: ${f.acq}${age} - ${f.pass}`],
    ['src', `Data: NASA FIRMS active fires (near real time) via this app's /api/firms${f.version ? ` - product version ${f.version}` : ''}. The map samples points for display when there are very many.`],
    ['', `Location: ${lat.toFixed(5)}, ${lon.toFixed(5)}`],
  ];
  const sevCls = !Number.isFinite(f.frp) ? 'info' : f.frp >= 45 ? 'high' : f.frp >= 12 ? 'med' : 'low';
  const sevLbl = !Number.isFinite(f.frp) ? 'UNRATED · NOT REPORTED' : f.frp >= 45 ? `HIGH · ${frpTxt}` : f.frp >= 12 ? `MEDIUM · ${frpTxt}` : `LOW · ${frpTxt}`;
  const reason1 = `Thermal anomaly (${f.pixel}) · ${f.conf} confidence · ${f.sat}`;
  fpLast.lines = lines.map((l) => l[1]);
  fpBody.innerHTML = `<h3>Active fire - ${fpE(frpTxt)} (${fpE(f.conf)} confidence)</h3>${fpLayerTipHtml('live-fires', 'Active fires - NASA FIRMS')}
    <div class="fp-hero"><div class="fp-hero-top"><span class="fp-badge ${sevCls}">${fpE(sevLbl)}</span><span style="color:#9fb8c6;font-size:10.5px">${fpE(f.acq)}${fpE(age)}</span></div>
      <div class="fp-reason">${fpE(reason1)}</div></div>
    <div class="fp-sec">What it is and where the data came from</div>
    <ul>${lines.map(([c, t]) => `<li${c ? ` class="${c}"` : ''}>${fpE(t)}</li>`).join('')}</ul>
    <div class="fp-btns">${fpLink(`https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${Number(lon).toFixed(4)},${Number(lat).toFixed(4)},11z`, 'Open in NASA FIRMS map', '#f97316')}
    ${fpLink(`https://browser.dataspace.copernicus.eu/?zoom=13&lat=${Number(lat).toFixed(5)}&lng=${Number(lon).toFixed(5)}`, 'Sentinel imagery - Copernicus', '#818cf8')}
    <button type="button" class="fp-sitrep" style="border-color:#2dd4bf;background:rgba(20,184,166,.16)">Copy SitRep</button></div>`;
  fpBody.append(fpLiveContextBlock(lat, lon));
  fpBody.append(fpHospitalBlock(lat, lon, { fromLabel: 'the fire' }));
  fpBody.append(fpTelegraphBlock(lat, lon));
  fpWireSitrep();
  fpWireTips();
  el.style.display = 'block';
  document.body.classList.add('fp-open');
  el.scrollTop = 0;
}
function showFacilityPanel(props, layerId, lat, lon) {
  window.__hideCctvHoverTip?.();
  if (layerId === 'live-cctv') { try { window.__poiCards?.close?.(); } catch {} }
  const el = fpRoot();
  const p = props || {};
  const def = [...LAYERS, ...LIVE].find((d) => d.id === layerId);
  let card = null;
  try { card = window.__poiCards?.cardFor?.(p, layerId) || null; } catch { card = null; }
  let rawTitle = card?.title;
  if (!rawTitle) {
    const n = p.name ?? p['name:en'] ?? p.facility_name ?? p.facility ?? p.names ?? p.title ?? p.callsign ?? p.place;
    rawTitle = n ? fpName(p) : (FP_HEALTH_IDS.includes(layerId) ? fpName(p) : (def?.name || layerId));
  }
  const title = fpDecode(rawTitle);
  let lines = Array.isArray(card?.lines) ? card.lines.map(fpDecode).filter(Boolean) : [];
  if (!lines.length) {
    for (const [k, v] of Object.entries(p)) {
      if (lines.length >= 12) break;
      if (!k || k.startsWith('_') || v === null || v === undefined || v === '') continue;
      const val = typeof v === 'object' ? JSON.stringify(v) : String(v);
      if (!val || val === '{}' || val === '[]') continue;
      const label = k.replace(/[_:]+/g, ' ').trim().replace(/^\w/, (c) => c.toUpperCase());
      lines.push(`${label}: ${fpDecode(val)}`);
    }
  }
  const rb = String(p.risk_band || '').toLowerCase();
  const ab = String(p.access_band || '').toLowerCase();
  let fBadge;
  if (rb === 'high') fBadge = ['high', 'HIGH HAZARD EXPOSURE'];
  else if (rb === 'medium') fBadge = ['med', 'MEDIUM HAZARD EXPOSURE'];
  else if (rb === 'low') fBadge = ['low', 'LOW HAZARD EXPOSURE'];
  else if (ab === 'desert') fBadge = ['high', 'CARE DESERT'];
  else if (ab === 'gap') fBadge = ['med', 'ACCESS GAP'];
  else if (ab === 'limited') fBadge = ['low', 'LIMITED ACCESS'];
  else if (ab === 'served') fBadge = ['good', 'SERVED'];
  else if (layerId === 'live-earthquakes') {
    const mag = Number(p.mag ?? p.magnitude);
    fBadge = [Number.isFinite(mag) ? (mag >= 5 ? 'high' : mag >= 3.5 ? 'med' : 'low') : 'info',
      Number.isFinite(mag) ? `M${mag.toFixed(1)} EARTHQUAKE` : 'EARTHQUAKE'];
  } else if (layerId === 'gdacs-alerts') {
    const al = String(p.alertlevel || p.alert_level || '').trim();
    const alLow = al.toLowerCase();
    fBadge = [alLow === 'red' ? 'high' : alLow === 'orange' ? 'med' : alLow === 'green' ? 'good' : 'info',
      al ? `GDACS ${al.toUpperCase()}` : 'GDACS ALERT'];
  } else if (layerId === 'live-gurdwaras' || layerId === 'harmandir-3d') {
    fBadge = ['good', layerId === 'harmandir-3d' ? 'SRI HARMANDIR SAHIB' : 'GURDWARA · LANGAR'];
  } else if (['live-cyclones', 'live-perimeters', 'live-bhote', 'live-bhote-locator'].includes(layerId)) {
    fBadge = ['high', (fpKind(p) || def?.kind || 'HAZARD').toUpperCase()];
  } else if (['nav-quality', 'blackout-planes'].includes(layerId)) {
    fBadge = ['med', (fpKind(p) || def?.kind || layerId.replace(/-/g, ' ')).toUpperCase()];
  } else if (layerId === 'live-alpr') {
    fBadge = ['med', 'ALPR CAMERA'];
    const zone = p['surveillance:zone'] || p.surveillance_zone || p.zone || '';
    const osmId = p.osm_id || p.id || '';
    const alprLines = [
      p.direction !== undefined && p.direction !== null && p.direction !== '' ? `Direction: ${fpDecode(String(p.direction))}°` : '',
      p.operator ? `Operator: ${fpDecode(String(p.operator))}` : '',
      p.brand ? `Brand: ${fpDecode(String(p.brand))}` : '',
      zone ? `Surveillance Zone: ${fpDecode(String(zone))}` : '',
      osmId ? `OSM ID: ${fpDecode(String(osmId))}` : '',
    ].filter(Boolean);
    if (alprLines.length) lines = alprLines;
  } else if (['live-flights', 'live-military', 'local-adsb', 'live-vessels', 'live-satellites', 'live-starlink', 'live-disaster-eo', 'caregap-global-satellites', 'live-launches'].includes(layerId)) {
    fBadge = ['info', (fpKind(p) || def?.kind || 'LIVE TRACKING').toUpperCase()];
  } else {
    fBadge = ['info', (fpKind(p) || def?.kind || 'MAP FEATURE').toUpperCase()];
  }
  const layerSubtitle = card?.layerName || FP_HEALTH_SRC[layerId] || def?.name || layerId;
  const fReason = lines[0] || `${layerSubtitle} · ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  const isHealth = FP_HEALTH_IDS.includes(layerId);
  fpLast = { kind: isHealth ? 'facility' : layerId, lat, lon, title, lines: [...lines, `Location: ${lat.toFixed(5)}, ${lon.toFixed(5)}`] };
  const extraBtns = [];
  if (typeof p.more === 'string' && p.more.trim()) extraBtns.push(fpLink(p.more.trim(), 'More info', '#ffc83d'));
  if (typeof p.report === 'string' && /^https?:\/\//i.test(p.report.trim())) extraBtns.push(fpLink(p.report.trim(), 'GDACS report', '#f97316'));
  if (typeof p.website === 'string' && /^https?:\/\//i.test(p.website.trim())) extraBtns.push(fpLink(p.website.trim(), 'Website', '#a78bfa'));
  if (window.__fpCctvTimer) { clearInterval(window.__fpCctvTimer); window.__fpCctvTimer = null; }
  const camId = (layerId === 'live-cctv' && p.camera_id) ? String(p.camera_id) : '';
  const cctvFrameUrl = camId ? `/api/cctv/frame/${encodeURIComponent(camId)}` : '';
  const cctvHtml = camId
    ? `<div class="fp-cctv-box" style="margin:6px 0 8px;padding:6px;border-radius:8px;background:rgba(15,23,42,.88);border:1px solid rgba(56,189,248,.4)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;font-size:10.5px;color:#bae6fd">
          <b>📷 Live Street Camera Feed</b>
          <span class="fp-cctv-st" style="color:#4ade80;font-weight:700">● LIVE (4s)</span>
        </div>
        <img class="fp-cctv-img" src="${fpE(cctvFrameUrl)}?t=${Date.now()}" alt="${fpE(title)}" style="width:100%;max-height:210px;object-fit:cover;border-radius:6px;background:#020617;display:block" />
        <div class="fp-btns" style="margin-top:5px">
          <button type="button" class="fp-cctv-prev" style="border-color:#38bdf8;background:rgba(56,189,248,.14)">◀ Prev</button>
          <button type="button" class="fp-cctv-next" style="border-color:#38bdf8;background:rgba(56,189,248,.14)">Next ▶</button>
          <button type="button" class="fp-cctv-ref" style="border-color:#38bdf8;background:rgba(56,189,248,.16)">🔄 Refresh now</button>
          <button type="button" class="fp-cctv-pause" style="border-color:#94a3b8;background:rgba(148,163,184,.14)">⏸ Pause</button>
          ${fpLink(cctvFrameUrl, 'Open full feed ↗', '#38bdf8')}
        </div>
      </div>`
    : '';
  fpBody.innerHTML = `<h3>${fpE(title)}</h3>${fpLayerTipHtml(layerId, layerSubtitle, def?.name ? `${def.name} — map layer feature.` : '')}
    <div class="fp-hero"><div class="fp-hero-top"><span class="fp-badge ${fBadge[0]}">${fpE(fBadge[1])}</span><span style="color:#9fb8c6;font-size:10.5px">${fpE(fpKind(p) || def?.kind || 'Feature')}</span></div>
      <div class="fp-reason">${fpE(fReason)}</div></div>
    ${cctvHtml}
    <ul>${fpLast.lines.map((t) => `<li${/^(Source|Record source|Dataset)/.test(t) ? ' class="src"' : ''}>${fpE(t)}</li>`).join('')}</ul>
    <div class="fp-btns">${fpLink(fpGDir(null, null, lat, lon), 'Drive here - Google Maps')}
    ${fpLink(`https://www.openstreetmap.org/directions?to=${fpLL(lat, lon)}`, 'OSM directions', '#38bdf8')}
    ${extraBtns.join('')}
    <button type="button" class="fp-sitrep" style="border-color:#2dd4bf;background:rgba(20,184,166,.16)">Copy SitRep</button></div>`;
  if (camId) {
    const imgEl = fpBody.querySelector('.fp-cctv-img');
    const stEl = fpBody.querySelector('.fp-cctv-st');
    const refBtn = fpBody.querySelector('.fp-cctv-ref');
    const pauseBtn = fpBody.querySelector('.fp-cctv-pause');
    const prevBtn = fpBody.querySelector('.fp-cctv-prev');
    const nextBtn = fpBody.querySelector('.fp-cctv-next');
    let paused = false;
    const reloadFrame = () => {
      if (!imgEl || !imgEl.isConnected) { if (window.__fpCctvTimer) { clearInterval(window.__fpCctvTimer); window.__fpCctvTimer = null; } return; }
      imgEl.src = `${cctvFrameUrl}?t=${Date.now()}`;
    };
    const cycleCam = (delta) => {
      const list = Array.isArray(window.__cctvList) ? window.__cctvList : [];
      if (!list.length) return;
      const idx = list.findIndex((f) => String(f?.properties?.camera_id || '') === camId);
      const nextIdx = ((idx < 0 ? 0 : idx) + delta + list.length) % list.length;
      const feat = list[nextIdx];
      const coords = feat?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const nLon = Number(coords[0]), nLat = Number(coords[1]);
      map.flyTo({ center: [nLon, nLat], zoom: Math.max(map.getZoom(), 14), duration: 700 });
      showFacilityPanel(feat.properties || {}, 'live-cctv', nLat, nLon);
    };
    prevBtn?.addEventListener('click', () => cycleCam(-1));
    nextBtn?.addEventListener('click', () => cycleCam(1));
    imgEl?.addEventListener('error', () => { if (stEl) { stEl.textContent = '⚠ Feed offline / unavailable'; stEl.style.color = '#fbbf24'; } });
    imgEl?.addEventListener('load', () => { if (stEl && !paused) { stEl.textContent = '● LIVE (4s)'; stEl.style.color = '#4ade80'; } });
    refBtn?.addEventListener('click', reloadFrame);
    pauseBtn?.addEventListener('click', () => {
      paused = !paused;
      pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause';
      if (stEl) { stEl.textContent = paused ? '⏸ Paused' : '● LIVE (4s)'; stEl.style.color = paused ? '#94a3b8' : '#4ade80'; }
    });
    window.__fpCctvTimer = setInterval(() => { if (!paused && !document.hidden) reloadFrame(); }, 4000);
  }
  fpBody.append(fpLiveContextBlock(lat, lon));
  fpBody.append(fpHospitalBlock(lat, lon, { skipSelf: isHealth, fromLabel: isHealth ? 'this facility' : 'this location' }));
  fpWireSitrep();
  fpWireTips();
  el.style.display = 'block';
  document.body.classList.add('fp-open');
  el.scrollTop = 0;
}
function fpWireTips() {
  const wrap = fpBody.querySelector('.fp-lyr-wrap');
  const btn = wrap?.querySelector('.fp-tip-btn');
  if (!wrap || !btn) return;
  btn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const open = wrap.classList.toggle('tip-open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}
function fpWireSitrep() {
  const b = fpBody.querySelector('.fp-sitrep');
  if (!b || !fpLast) return;
  b.addEventListener('click', async () => {
    const near = fpNearest(fpLast.lat, fpLast.lon, { skipSelf: fpLast.kind === 'facility', limit: 1 })[0];
    const text = [
      `=== SITREP - Sarbat Da Bhalla (Guru's Grace) ===`,
      `${fpLast.title}`,
      `Time of report (UTC): ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
      `Coordinates: ${fpLL(fpLast.lat, fpLast.lon)}`,
      ...fpLast.lines.map((l) => ` - ${l}`),
      near ? `Nearest facility in map data: ${near.name} (${near.d.toFixed(1)} km straight line)` : 'Nearest facility in map data: none within 250 km',
      near ? `Google Maps route: ${fpGDir(fpLast.lat, fpLast.lon, near.lat, near.lon)}` : `Google Maps: https://www.google.com/maps/search/hospital/@${fpLL(fpLast.lat, fpLast.lon)},12z`,
      'Facility operation, capacity and safe access are not verified by this map.',
    ].join('\n');
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Clipboard blocked'; }
    setTimeout(() => { b.textContent = 'Copy SitRep'; }, 2000);
  });
}
function installFirePanel(isRouteMode, getProfile) {
  if (typeof getProfile === 'function') fpGetProfile = getProfile;
  map.on('click', (e) => {
    if (isRouteMode() || clusterClickConsumed) return;
    if (gpuIconsActive) {
      const gpuHit = gpuIconEngine.pickAt(map, e.point, 18);
      if (gpuHit) {
        try {
          if (gpuHit.layerId === 'live-fires') showFirePanel(gpuHit.props || {}, gpuHit.lat, gpuHit.lon);
          else showFacilityPanel(gpuHit.props || {}, gpuHit.layerId, gpuHit.lat, gpuHit.lon);
          window.__firePanelLast = fpLast;
        } catch (err) { console.error('[fire panel]', err); }
        return;
      }
    }
    const visible = (map.getStyle()?.layers || [])
      .filter((l) => (l.layout?.visibility ?? 'visible') !== 'none'
        && !/^live-(?:cctv|alpr)-cones-/.test(l.id)
        && (/-(icons|singles|band|dots|ring|dot|fill|line|lines|gold|glow)$/.test(l.id) || pickLayers.has(l.id)))
      .map((l) => l.id);
    if (!visible.length) return;
    const pad = 8;
    let hits = [];
    try { hits = map.queryRenderedFeatures([[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]], { layers: visible }); } catch { return; }
    let hit = hits.find((h) => h.layer.id.startsWith('live-fires') && h.properties?.point_count == null)
      || hits.find((h) => h.layer.id === 'live-cctv-icons' && h.properties?.point_count == null)
      || hits.find((h) => h.properties?.point_count == null);
    if (!hit && map.getLayer('live-cctv-cones-fill') && map.getLayoutProperty('live-cctv-cones-fill', 'visibility') !== 'none') {
      try {
        const coneHits = map.queryRenderedFeatures(e.point, { layers: ['live-cctv-cones-fill'] });
        const cid = coneHits?.[0]?.properties?.camera_id;
        const cam = cid && Array.isArray(window.__cctvList)
          ? window.__cctvList.find((f) => String(f?.properties?.camera_id || '') === String(cid))
          : null;
        if (cam) hit = { layer: { id: 'live-cctv-icons' }, geometry: cam.geometry, properties: cam.properties };
      } catch { /* ignore */ }
    }
    if (!hit) return;
    const c = hit.geometry?.type === 'Point' ? hit.geometry.coordinates : [e.lngLat.lng, e.lngLat.lat];
    const lid = pickLayers.get(hit.layer.id)
      || hit.layer.id.replace(/-(icons|singles|band|dots|ring|dot|fill|outline|line|lines|gold|glow|mil|heat|cone|track|fc|pts)$/, '');
    try {
      if (lid === 'live-fires') showFirePanel(hit.properties || {}, Number(c[1]), Number(c[0]));
      else showFacilityPanel(hit.properties || {}, lid, Number(c[1]), Number(c[0]));
      window.__firePanelLast = fpLast;
    } catch (err) { console.error('[fire panel]', err); }
  });
}