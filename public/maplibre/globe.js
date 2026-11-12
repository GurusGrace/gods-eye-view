import * as maplibregl from './maplibre-gl.mjs';
import { initPhotoreal } from './photoreal.bundle.js';
import * as feeds from './feeds.bundle.js';
import { createDawnLayer as createDawn } from './dawn.bundle.js';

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
const say = (msg, bad) => { hud.textContent = msg; hud.classList.toggle('bad', !!bad); };
const fatal = (msg) => { say(msg, true); window.__fatal = msg; console.error('[globe]', msg); };

const probe = document.createElement('canvas');
if (!probe.getContext('webgl2')) {
  fatal('WebGL2 is not available in this browser, so the globe cannot render.\nTurn on hardware acceleration: chrome://settings/system or edge://settings/system');
}

const PHOTO_KEY = 'AIzaSyBMcau8Z4U50eULAjWSmPUyz6P2_mDgGKQ'; // the app's own client key
const AMRITSAR = { lon: 74.8765, lat: 31.6200 }; // Harmandir Sahib

/* Bundled layers — ids, names, colours and icon kinds mirror
 * src/data/infrastructure.js + src/caregap/markerRasterAssets.js exactly. */
const LAYERS = [
  { id: 'local-hospitals', name: 'Health facilities (Nepal, HDX/OSM)', color: '#ff3b6b', kind: 'facility', on: true },
  { id: 'local-caregap-hazard', name: 'Facility hazard exposure (FIRMS+storms)', color: '#dc2626', kind: 'hazard', on: true },
  { id: 'local-caregap', name: 'Access-gap cells (Nepal + SSA)', color: '#ffb000', kind: 'gap', on: true },
  { id: 'local-dams', name: 'Dams (USACE)', color: '#0088ff', kind: 'water', on: true },
  { id: 'local-datacenters', name: 'Datacenters (OSM)', color: '#00ffff', kind: 'network', on: true },
  { id: 'local-overture-healthcare', name: 'Global health POIs (Overture, 230 countries)', color: '#22c55e', kind: 'facility', on: false },
  { id: 'local-caregap-pop', name: 'Population-weighted gaps (global)', color: '#ff6a00', kind: 'population', on: false },
  { id: 'local-caregap-traveltime', name: 'Travel-time gaps (global)', color: '#9b59ff', kind: 'travel', on: false },
  { id: 'local-caregap-dam-downstream', name: 'Dam-downstream exposure (global)', color: '#0d9488', kind: 'water', on: false },
  { id: 'local-caregap-netctx', name: 'Network context — cities (147 countries)', color: '#2563eb', kind: 'network', on: false },
  { id: 'local-caregap-fac-netctx', name: 'Facility network context (global)', color: '#7c3aed', kind: 'network', on: false },
  { id: 'local-caregap-ind-overture', name: 'Care gap — India (Overture)', color: '#a855f7', kind: 'gap', on: false },
  { id: 'local-antarctic-censored', name: 'Antarctic imagery-gap dossier', color: '#38bdf8', kind: 'censor', on: false },
];

/* Live feeds — every dynamic layer of the Cesium catalog, same endpoints the
 * old app reads (the /api proxy of this very server, or the same public
 * feeds). refreshSec re-polls while the layer is on. */
const LIVE = [
  { id: 'live-earthquakes', name: 'Earthquakes — USGS, live', color: '#f472b6', kind: 'hazard-quake', live: true, feed: 'earthquakes', refreshSec: 600, on: false },
  { id: 'live-flights', name: 'Aircraft — OpenSky, live', color: '#7dd3fc', kind: 'aircraft', live: true, feed: 'flights', refreshSec: 45, on: false },
  { id: 'live-fires', name: 'Active fires — NASA FIRMS', color: '#f97316', kind: 'flame', live: true, feed: 'fires', refreshSec: 1800, on: false },
  { id: 'live-perimeters', name: 'Fire perimeters — WFIGS', color: '#ef4444', kind: 'hazard-fire', live: true, feed: 'perimeters', refreshSec: 1800, on: false },
  { id: 'live-cyclones', name: 'Cyclones — NOAA NHC', color: '#fbbf24', kind: 'hazard-cyclone', live: true, feed: 'cyclones', refreshSec: 900, on: false },
  { id: 'live-satellites', name: 'Satellites & GPS — CelesTrak', color: '#e2e8f0', kind: 'satellite', live: true, feed: 'satellites', refreshSec: 300, on: false },
  { id: 'live-launches', name: 'Rocket launches — Space Devs', color: '#c084fc', kind: 'launch', live: true, feed: 'launches', refreshSec: 21600, on: false },
  { id: 'live-vessels', name: 'Ships — AIS live', color: '#22d3ee', kind: 'vessel', live: true, feed: 'vessels', refreshSec: 120, on: false },
  { id: 'live-transit', name: 'Transit vehicles — 10 agencies', color: '#34d399', kind: 'transit', live: true, feed: 'transit', refreshSec: 60, on: false },
  { id: 'live-bikeshare', name: 'Bikeshare stations — GBFS', color: '#a3e635', kind: 'bike', live: true, feed: 'bikeshare', refreshSec: 300, on: false },
  { id: 'live-cctv', name: 'Street cameras — public CCTV', color: '#94a3b8', kind: 'cctv', live: true, feed: 'cctv', refreshSec: 600, on: false },
  { id: 'live-radio', name: 'Radio stations — live directory', color: '#fda4af', kind: 'radio', live: true, feed: 'radio', refreshSec: 86400, on: false },
  { id: 'live-alpr', name: 'ALPR cameras — US & CA', color: '#facc15', kind: 'cctv', live: true, feed: 'alpr', on: false },
  { id: 'live-installations', name: 'Military installations — Overpass', color: '#67e8f9', kind: 'install', live: true, feed: 'installations', refreshSec: 3600, on: false },
  { id: 'live-wind', name: 'Wind — GFS arrows', color: '#7dd3fc', kind: 'wind', live: true, feed: 'wind', refreshSec: 10800, on: false },
  { id: 'live-bhote', name: 'Bhote Koshi — event places', color: '#ffd166', kind: 'launch', live: true, feed: 'bhote', on: false },
  { id: 'weather-radar', name: 'Weather radar — live tiles', color: '#60a5fa', kind: 'raster', live: true, feed: 'radar', refreshSec: 300, on: false },
  { id: 'weather-satellite', name: 'Weather satellite — live tiles', color: '#818cf8', kind: 'raster', live: true, feed: 'satellite-imagery', refreshSec: 600, on: false },
  { id: 'weather-lightning', name: 'Lightning — live tiles', color: '#fde047', kind: 'raster', live: true, feed: 'lightning', refreshSec: 300, on: false },
  { id: 'recent-imagery', name: 'Recent satellite imagery — NASA GIBS', color: '#a5b4fc', kind: 'raster', live: true, feed: 'gibs', on: false },
  { id: 'submarine-cables', name: 'Submarine cables — TeleGeography', color: '#2dd4bf', kind: 'cables', live: true, on: false },
  { id: 'cable-landings', name: 'Cable landing points', color: '#5eead4', kind: 'cables-points', live: true, on: false },
  { id: 'needs-mapillary', name: 'Street-level photos — Mapillary', color: '#64748b', kind: 'keyed', live: true, on: false },
  { id: 'needs-traffic-flow', name: 'Traffic flow — TomTom', color: '#64748b', kind: 'keyed', live: true, on: false },
];

/* Chip colours from src/data/markerClusters.js chipHeat(). */
const CHIP_STEPS = [[0, '#689660'], [8, '#5c9450'], [18, '#b09232'], [40, '#ba642c'], [110, '#aa3e2c']];
const chipColor = ['step', ['get', 'point_count'], CHIP_STEPS[0][1]];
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

function parseGeojsonLines(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip malformed line */ }
  }
  return out;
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
        tileSize: 256, maxzoom: 16, attribution: 'Esri World Imagery',
      },
      roads: { type: 'vector', url: manifest.roads, attribution: '© OpenStreetMap contributors' },
    },
    layers: [
      { id: 'transparent-base', type: 'background', paint: { 'background-color': 'rgba(0,0,0,0)' } },
      { id: 'imagery', type: 'raster', source: 'imagery' },
      { id: 'road-minor', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'minor', 'residential', 'service']]],
        paint: { 'line-color': '#c9d4dd', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.4, 12, 1.1, 15, 2.2] } },
      { id: 'road-primary', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]],
        paint: { 'line-color': '#f0ead6', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 12, 2, 15, 3.4] } },
      { id: 'road-trunk', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['trunk', 'trunk_link']]],
        paint: { 'line-color': '#ffe08a', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.1, 12, 2.6, 15, 4.4] } },
      { id: 'road-motorway', type: 'line', source: 'roads', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'motorway_link']]],
        paint: { 'line-color': '#ffb84d', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.4, 12, 3.2, 15, 5.4] } },
      { id: 'road-labels', type: 'symbol', source: 'roads', 'source-layer': 'transportation_name', minzoom: 11,
        layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-padding': 4 },
        paint: { 'text-color': '#eef4fa', 'text-halo-color': '#0b1420', 'text-halo-width': 1.4 } },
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
  antialias: true,
});
window.__map = map;

/* The layers panel covers the right edge. Pad the map by its width so the
 * globe sits in the middle of what the visitor can actually see rather than
 * half-hidden behind the panel. */
const centreForPanel = () => {
  const panel = document.getElementById('panel');
  const width = panel ? Math.round(panel.getBoundingClientRect().width) : 0;
  try { map.setPadding({ top: 0, bottom: 0, left: 0, right: width > 200 ? width : 0 }); } catch { /* not ready */ }
};
centreForPanel();
window.addEventListener('resize', centreForPanel);
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.on('error', (e) => console.error('[maplibre]', (e && e.error && e.error.message) || e));

/* ------------------------------------------------------------------ */
/* Hybrid 3D: photoreal tiles under the map's symbols.                  */
/* ------------------------------------------------------------------ */
let photoreal = null;
let mode = 'auto'; // auto | 3d | 2d
let photorealOn = false;

/* The 3D tiles renderer is created on first use, not at map load, and never
 * while the map is hidden (the dawn owns the screen then). */
function ensurePhotoreal() {
  if (photoreal) return photoreal;
  const el = document.getElementById('photoreal');
  if (!el || map.getContainer().style.visibility === 'hidden') return null;
  try {
    photoreal = initPhotoreal(el, PHOTO_KEY, { fov: 36.87 });
    photoreal.setEnabled(false);
    syncPhotorealCamera();
  } catch (e) {
    console.error('[photoreal]', e);
    photoreal = null;
  }
  return photoreal;
}

function syncPhotorealCamera() {
  if (!photoreal) return;
  /* Below this altitude the 3D tiles have nothing to show and the camera
   * distance becomes so large that the tiles loader chases the planet. */
  if (map.getZoom() < 9.5) return;
  const t = map._camera?.transform;
  if (!t) return;
  const center = map.getCenter();
  const distance = (t.cameraToCenterDistance / t.worldSize) * 40075017;
  if (!Number.isFinite(distance)) return;
  photoreal.setView(center.lat, center.lng, distance, map.getBearing(), map.getPitch());
}

function applyPhotorealVisibility() {
  const zoom = map.getZoom();
  /* Even in forced-3D mode the tiles renderer only starts once the camera is
   * near the ground. At globe scale it would pull the whole planet's 3D tiles
   * into a shared-memory GPU and take the renderer down with it. */
  const want = mode === '2d' ? false : (mode === '3d' ? zoom >= 10 : zoom >= 13.2);
  if (want && !photoreal) ensurePhotoreal();
  if (!photoreal) return;
  if (want === photorealOn) return;
  photorealOn = want;
  const el = document.getElementById('photoreal');
  el.style.transition = 'opacity .6s ease';
  el.style.opacity = want ? '1' : '0';
  // The raster imagery must step aside exactly when photoreal takes over;
  // roads, labels and the approved icons keep drawing on top of it.
  try {
    /* The raster imagery stays on until the photoreal has actually painted
     * tiles. Hiding it up front is what opened the 3D view on a black screen
     * when the tiles were cold; leaving it forever shows a seam where the
     * tile set ends. So: wait for paint, then step aside. */
    if (!want) {
      imageryHidden = false;
      map.setLayoutProperty('imagery', 'visibility', 'visible');
    } else {
      waitForPhotorealPaint();
    }
    map.setLayoutProperty('road-labels', 'visibility', want && zoom > 15 ? 'visible' : 'visible');
  } catch { /* layers not ready */ }
  if (want) syncPhotorealCamera();
  photoreal.setEnabled(want);
  for (const b of document.querySelectorAll('.modeBtn')) b.classList.toggle('active', b.dataset.mode === (want ? '3d' : zoom < 13.2 ? '2d' : mode));
}

map.on('move', syncPhotorealCamera);
map.on('zoom', applyPhotorealVisibility);
/* MapLibre's globe can still report a zoom below the floor while a drag is
 * tilting the camera, and at that point point geometry projects into the sea.
 * Settle the camera back onto the floor once the gesture ends - doing it
 * inside the 'zoom' handler only fights the gesture. */
let imageryHidden = false;
let paintWatcher = 0;
function waitForPhotorealPaint() {
  if (imageryHidden || !photoreal) return;
  clearTimeout(paintWatcher);
  const startedAt = Date.now();
  const check = () => {
    if (!photoreal || !photorealOn) return;
    if (photoreal.isReady()) {
      imageryHidden = true;
      try { map.setLayoutProperty('imagery', 'visibility', 'none'); } catch { /* not ready */ }
      return;
    }
    if (Date.now() - startedAt < 20000) paintWatcher = setTimeout(check, 350);
  };
  paintWatcher = setTimeout(check, 350);
}

let clampingFloor = false;
const clampZoomFloor = () => {
  if (clampingFloor || map.getZoom() >= 0.9) return;
  /* Instant and guarded: an animated ease here re-enters on its own moveend
   * and fights the next wheel step, which froze zoom at the floor. */
  clampingFloor = true;
  try { map.setZoom(0.9); } finally { clampingFloor = false; }
};

/* The 3D tiles and the map cannot both render at full tilt on a small GPU:
 * while the camera is moving the tiles renderer starves the map and the
 * frame stalls. Yield the screen to the map for the flight, then bring the
 * photoreal back the moment the camera settles. */
map.on('movestart', () => {
  if (!photoreal) return;
  /* Stop the tiles renderer outright, not just the overlay: while it keeps
   * calling tiles.update() during a long flight it queues the whole planet
   * and takes the browser down. */
  photoreal.setEnabled(false);
  if (!photorealOn) return;
  photorealOn = false;
  const el = document.getElementById('photoreal');
  el.style.transition = 'opacity .25s ease';
  el.style.opacity = '0';
  try { map.setLayoutProperty('imagery', 'visibility', 'visible'); } catch { /* not ready */ }
});
map.on('moveend', () => { clampZoomFloor(); applyPhotorealVisibility(); });
map.on('render', syncPhotorealCamera);
map.on('zoomend', applyPhotorealVisibility);

/* ------------------------------------------------------------------ */
/* Layers                                                              */
/* ------------------------------------------------------------------ */
function addPointLayers(def, sourceId, { iconLayer = true, labelField = true } = {}) {
  map.addLayer({
    id: `${def.id}-clusters`, type: 'circle', source: sourceId, filter: ['has', 'point_count'],
    paint: { 'circle-color': chipColor, 'circle-radius': chipRadius, 'circle-stroke-width': 1.6, 'circle-stroke-color': '#fff3d0' },
  });
  map.addLayer({
    id: `${def.id}-counts`, type: 'symbol', source: sourceId, filter: ['has', 'point_count'],
    layout: { 'text-field': '{point_count_abbreviated}',
      'text-size': ['interpolate', ['linear'], ['zoom'], 0.8, 7, 3, 9, 6, 11, 9, 12],
      'text-font': ['Noto Sans Regular'], 'text-allow-overlap': true },
    paint: { 'text-color': '#fffdf5', 'text-halo-color': '#3a2600', 'text-halo-width': 0.8 },
  });
  if (iconLayer) {
    map.addLayer({
      id: `${def.id}-icons`, type: 'symbol', source: sourceId, filter: ['!', ['has', 'point_count']],
      layout: { 'icon-image': ['get', '_icon'], 'icon-allow-overlap': true,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 0.8, 0.10, 3, 0.18, 6, 0.32, 9, 0.45, 12, 0.55] },
    });
    map.addLayer({
      id: `${def.id}-labels`, type: 'symbol', source: sourceId, filter: ['!', ['has', 'point_count']],
      minzoom: 8,
      layout: { 'text-field': labelField ? ['coalesce', ['get', 'name:en'], ['get', 'name'], ''] : '', 'text-size': 10.5,
        'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1.05], 'text-anchor': 'top', 'text-padding': 3, 'text-optional': true },
      paint: { 'text-color': '#f4f8fb', 'text-halo-color': '#0b1420', 'text-halo-width': 1.3 },
    });
  }
}

async function loadLayer(def) {
  if (loaded.has(def.id)) return;
  if (def.live) return loadLiveLayer(def);
  const entry = manifest.data[def.id];
  if (!entry) { stats[def.id] = { error: 'not in manifest' }; return; }
  say(`loading ${def.name}…`);
  const text = await (await fetch(assetUrl(entry.file))).text();
  const features = [];
  for (const f of parseGeojsonLines(text)) {
    const pt = featurePoint(f);
    if (!pt) continue;
    f.geometry = { type: 'Point', coordinates: pt };
    f.properties = f.properties || {};
    f.properties._icon = def.kind === 'hazard' ? hazardKind(f.properties) : def.kind;
    features.push(f);
  }
  const fc = { type: 'FeatureCollection', features };
  loaded.set(def.id, fc);
  stats[def.id] = { features: features.length, enabled: true };
  map.addSource(def.id, { type: 'geojson', data: fc, cluster: true, clusterRadius: 42, clusterMaxZoom: 9 });
  addPointLayers(def, def.id);
  say(`${def.name}: ${features.length.toLocaleString()} features`);
}

/* ---------------- custom glyphs (no approved art covers these) ---------- */
function glyphImage(draw) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  draw(g, S);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = c.toDataURL('image/png');
  });
}
const GOLD = '#ffd166', GOLD_D = '#b98a2f', INK = '#241706';
async function registerGlyphs() {
  const defs = {
    satellite: (g) => {
      g.fillStyle = GOLD; g.fillRect(-9, -7, 18, 14);
      g.fillStyle = '#3b6ea5'; g.fillRect(-22, -5, 11, 10); g.fillRect(11, -5, 11, 10);
      g.strokeStyle = GOLD_D; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -7); g.lineTo(0, -16); g.lineTo(8, -20); g.stroke();
      g.beginPath(); g.arc(8, -20, 2.4, 0, Math.PI * 2); g.fill();
    },
    launch: (g) => {
      g.fillStyle = GOLD; g.beginPath();
      g.moveTo(0, -22); g.quadraticCurveTo(11, -4, 8, 12); g.lineTo(-8, 12); g.quadraticCurveTo(-11, -4, 0, -22); g.fill();
      g.fillStyle = GOLD_D; g.beginPath(); g.moveTo(-8, 4); g.lineTo(-16, 16); g.lineTo(-8, 12); g.fill();
      g.beginPath(); g.moveTo(8, 4); g.lineTo(16, 16); g.lineTo(8, 12); g.fill();
      g.fillStyle = '#ff8c42'; g.beginPath(); g.moveTo(-5, 13); g.lineTo(0, 24); g.lineTo(5, 13); g.fill();
    },
    cctv: (g) => {
      g.fillStyle = '#aab7c4'; g.fillRect(-16, -12, 24, 14);
      g.fillStyle = INK; g.beginPath(); g.arc(2, -5, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = GOLD; g.beginPath(); g.arc(2, -5, 2.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#8fa3b2'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(8, 2); g.lineTo(16, 10); g.lineTo(16, 20); g.stroke();
    },
    radio: (g) => {
      g.strokeStyle = GOLD; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, 20); g.lineTo(0, -14); g.moveTo(-10, 20); g.lineTo(0, -2); g.lineTo(10, 20); g.stroke();
      g.fillStyle = '#ff6b6b'; g.beginPath(); g.arc(0, -18, 3.4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = GOLD_D; g.lineWidth = 2.2;
      for (const r of [7, 12, 17]) { g.beginPath(); g.arc(0, -18, r, -Math.PI * 0.82, -Math.PI * 0.18); g.stroke(); }
    },
    transit: (g) => {
      g.fillStyle = '#8fd3a7'; g.fillRect(-14, -16, 28, 30);
      g.fillStyle = '#dff5e7'; g.fillRect(-10, -11, 20, 10);
      g.fillStyle = INK; g.fillRect(-10, 2, 6, 7); g.fillRect(4, 2, 6, 7);
      g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(-7, 16, 3.2, 0, Math.PI * 2); g.arc(7, 16, 3.2, 0, Math.PI * 2); g.fill();
    },
    bike: (g) => {
      g.strokeStyle = GOLD; g.lineWidth = 3.4;
      g.beginPath(); g.arc(-11, 8, 8, 0, Math.PI * 2); g.moveTo(19, 8); g.arc(11, 8, 8, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-11, 8); g.lineTo(-2, -8); g.lineTo(8, -8); g.lineTo(11, 8); g.moveTo(-2, -8); g.lineTo(2, 8); g.stroke();
    },
    install: (g) => {
      g.fillStyle = '#7fd4e8'; g.beginPath();
      g.moveTo(0, -20); g.lineTo(17, -12); g.lineTo(17, 6); g.lineTo(0, 20); g.lineTo(-17, 6); g.lineTo(-17, -12); g.closePath(); g.fill();
      g.fillStyle = INK; g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
        g.lineTo(Math.cos(a + Math.PI / 5) * 3.4, Math.sin(a + Math.PI / 5) * 3.4);
      }
      g.closePath(); g.fill();
    },
    wind: (g) => {
      g.fillStyle = GOLD;
      g.beginPath(); g.moveTo(0, -22); g.lineTo(9, -6); g.lineTo(3.6, -6); g.lineTo(3.6, 20); g.lineTo(-3.6, 20); g.lineTo(-3.6, -6); g.lineTo(-9, -6); g.closePath(); g.fill();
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

async function addFeedPoints(def) {
  const loader = def.feed === 'bhote' ? feeds.bhotePlaces
    : def.feed === 'wind' ? feeds.windArrows
    : feeds[def.feed];
  const result = def.feed === 'installations'
    ? await feeds.installations(map.getBounds().toArray().flat().reduce((b, xy) => ({
        west: Math.min(b.west, xy[0]), east: Math.max(b.east, xy[0]),
        south: Math.min(b.south, xy[1]), north: Math.max(b.north, xy[1]),
      }), { west: 180, east: -180, south: 90, north: -90 }))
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
    stats[def.id] = { features: 'military landuse tiles', enabled: true, note: result.note || 'tile fallback' };
    say(def.name + ': mapped military landuse (Overpass unavailable)');
    return;
  }
  stats[def.id] = { features: result.raw ?? n, enabled: true };
  if (!n) { stats[def.id].note = result.note || 'no rows'; return; }
  const srcId = def.id;
  map.addSource(srcId, { type: 'geojson', data: fcObj, cluster: def.feed !== 'wind', clusterRadius: (def.feed === 'cctv' || def.feed === 'radio') ? 30 : 42, clusterMaxZoom: 8 });
  const ids = [];
  if (def.feed === 'wind') {
    map.addLayer({ id: def.id + '-icons', type: 'symbol', source: srcId, minzoom: 2, maxzoom: 11,
      layout: { 'icon-image': 'wind', 'icon-size': 0.3, 'icon-rotate': ['get', 'rotate'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true } });
    ids.push(def.id + '-icons');
  } else {
    map.addLayer({ id: def.id + '-clusters', type: 'circle', source: srcId, filter: ['has', 'point_count'],
      paint: { 'circle-color': chipColor, 'circle-radius': chipRadius, 'circle-stroke-width': 1.6, 'circle-stroke-color': '#fff3d0' } });
    map.addLayer({ id: def.id + '-counts', type: 'symbol', source: srcId, filter: ['has', 'point_count'],
      layout: { 'text-field': '{point_count_abbreviated}', 'text-size': 12, 'text-font': ['Noto Sans Regular'] },
      paint: { 'text-color': '#fffdf5', 'text-halo-color': '#3a2600', 'text-halo-width': 0.8 } });
    map.addLayer({ id: def.id + '-icons', type: 'symbol', source: srcId, filter: ['!', ['has', 'point_count']],
      layout: { 'icon-image': ['get', '_icon'], 'icon-size': def.feed === 'satellites' ? 0.4 : 0.5, 'icon-allow-overlap': true } });
    map.addLayer({ id: def.id + '-labels', type: 'symbol', source: srcId, filter: ['!', ['has', 'point_count']], minzoom: 8,
      layout: { 'text-field': ['coalesce', ['get', 'name'], ''], 'text-size': 10, 'text-font': ['Noto Sans Regular'],
        'text-offset': [0, 1], 'text-anchor': 'top', 'text-padding': 3, 'text-optional': true },
      paint: { 'text-color': '#f4f8fb', 'text-halo-color': '#0b1420', 'text-halo-width': 1.3 } });
    ids.push(def.id + '-clusters', def.id + '-counts', def.id + '-icons', def.id + '-labels');
  }
  trackLayers(def, ids);
  say(def.name + ': ' + n.toLocaleString() + ' live');
}

async function addWeatherRaster(def) {
  const product = def.feed === 'satellite-imagery' ? 'clouds' : def.feed;
  const manifestJson = await (await fetch('/api/weather/manifest?product=' + product)).json();
  const time = manifestJson.latest || manifestJson.newest || manifestJson.time ||
    (Array.isArray(manifestJson.times) ? manifestJson.times[manifestJson.times.length - 1] : null) ||
    (Array.isArray(manifestJson.frames) ? manifestJson.frames[manifestJson.frames.length - 1]?.time : null);
  if (!time) throw new Error('no time in weather manifest');
  map.addSource(def.id, {
    type: 'raster',
    tiles: ['/api/weather/tile?product=' + product + '&time=' + encodeURIComponent(time) + '&z={z}&x={x}&y={y}'],
    tileSize: 256, maxzoom: 10,
  });
  map.addLayer({ id: def.id, type: 'raster', source: def.id,
    paint: { 'raster-opacity': product === 'radar' ? 0.72 : 0.58, 'raster-fade-duration': 250 } });
  trackLayers(def, [def.id]);
  stats[def.id] = { features: String(time).slice(0, 16), enabled: true };
  say(def.name + ': ' + String(time).slice(0, 16));
}

async function addGibsRaster(def) {
  const day = new Date().toISOString().slice(0, 10);
  map.addSource(def.id, {
    type: 'raster',
    tiles: ['https://gibs-a.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/' + day + '/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpeg'],
    tileSize: 256, maxzoom: 9,
  });
  map.addLayer({ id: def.id, type: 'raster', source: def.id, paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 250 } });
  trackLayers(def, [def.id]);
  stats[def.id] = { features: day, enabled: true };
}

async function addAlprVector(def) {
  const ids = [];
  for (const country of ['us', 'ca']) {
    try {
      const tj = await (await fetch('https://tiles.dontgetflocked.com/cameras-' + country + '-hourly.json')).json();
      const srcId = 'alpr-' + country;
      map.addSource(srcId, { type: 'vector', tiles: tj.tiles, minzoom: tj.minzoom || 0, maxzoom: tj.maxzoom || 14 });
      const vlayer = tj.vector_layers?.[0]?.id || 'cameras';
      map.addLayer({ id: def.id + '-' + country, type: 'symbol', source: srcId, 'source-layer': vlayer,
        layout: { 'icon-image': 'cctv', 'icon-size': 0.38, 'icon-allow-overlap': true } });
      ids.push(def.id + '-' + country);
    } catch (e) { console.error('alpr', country, e.message); }
  }
  trackLayers(def, ids);
  stats[def.id] = { features: 'vector tiles', enabled: true };
}

async function addCables(def) {
  const key = def.id === 'submarine-cables' ? 'cables' : 'cable-landings';
  const entry = manifest.data[key];
  if (!entry) { stats[def.id] = { error: 'not in manifest' }; return; }
  const data = await (await fetch(assetUrl(entry.file))).json();
  const isLines = key === 'cables';
  map.addSource(def.id, { type: 'geojson', data });
  map.addLayer(isLines ? {
    id: def.id, type: 'line', source: def.id,
    paint: { 'line-color': def.color, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 6, 1.6], 'line-opacity': 0.75 },
  } : {
    id: def.id, type: 'circle', source: def.id,
    paint: { 'circle-color': def.color, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 1.6, 6, 3.4], 'circle-stroke-width': 0.8, 'circle-stroke-color': '#0b1420' },
  });
  trackLayers(def, [def.id]);
  stats[def.id] = { features: entry.features ?? (data.features ? data.features.length : 0), enabled: true };
  say(def.name + ': ' + (entry.features ?? 0).toLocaleString());
}

async function loadLiveLayer(def) {
  if (def.kind === 'keyed') {
    const what = def.id === 'needs-mapillary' ? 'MAPILLARY_CLIENT_TOKEN' : 'TOMTOM key';
    stats[def.id] = { error: 'needs ' + what, enabled: true };
    say(def.name + ': needs ' + what + ' (set in .env)', true);
    return;
  }
  try {
    if (def.feed === 'earthquakes') {
      map.addSource('live-earthquakes', {
        type: 'geojson',
        data: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
        cluster: true, clusterRadius: 38, clusterMaxZoom: 7,
      });
      map.addLayer({ id: 'live-earthquakes-icons', type: 'symbol', source: 'live-earthquakes', filter: ['!', ['has', 'point_count']],
        layout: { 'icon-image': 'hazard-quake', 'icon-size': 0.42, 'icon-allow-overlap': true } });
      map.addLayer({ id: 'live-earthquakes-labels', type: 'symbol', source: 'live-earthquakes', filter: ['!', ['has', 'point_count']], minzoom: 5,
        layout: { 'text-field': ['coalesce', ['get', 'mag'], ''], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-offset': [0, 1], 'text-anchor': 'top' },
        paint: { 'text-color': '#ffd6e8', 'text-halo-color': '#2b0716', 'text-halo-width': 1.3 } });
      trackLayers(def, ['live-earthquakes-icons', 'live-earthquakes-labels']);
      stats[def.id] = { features: 'live', enabled: true };
      loaded.set(def.id, true);
      return;
    }
    if (def.feed === 'flights') {
      map.addSource('live-flights', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 34, clusterMaxZoom: 6 });
      map.addLayer({ id: 'live-flights-icons', type: 'symbol', source: 'live-flights', filter: ['!', ['has', 'point_count']],
        layout: { 'icon-image': 'aircraft', 'icon-size': 0.34, 'icon-allow-overlap': true } });
      trackLayers(def, ['live-flights-icons']);
      const poll = async () => {
        try {
          const r = await fetch('/api/flights');
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const payload = await r.json();
          const features = (payload.states || [])
            .filter((row) => Number.isFinite(row[5]) && Number.isFinite(row[6]))
            .map((row) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [row[5], row[6]] },
              properties: { name: String(row[1] || row[0] || '').trim(), _icon: 'aircraft' } }));
          map.getSource('live-flights')?.setData({ type: 'FeatureCollection', features });
          stats['live-flights'] = { features: features.length, enabled: true };
          const ct = document.getElementById('ct-live-flights');
          if (ct) ct.textContent = features.length.toLocaleString();
        } catch (e) {
          stats['live-flights'] = { error: String(e.message || e), enabled: true };
          const ct = document.getElementById('ct-live-flights');
          if (ct) ct.textContent = 'rate-limited';
        }
      };
      poll();
      refreshTimers.set(def.id, setInterval(poll, (def.refreshSec || 45) * 1000));
      loaded.set(def.id, true);
      return;
    }
    if (def.kind === 'raster') {
      if (def.feed === 'gibs') await addGibsRaster(def);
      else await addWeatherRaster(def);
    } else if (def.feed === 'alpr') {
      await addAlprVector(def);
    } else if (def.kind === 'cables' || def.kind === 'cables-points') {
      await addCables(def);
    } else {
      await addFeedPoints(def);
    }
    if (def.refreshSec && !refreshTimers.has(def.id)) {
      const reload = async () => {
        try {
          if (stats[def.id]?.enabled === false) return;
          if (def.kind === 'raster' && def.feed !== 'gibs') {
            // swap tiles to the newest frame
            const product = def.feed === 'satellite-imagery' ? 'clouds' : def.feed;
            const mj = await (await fetch('/api/weather/manifest?product=' + product)).json();
            const time = mj.latest || mj.newest || mj.time ||
              (Array.isArray(mj.times) ? mj.times[mj.times.length - 1] : null);
            if (time) map.getSource(def.id)?.setTiles(['/api/weather/tile?product=' + product + '&time=' + encodeURIComponent(time) + '&z={z}&x={x}&y={y}']);
          } else {
            const src = map.getSource(def.id);
            if (src?.setData) {
              const fn = feeds[def.feed === 'bhote' ? 'bhotePlaces' : def.feed === 'wind' ? 'windArrows' : def.feed];
              if (fn) {
                const r = await fn();
                src.setData(r.features || r);
                stats[def.id] = { features: r.raw ?? (r.features?.features?.length ?? 0), enabled: true };
                const ct = document.getElementById('ct-' + def.id);
                if (ct && typeof stats[def.id].features === 'number') ct.textContent = stats[def.id].features.toLocaleString();
              }
            }
          }
        } catch { /* transient upstream */ }
      };
      refreshTimers.set(def.id, setInterval(reload, def.refreshSec * 1000));
    }
    loaded.set(def.id, true);
  } catch (e) {
    stats[def.id] = { error: String(e.message || e), enabled: true };
    say(def.name + ': ' + String(e.message || e).slice(0, 60), true);
  }
}

function setLayer(def, on) {
  const base = def.id;
  const ids = defLayers.get(base) || ['-clusters', '-counts', '-icons', '-labels'].map((x) => base + x);
  for (const id of ids) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }
  if (stats[base]) stats[base].enabled = on;
  if (on && !loaded.has(base)) loadLayer(def);
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */
const rows = document.getElementById('rows');
const sub = document.getElementById('panel-sub');

function panelRow(def) {
  const row = document.createElement('label');
  row.className = 'row';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = !!def.on;
  const sw = document.createElement('span');
  sw.className = def.live ? 'liveDot' : 'sw';
  sw.style.background = def.live ? '' : def.color;
  const nm = document.createElement('span');
  nm.className = 'nm';
  nm.textContent = def.name;
  const ct = document.createElement('span');
  ct.className = 'ct';
  ct.id = `ct-${def.id}`;
  ct.textContent = def.on ? '…' : '—';
  row.append(cb, sw, nm, ct);
  rows.append(row);
  cb.addEventListener('change', () => setLayer(def, cb.checked));
  if (def.on) loadLayer(def).then(() => { ct.textContent = (stats[def.id]?.features ?? 0).toLocaleString(); });
  return row;
}

map.on('load', async () => {
  say('loading approved icons…');
  for (const [kind, file] of Object.entries(manifest.art)) {
    try { const img = await sprite(assetUrl(file)); map.addImage(kind, img, { pixelRatio: iconPixelRatio(img) }); }
    catch (e) { console.error('icon', kind, e.message); }
  }
  await registerGlyphs();

  sub.textContent = `${Object.keys(manifest.data).length} bundled datasets · live layers · roads from OpenStreetMap · approved 3D icons`;

  // 3D mode switch
  const modeWrap = document.createElement('div');
  modeWrap.className = 'modeRow';
  for (const [m, label] of [['auto', 'Auto 3D'], ['3d', '3D always'], ['2d', 'Flat 2D']]) {
    const b = document.createElement('button');
    b.className = 'modeBtn' + (m === 'auto' ? ' active' : '');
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

  // Directions: click the map for A then B and the same /api/route engine draws it.
  let routeMode = false;
  const routePts = [];
  const routeWrap = document.createElement('div');
  routeWrap.className = 'modeRow';
  const routeBtn = document.createElement('button');
  routeBtn.className = 'modeBtn';
  routeBtn.textContent = 'Route: off';
  routeBtn.addEventListener('click', () => {
    routeMode = !routeMode;
    routeBtn.classList.toggle('active', routeMode);
    routeBtn.textContent = routeMode ? 'Route: click A then B' : 'Route: off';
    if (!routeMode) { routePts.length = 0; }
  });
  routeWrap.append(routeBtn);
  rows.append(routeWrap);
  map.on('click', async (e) => {
    if (!routeMode) return;
    routePts.push([e.lngLat.lng, e.lngLat.lat]);
    if (routePts.length < 2) { say('route: first point set'); return; }
    const [a, b] = routePts.splice(0, 2);
    try {
      const r = await feeds.route(a, b, 'driving');
      const coords = r.geometry?.coordinates || r.routes?.[0]?.geometry?.coordinates || [];
      const src = map.getSource('route-line');
      const line = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} }] };
      if (src) src.setData(line);
      else {
        map.addSource('route-line', { type: 'geojson', data: line });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route-line',
          paint: { 'line-color': '#ffd166', 'line-width': 3.6, 'line-opacity': 0.9 } });
      }
      say('route drawn: ' + coords.length + ' points');
    } catch (err) { say('route failed: ' + err.message, true); }
  });

  for (const def of LAYERS) panelRow(def);
  const sep = document.createElement('div');
  sep.className = 'sep';
  rows.append(sep);
  for (const def of LIVE) panelRow(def);

  const allBtn = document.createElement('button');
  allBtn.id = 'allbtn';
  allBtn.textContent = 'Enable every layer';
  allBtn.addEventListener('click', async () => {
    allBtn.disabled = true;
    allBtn.textContent = 'Loading all layers…';
    for (const def of [...LAYERS, ...LIVE]) {
      const cb = [...rows.querySelectorAll('.row input')][[...LAYERS, ...LIVE].indexOf(def)];
      if (!cb.checked) { cb.checked = true; await loadLayer(def); }
      const ct = document.getElementById(`ct-${def.id}`);
      if (ct && typeof stats[def.id]?.features === 'number') ct.textContent = stats[def.id].features.toLocaleString();
    }
    allBtn.textContent = 'All layers enabled';
    say('every layer is on');
  });
  rows.append(allBtn);

  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.textContent = 'Live: USGS earthquakes + OpenSky aircraft (same public feeds as the Cesium app). Roads: © OpenStreetMap via OpenFreeMap. Icons: approved 3D CareGap art. 3D: Google Photorealistic Tiles.';
  rows.append(foot);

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
  const skipIntro = /[?&]intro=0/.test(location.search);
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
    mode = '3d';
    photorealOn = null;
    applyPhotorealVisibility();
    for (const b of document.querySelectorAll('.modeBtn')) b.classList.toggle('active', b.dataset.mode === '3d');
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
      /* The original floor (34 frames) guarantees the wave is seen on a slow
       * machine; it must not CAP the progress, or a slow machine stretches
       * the 6.6 second wave into a minute. Take whichever is larger. */
      waveProgress = Math.min(1, waveProgress + Math.max(dt / WAVE_MS, 1 / MIN_WAVE_FRAMES));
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
