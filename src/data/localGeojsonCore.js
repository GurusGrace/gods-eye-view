import * as Cesium from 'cesium';
import {
  layerTitle,
  mapAnalystRecord,
} from '../sources/infrastructureData.js';
import { createInfrastructureOverlayEntry } from './infrastructureOverlayEntry.js';
import { showHealthSitePanel, hideHealthSitePanel } from '../caregap/healthSitePanel.js';
import { checkGoogleHealthSite, googleSiteCheckLines } from '../caregap/googleSiteCheck.js';
import { healthSiteIdentity } from '../caregap/healthSiteIdentity.js';
import { isPointerFree } from './inputOwnership.js';
import { caregapPopupLines, antarcticPopupLines, isCaregapLayer } from '../caregap/caregapPopup.js';
import {
  caregapLayerMarkerColor,
  caregapLayerMarkerImage,
  caregapLayerOverviewImage,
} from '../caregap/layerMarkerGlyph.js';
import { prepareMarkerRaster, hazardRasterKind, hazardArtUrl, markerRasterSprite, layerArtUrl } from '../caregap/markerRasterAssets.js';
import { VisibleBillboardCollection, useVisibleBillboards } from './visibleBillboards.js';
import { cameraViewVolume, pointInView } from './viewVolume.js';
import { createMarkerClusters, CLUSTER_MIN_RECORDS, useMarkerClusters } from './markerClusters.js';
import {
  selectInfraLod,
  applyInfraEvictionGrace,
  shouldRecomputeInfraLod,
} from './localGeojsonLod.js';

const DEFAULT_LABEL_MAX = 900;
/**
 * Point layers at or above this many features render every point through one
 * PointPrimitiveCollection; Cesium entities (stem + anchor + selection
 * context) are only materialized for the globe-LOD active set and on click.
 * Turn off with createLocalGeoJsonLayer({ bulkPoints: false }) or, at runtime,
 * localStorage.setItem('gev.bulkPoints', 'off') and reload.
 */
export const LOCAL_BULK_POINT_THRESHOLD = 5000;
// The 30k synthetic run stays within the activation budget; the 50k run showed
// a marked billboard-build cost. Keep semantic glyphs on every current global
// CareGap feed (largest reviewed overview is below 40k), and retain point
// primitives for unusually larger stress datasets.
export const LOCAL_BULK_GLYPH_MAX_FEATURES = 40_000;
const LOCAL_LOAD_BATCH_SIZE = 4000;

function yieldToMainThread() {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (isBrowser) {
    try {
      window.__godsEyeView?.viewer?.scene?.requestRender?.();
    } catch {
      /* ignore */
    }
  }
  return new Promise((resolve) => setTimeout(resolve, isBrowser ? 6 : 0));
}

/** Parse large local JSONL files in bounded turns so the UI can paint status. */
export async function parseGeojsonLinesYielding(
  text,
  {
    batchSize = LOCAL_LOAD_BATCH_SIZE,
    onProgress = () => {},
    yieldControl = yieldToMainThread,
    signal = null,
  } = {},
) {
  const lines = String(text).split('\n');
  const features = [];
  const batch = Math.max(1, Math.floor(Number(batchSize) || LOCAL_LOAD_BATCH_SIZE));
  const timeSliced = yieldControl === yieldToMainThread && batch === LOCAL_LOAD_BATCH_SIZE;
  let sliceStartMs = globalThis.performance?.now?.() ?? Date.now();
  for (let index = 0; index < lines.length; index++) {
    if (signal?.aborted) throw signal.reason || new Error('Dataset load cancelled');
    const line = lines[index];
    if (line.trim()) features.push(JSON.parse(line));
    if ((index + 1) % batch === 0 && index + 1 < lines.length) {
      onProgress(index + 1, lines.length);
      const nowMs = globalThis.performance?.now?.() ?? Date.now();
      if (!timeSliced || nowMs - sliceStartMs >= 16) {
        await yieldControl();
        sliceStartMs = globalThis.performance?.now?.() ?? Date.now();
      }
    }
  }
  onProgress(lines.length, lines.length);
  return features;
}

/** Whether the bulk point path applies to this feature set. */
export function shouldUseBulkPoints(features, { enabled = true, threshold = LOCAL_BULK_POINT_THRESHOLD } = {}) {
  if (!enabled || !Array.isArray(features) || features.length < threshold) return false;
  try {
    if (globalThis.localStorage?.getItem?.('gev.bulkPoints') === 'off') return false;
  } catch {
    /* storage unavailable: keep default */
  }
  for (let i = 0; i < features.length; i++) {
    const g = features[i]?.geometry;
    if (!g || g.type !== 'Point' || !Array.isArray(g.coordinates)) return false;
  }
  return true;
}

export function shouldUseBulkGlyphs(features, { id, color } = {}) {
  return (
    Array.isArray(features) &&
    features.length <= LOCAL_BULK_GLYPH_MAX_FEATURES &&
    Boolean(caregapLayerMarkerImage(id, color))
  );
}
const DEFAULT_LABEL_GRID_PX = 132;
const VISIBILITY_UPDATE_MS = 450;
// Each source keeps its own bounded cohort; the host sums their ambient-card
// paint budgets only up to its 192-card shared-lane ceiling.
export const LOCAL_OVERLAY_COHORT_LIMIT = 160;
const LOCAL_OVERLAY_COLLISION_CAPACITY = 96;
const LOCAL_OVERLAY_CELL_SURPLUS = 2;
const SELECTED_INFRASTRUCTURE_OVERLAY_SOURCE_OPTIONS = Object.freeze({
  cohortLimit: 1,
  collisionCapacity: 0,
  moving: true,
  solveIntervalMs: 0,
});
const FIELD_VERIFICATION_STORAGE_KEY = 'gev.health-site-field-reports.v1';
const SITE_IMAGERY_BOX_RADIUS_KM = 5;

export function activeSiteContextLines(latitude, longitude, manager = globalThis.window?.__godsEyeView?.dataManager) {
  if (!manager) return { lines: [], imageryModule: null };
  const lines = [];
  const layerState = (id) => {
    const entry = manager.layers?.get?.(id);
    const enabled = manager.isEnabled?.(id) === true;
    let stats = {};
    try { stats = entry?.module?.getStats?.() || {}; } catch { /* unavailable */ }
    return { entry, enabled, stats };
  };
  const sat = layerState('satellites');
  lines.push(`Satellite tracking layer: ${sat.enabled ? 'enabled' : 'disabled'}${sat.stats.lastUpdate ? ` · catalog refreshed ${new Date(sat.stats.lastUpdate).toISOString()}` : ''}`);
  if (sat.enabled && sat.entry?.module?.resolveSatelliteForPass && sat.entry?.module?.getNextSatellitePass && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))) {
    const passLines = [];
    for (const query of ['SENTINEL-2A', 'SENTINEL-2B', 'LANDSAT 9', 'ISS (ZARYA)']) {
      try {
        const resolved = sat.entry.module.resolveSatelliteForPass(query);
        if (resolved?.status === 'ok' && resolved.noradId) {
          const next = sat.entry.module.getNextSatellitePass(resolved.noradId, {
            latDeg: Number(latitude),
            lonDeg: Number(longitude),
            minElevDeg: 10,
          });
          if (next?.status === 'ok' && next.pass?.riseMs) {
            const mins = Math.max(1, Math.round((next.pass.riseMs - Date.now()) / 60000));
            passLines.push(`${resolved.name} in ~${mins} min (max ${Math.round(next.pass.maxElevDeg || 0)}Â° elev)`);
          }
        }
      } catch { /* ignore pass lookup failure */ }
      if (passLines.length >= 2) break;
    }
    if (passLines.length) {
      lines.push(`Next live satellite overpass: ${passLines.join(' · ')}`);
    }
  }
  const weather = layerState('weather-satellite');
  lines.push(`Weather satellite layer: ${weather.enabled ? 'enabled' : 'disabled'}${weather.stats.observedAt ? ` · imagery time ${weather.stats.observedAt}` : ''}${weather.stats.stale ? ' · stale' : ''}${weather.stats.error ? ` · ${weather.stats.error}` : ''}`);
  const radar = layerState('weather-radar');
  if (radar.enabled) lines.push(`Weather radar layer: enabled${radar.stats.observedAt ? ` · ${radar.stats.observedAt}` : ''}`);
  const lightning = layerState('weather-lightning');
  if (lightning.enabled) lines.push(`Lightning layer: enabled${lightning.stats.observedAt ? ` · ${lightning.stats.observedAt}` : ''}`);
  const cyclones = layerState('weather-cyclones');
  if (cyclones.enabled) lines.push(`Tropical cyclones layer: enabled${Number.isFinite(cyclones.stats.count) ? ` · ${cyclones.stats.count} active` : ''}`);
  const fires = layerState('local-firms');
  if (fires.enabled) lines.push(`Active fires (FIRMS) layer: enabled${Number.isFinite(fires.stats.count) ? ` · ${fires.stats.count} detections` : ''}`);
  const quakes = layerState('earthquakes');
  if (quakes.enabled) lines.push(`Earthquakes (USGS) layer: enabled${Number.isFinite(quakes.stats.count) ? ` · ${quakes.stats.count} events (24h)` : ''}`);
  const traffic = layerState('traffic');
  if (traffic.enabled) lines.push(`Live traffic layer: enabled${traffic.stats.mode ? ` · ${traffic.stats.mode}` : ''}`);
  const directions = layerState('directions');
  if (directions.enabled) lines.push('Native Directions & Routing layer: active');
  const streetLevel = layerState('street-level');
  if (streetLevel.enabled) lines.push('Street-level imagery (Mapillary) layer: active');
  const imagery = layerState('recent-imagery');
  const snapshot = imagery.enabled ? imagery.entry?.module?.getSnapshot?.() : null;
  if (!imagery.enabled) {
    lines.push('Recent site imagery: NASA CMR/GIBS Sentinel-2/Landsat HLS search available below (30 m; up to 30-day archive)');
  } else if (snapshot?.box && siteInsideImageryBox(snapshot.box, latitude, longitude)) {
    const focus = snapshot.focus;
    lines.push(focus
      ? `Recent imagery for this search area: ${snapshot.readout || `${focus.day} · ${focus.product}`}`
      : `Recent imagery search for this site: ${snapshot.searching ? 'in progress' : 'no dated candidate returned'}${snapshot.error ? ` · ${snapshot.error}` : ''}`);
  }
  void 0;
  return { lines, imageryModule: imagery.entry?.module || null };
}

function siteInsideImageryBox(box, latitude, longitude) {
  if (!box || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return false;
  return Number(longitude) >= box.west && Number(longitude) <= box.east &&
    Number(latitude) >= box.south && Number(latitude) <= box.north;
}

export function siteImageryBox(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) >= 85.0511) return null;
  const halfLat = SITE_IMAGERY_BOX_RADIUS_KM / 111.32;
  const halfLon = SITE_IMAGERY_BOX_RADIUS_KM / (111.32 * Math.max(0.087, Math.cos((lat * Math.PI) / 180)));
  const box = { west: lon - halfLon, south: lat - halfLat, east: lon + halfLon, north: lat + halfLat };
  if (box.west < -180 || box.east > 180 || box.south < -85.0511 || box.north > 85.0511) return null;
  return box;
}

/** Level an inherited quarter-turn roll on a health-point pick without flying. */
export function levelHealthSelectionCamera(camera) {
  const roll = Number(camera?.roll);
  if (!Number.isFinite(roll) || Math.abs(roll) < Math.PI / 3 || typeof camera?.setView !== 'function') {
    return false;
  }
  camera.setView({
    orientation: {
      heading: Number(camera.heading) || 0,
      pitch: Number.isFinite(Number(camera.pitch)) ? Number(camera.pitch) : -Math.PI / 2,
      roll: 0,
    },
  });
  return true;
}

/** Enable and query the app's existing NASA CMR/GIBS imagery layer at a site. */
export async function searchRecentHealthSiteImagery(manager, latitude, longitude) {
  const box = siteImageryBox(latitude, longitude);
  if (!box) return { ok: false, message: 'NASA HLS search supports latitudes within 85.05 degrees of the equator.' };
  const entry = manager?.layers?.get?.('recent-imagery');
  const imagery = entry?.module;
  if (!manager || !imagery?.setBox) return { ok: false, message: 'Recent Imagery layer is unavailable in this session.' };
  if (manager.isEnabled?.('recent-imagery') !== true) {
    const enabled = await manager.setEnabled('recent-imagery', true, { origin: 'programmatic' });
    if (!enabled) return { ok: false, message: 'Could not enable the Recent Imagery layer.' };
  }
  if (!imagery.setBox(box)) return { ok: false, message: 'The site imagery search area was rejected.' };
  return {
    ok: true,
    box,
    message: 'NASA CMR/GIBS search started for a 10 km site area · Sentinel-2/Landsat HLS 30 m, last 30 days.',
  };
}
// Stems are anchored at ellipsoid height 0, but high-elevation features
// (e.g. dams in river canyons) sit hundreds of meters above the ellipsoid,
// burying the short close-in stem inside the photoreal mesh. Once the
// camera is near enough for tiles to be loaded, sample the real surface
// height once per feature and lift the stem onto it.
const GROUND_SAMPLE_MAX_DISTANCE_M = 75000;
const GROUND_SAMPLE_RETRY_MS = 2000;
const GROUND_SAMPLE_MAX_ABS_HEIGHT_M = 9000;
/**
 * Bounded give-up for the self-armed retry. Sampling can be SUPPORTED and still
 * never succeed (no sampleable surface under the feature), in which case each
 * requested frame would arm the next 2 s timer forever â€” an idle-governor leak
 * dressed up as a retry. After this many consecutive armed retries with no
 * record newly grounded, stop arming; camera motion (a frame we get for free)
 * still retries through the normal preRender walk and re-opens the budget.
 * 30 Ã— 2 s â‰ˆ 60 s, far longer than a tile stream-in.
 */
export const GROUND_SAMPLE_MAX_ARMED_RETRIES = 30;
/** Ignore sub-metre camera-derived stem-tip noise at camera settle. */
export const LOCAL_STEM_TIP_EPSILON_M = 0.5;
const LOCAL_STEM_TIP_EPSILON_SQ = LOCAL_STEM_TIP_EPSILON_M ** 2;

/**
 * Build the owner-approved local-infrastructure card copy.
 * @param {object} properties Unwrapped GeoJSON feature properties.
 * @param {string} layerId Local layer id.
 * @returns {{title:string,details:string[]}}
 */
export function localInfrastructureOverlayCopy(properties, layerId) {
  const props = unwrapProperties(properties) || {};
  const tags = props.tags || {};
  const title = featureLabelFromProperties(props, layerId);
  const details = [];

  if (layerId === 'local-datacenters') {
    const operator = firstClean([
      tags.operator,
      props.operator,
      tags['operator:short'],
    ]);
    const capacity = firstClean([
      tags['capacity:it_load'],
      tags.it_load,
      tags.capacity,
      props.capacity,
    ]);
    const line = [operator, capacity]
      .filter(
        (value, index, values) => value && values.indexOf(value) === index,
      )
      .filter(
        (value) => value.toLocaleLowerCase() !== title.toLocaleLowerCase(),
      )
      .join(' · ');
    if (line) details.push(clampCardLine(line));
  } else if (isCaregapLayer(layerId)) {
    for (const line of caregapPopupLines(props, layerId).slice(0, 5)) {
      details.push(clampCardLine(line));
    }
  } else if (layerId === 'local-antarctic-censored') {
    for (const line of antarcticPopupLines(props, layerId).slice(0, 5)) {
      details.push(clampCardLine(line));
    }
  } else if (layerId === 'local-dams') {
    const river = firstClean([
      tags.associated_river,
      props.associated_river,
      tags.river,
      props.river,
      tags['river:name'],
    ]);
    if (river && river.toLocaleLowerCase() !== title.toLocaleLowerCase()) {
      details.push(clampCardLine(river));
    }
  }

  return { title, details };
}

const HEALTH_LAYERS = new Set(['local-hospitals', 'local-overture-healthcare']);
const SITE_PANEL_LAYERS = new Set([
  'local-hospitals',
  'local-overture-healthcare',
  'local-caregap',
  'local-caregap-pop',
  'local-caregap-traveltime',
  'local-caregap-dam-downstream',
  'local-caregap-netctx',
  'local-caregap-fac-netctx',
  'local-caregap-hazard',
  'local-caregap-ind-overture',
  'local-datacenters',
  'local-dams',
]);

/**
 * Build positive, record-backed health-site source and attribute lines.
 */
export function healthSiteVerificationLines(properties, layerId, point) {
  if (!SITE_PANEL_LAYERS.has(layerId)) return [];
  const props = unwrapProperties(properties) || {};
  const siteId = healthSiteIdentity(layerId, props, point || props);
  const fieldReports = readHealthSiteFieldReports(siteId);
  const tags = props.tags || {};
  const value = (...keys) => firstClean(keys.map((key) => tags[key] ?? props[key]));
  const lines = [];
  if (fieldReports.some((report) => report.claim === 'visited' || report.claim === 'operating')) {
    lines.push('Physical site presence: user-reported visit recorded below');
  }
  const sourceDate = value('source_updated_at', 'dataset_as_of', 'as_of', 'source_date');
  const defaultSourceLabel = {
    'local-hospitals': 'HDX / OpenStreetMap',
    'local-overture-healthcare': 'Overture Places sampled health POI',
    'local-datacenters': 'OpenStreetMap datacenters',
    'local-dams': 'OpenStreetMap / USACE dams',
  }[layerId] || value('source', 'pop_source', 'traveltime_source') || 'CareGap dataset';
  lines.push(`Record source: ${defaultSourceLabel}`);
  if (sourceDate) lines.push(`Source record date: ${sourceDate}`);
  if (isCaregapLayer(layerId) && !HEALTH_LAYERS.has(layerId)) {
    for (const line of caregapPopupLines(props, layerId)) {
      if (!lines.includes(line)) lines.push(line);
    }
  }

  const contact = value('phone', 'contact:phone', 'telephone');
  const website = value('website', 'contact:website', 'url');
  const operator = value('operator', 'operator:short');
  const category = value('category', 'healthcare', 'amenity', 'type', 'join_grain', 'hazard');
  if (operator) lines.push(`Provider/operator (source record): ${operator}`);
  if (category) lines.push(`Recorded category: ${category}`);
  if (contact) lines.push(`Contact (source record): ${contact}`);
  if (website) lines.push(`Website (source record): ${website}`);

  const operatingReport = fieldReports.find((report) => report.claim === 'operating');
  const status = value('operational_status', 'operating_status', 'status', 'facility_status', 'opening_hours');
  if (operatingReport) {
    lines.push(`Current operation: user-reported operating at ${operatingReport.observedAt}`);
  } else if (status) {
    lines.push(`Recorded opening/status: ${status} (source record)`);
  }

  const evidence = Array.isArray(props.verification_evidence)
    ? props.verification_evidence
    : [];
  const acceptedMethods = new Set(['field_visit', 'official_registry', 'satellite_imagery', 'public_camera', 'other_report']);
  const validEvidence = evidence.filter((item) =>
    item && acceptedMethods.has(item.method) && cleanLabel(item.source) && cleanLabel(item.observed_at) && cleanLabel(item.claim),
  );
  if (validEvidence.length) {
    for (const item of validEvidence.slice(0, 3)) {
      const method = {
        field_visit: 'physical site visit',
        official_registry: 'official registry',
        satellite_imagery: 'satellite imagery',
        public_camera: 'public camera imagery',
        other_report: 'other report',
      }[item.method];
      lines.push(`Evidence: ${method} · ${item.observed_at} · ${item.claim} · ${item.source}`);
    }
  } else {
    lines.push('Satellite basemap: available in current map view');
  }
  return lines.map(clampHealthEvidenceLine);
}

function createSelectedHealthSiteEntry(record, layerId, layerName, source, extraLines = []) {
  const copy = localInfrastructureOverlayCopy(record.properties, layerId);
  const carto = record.carto || Cesium.Cartographic.fromCartesian(record.position);
  const point = { latitude: record.latitude ?? Cesium.Math.toDegrees(carto.latitude), longitude: record.longitude ?? Cesium.Math.toDegrees(carto.longitude) };
  const fullDetails = [...healthSiteVerificationLines(record.properties, layerId, point), ...(Array.isArray(extraLines) ? extraLines : [])];
  const merged = [];
  const pushUnique = (line) => {
    if (!line) return;
    const clamped = clampCardLine(line);
    if (clamped && !merged.includes(clamped)) merged.push(clamped);
  };
  for (const line of copy.details || []) pushUnique(line);
  pushUnique(fullDetails.find((line) => line.startsWith('Reason:')));
  pushUnique(fullDetails.find((line) => line.startsWith('Primary modeled hazard:') || line.startsWith('Exposure priority:')));
  pushUnique(fullDetails.find((line) => line.startsWith('Google Places') || line.startsWith('Current operation/open status:') || line.startsWith('Current operation:') || line.startsWith('Recorded opening/status:')));
  pushUnique(fullDetails.find((line) => line.startsWith('Record source:')));
  pushUnique(fullDetails.find((line) => line.startsWith('Recorded category:')));
  pushUnique(fullDetails.find((line) => line.startsWith('Provider/operator (source record):') || line.startsWith('Contact (source record):') || line.startsWith('Physical site presence:')));
  const details = merged.slice(0, 5);
  return {
    ...createInfrastructureOverlayEntry({
      id: `${layerId}:${record.id}`,
      source: layerId,
      position: record.position,
      title: copy.title,
      details,
      accent: '#ff4f87',
      priority: Number.MAX_SAFE_INTEGER,
    }),
    variant: 'selected',
    gapPx: 38,
    selected: true,
    protected: true,
    paintLane: 'selected',
    collisionGroup: 'ambient-card',
    sourceLabel: layerName || source,
    maxDistance: Number.POSITIVE_INFINITY,
    distanceFadeStartRatio: 0,
    interactive: true,
    accessibilityLabel: 'Add a field verification report',
    activate: () => {
      if (typeof window === 'undefined') return false;
      const verifier = window.prompt('Your name or display name for this field report:');
      if (!verifier?.trim()) return false;
      const claim = window.confirm('Did you personally observe that this site is currently operating? Choose Cancel for â€œvisited site only.â€')
        ? 'operating'
        : 'visited';
      const note = window.prompt('Optional: what did you observe? Do not include patient or sensitive personal information.') || '';
      const siteKey = healthSiteIdentity(layerId, record.properties, point);
      const saved = addHealthSiteFieldReport(siteKey, { verifier, claim, note });
      if (saved) window.dispatchEvent(new CustomEvent('gev:health-site-report-added', { detail: { layerId, siteKey } }));
      return saved;
    },
  };
}

/** Format record-backed detail lines for a selected health location. */
export function selectedHealthSiteDetails(properties, layerId, source, point) {
  if (!SITE_PANEL_LAYERS.has(layerId)) return [];
  const props = unwrapProperties(properties) || {};
  const recordSource = firstClean([props.source, props.dataset, source]);
  const coLocated = Array.isArray(props.__coLocatedRecords) ? props.__coLocatedRecords : [];
  const layerLabel = layerId === 'local-hospitals'
    ? 'Nepal health facilities'
    : layerId === 'local-overture-healthcare'
      ? 'sampled global health POIs'
      : layerTitle(layerId);
  const details = [
    `Map layer: ${layerLabel}`,
    ...(recordSource ? [`Dataset provenance: ${recordSource}`] : []),
    ...(coLocated.length ? [`Consolidated location marker: ${coLocated.length + 1} co-located records at this site`] : []),
    ...healthSiteVerificationLines(props, layerId, point),
  ];
  for (let idx = 0; idx < coLocated.length; idx++) {
    const sub = unwrapProperties(coLocated[idx]) || {};
    const subTitle = featureLabelFromProperties(sub, layerId);
    const subCat = firstClean([sub.category, sub.healthcare, sub.amenity, sub.type, sub.tags?.healthcare, sub.tags?.amenity]);
    const subSrc = firstClean([sub.source, sub.dataset, source]);
    const subPhone = firstClean([sub.phone, sub['contact:phone'], sub.telephone, sub.tags?.phone]);
    const subParts = [subTitle, subCat, subPhone, subSrc].filter(Boolean);
    details.push(`Sub-marker ${idx + 2}: ${subParts.join(' · ')}`);
  }
  const reports = readHealthSiteFieldReports(healthSiteIdentity(layerId, props, point || props));
  for (const report of reports) {
    details.push(`Field report: ${report.claim === 'operating' ? 'reported operating' : 'site visited'} · ${report.observedAt} · ${report.verifier}`);
    if (report.note) details.push(`Visit note: ${report.note}`);
  }
  const lat = Number(point?.latitude ?? props.latitude ?? props.lat);
  const lon = Number(point?.longitude ?? props.longitude ?? props.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    details.push(`Mapped coordinates: ${lat.toFixed(5)}, ${lon.toFixed(5)} (record geometry)`);
  }
  return details;
}

function readHealthSiteFieldReports(siteId) {
  if (!siteId || typeof localStorage === 'undefined') return [];
  try {
    const payload = JSON.parse(localStorage.getItem(FIELD_VERIFICATION_STORAGE_KEY) || '{}');
    return Array.isArray(payload[siteId]) ? payload[siteId].slice(-3) : [];
  } catch {
    return [];
  }
}

/** Validate and persist one user-attributed field report on this device. */
export function addHealthSiteFieldReport(siteId, { verifier, claim, note, observedAt = new Date().toISOString() } = {}) {
  if (!siteId || !['visited', 'operating'].includes(claim)) return false;
  const name = cleanLabel(verifier).slice(0, 50);
  if (!name) return false;
  try {
    const reports = JSON.parse(globalThis.localStorage.getItem(FIELD_VERIFICATION_STORAGE_KEY) || '{}');
    const existing = Array.isArray(reports[siteId]) ? reports[siteId] : [];
    reports[siteId] = [...existing, {
      verifier: name,
      claim,
      note: cleanLabel(note).slice(0, 240),
      observedAt: new Date(observedAt).toISOString(),
      source: 'user-submitted field report',
    }].slice(-3);
    globalThis.localStorage.setItem(FIELD_VERIFICATION_STORAGE_KEY, JSON.stringify(reports));
    return true;
  } catch {
    return false;
  }
}

/** Small, isolated selection publisher for the protected detail card lane. */
export function createSelectedLocalInfrastructureOverlayPublisher({ sourceId, host }) {
  let visible = false;
  return {
    show() {
      if (visible) return;
      visible = true;
      host.setVisible(sourceId, true);
    },
    publish(entries) {
      if (!visible) return;
      host.setEntries(sourceId, entries, SELECTED_INFRASTRUCTURE_OVERLAY_SOURCE_OPTIONS);
    },
    hide() {
      host.clearSource(sourceId);
      if (visible) host.setVisible(sourceId, false);
      visible = false;
    },
    destroy() {
      host.clearSource(sourceId);
      if (visible) host.setVisible(sourceId, false);
      visible = false;
    },
  };
}

/** Match enabled public camera catalog points to a clicked healthcare site. */
export function nearbyCameraEvidence(site, cameras, { radiusKm = 1, maxCount = 2 } = {}) {
  if (site?.latitude === null || site?.latitude === undefined || site?.longitude === null || site?.longitude === undefined || !Number.isFinite(Number(site.latitude)) || !Number.isFinite(Number(site.longitude))) return [];
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const distanceKm = (lat1, lon1, lat2, lon2) => {
    const dLat = radians(lat2 - lat1);
    const dLon = radians(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  return (Array.isArray(cameras) ? cameras : [])
    .map((camera) => {
      const lat = Number(camera?.lat);
      const lon = Number(camera?.lon);
      if (camera?.lat === null || camera?.lat === undefined || camera?.lon === null || camera?.lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const distance = distanceKm(Number(site.latitude), Number(site.longitude), lat, lon);
      if (distance > radiusKm) return null;
      if (typeof site?.id === 'string' && site.id === camera.id) return null;
      const health = camera.health || null;
      return {
        id: camera.id,
        name: firstClean([camera.name, camera.city, camera.provider, 'Public camera']),
        distanceKm: distance,
        provider: firstClean([camera.provider, camera.source]),
        updatedAt: health?.updatedAt ?? camera.updatedAt ?? null,
        status: health?.status ?? camera.status ?? null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, Math.max(0, maxCount));
}

export function nearbyContextStoreEntities(site, store = globalThis.window?.__gevContextStore, { radiusKm = 0.08, maxCount = 8 } = {}) {
  const lat0 = Number(site?.latitude);
  const lon0 = Number(site?.longitude);
  if (site?.latitude === null || site?.latitude === undefined || site?.longitude === null || site?.longitude === undefined || !Number.isFinite(lat0) || !Number.isFinite(lon0) || !store?.entities) return [];
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const distanceKm = (lat1, lon1, lat2, lon2) => {
    const dLat = radians(lat2 - lat1);
    const dLon = radians(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  const matches = [];
  for (const entry of store.entities.values()) {
    if (!entry || entry.id === site.id) continue;
    const lat = Number(entry.latitude);
    const lon = Number(entry.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const dist = distanceKm(lat0, lon0, lat, lon);
    if (dist > radiusKm) continue;
    matches.push({
      id: entry.id,
      layerId: entry.layerId,
      layerName: entry.layerName || entry.layerId,
      label: entry.label || featureLabelFromProperties(entry.properties || {}, entry.layerId),
      source: entry.source,
      distanceM: Math.round(dist * 1000),
      properties: entry.properties || {},
    });
  }
  return matches.sort((a, b) => a.distanceM - b.distanceM).slice(0, maxCount);
}

/**
 * Produce one normalized-contract input owned by a local infrastructure layer.
 * The host revalidates the authoritative `source` value while normalizing it.
 * @param {object} options
 * @param {string} options.id Stable id within the source.
 * @param {string} options.layerId Local layer id.
 * @param {Cesium.Cartesian3} options.position Current stem-tip position.
 * @param {object} options.properties Unwrapped feature properties.
 * @param {number} options.priority Source-owned importance score.
 * @param {string} options.accent Source accent color.
 * @returns {object}
 */
export function createLocalInfrastructureOverlayEntry({
  id,
  layerId,
  position,
  properties,
  priority,
  accent,
}) {
  const copy = localInfrastructureOverlayCopy(properties, layerId);
  const entry = createInfrastructureOverlayEntry({
    id,
    source: layerId,
    position,
    title: copy.title,
    details: copy.details,
    accent,
    priority,
  });
  if (HEALTH_LAYERS.has(layerId) || isCaregapLayer(layerId)) entry.gapPx = 38;
  return entry;
}

/**
 * Retain a bounded screen-grid surplus for the host's final rectangle arbiter.
 * Two deterministic contenders per legacy grid cell preserve the old density
 * while giving the shared solver an alternative when the first card collides.
 * @param {object[]} records Local stem/entry records.
 * @param {object} options
 * @param {number} options.maxEntries Legacy source cap.
 * @param {number} options.gridPx Legacy screen grid size.
 * @param {number} options.width Viewport width in CSS pixels.
 * @param {number} options.height Viewport height in CSS pixels.
 * @param {function(object):({x:number,y:number}|null)} options.project Projection callback.
 * @param {number} [options.cohortLimit=Infinity] Host-safe materialization cap.
 * @returns {object[]} Bounded overlay entries for shared-host arbitration.
 */
export function selectLocalInfrastructureOverlayCohort(
  records,
  {
    maxEntries,
    gridPx,
    width,
    height,
    project,
    cohortLimit = Number.POSITIVE_INFINITY,
  },
) {
  const sourceCap = Math.max(0, Math.floor(Number(maxEntries) || 0));
  const materializationCap = Number.isFinite(Number(cohortLimit))
    ? Math.max(0, Math.floor(Number(cohortLimit)))
    : Number.POSITIVE_INFINITY;
  const cap = Math.min(sourceCap, materializationCap);
  const cellSize = Math.max(1, Number(gridPx) || 1);
  if (
    !Array.isArray(records) ||
    records.length === 0 ||
    cap === 0 ||
    typeof project !== 'function'
  ) {
    return [];
  }

  const cells = new Map();
  const padding = cellSize;
  for (const record of records) {
    const screen = project(record);
    if (!Number.isFinite(screen?.x) || !Number.isFinite(screen?.y)) continue;
    if (
      screen.x < -padding ||
      screen.x > width + padding ||
      screen.y < -padding ||
      screen.y > height + padding
    )
      continue;
    const key = `${Math.floor(screen.x / cellSize)}:${Math.floor(screen.y / cellSize)}`;
    let contenders = cells.get(key);
    if (!contenders) {
      contenders = [];
      cells.set(key, contenders);
    }
    insertLocalCellContender(contenders, record);
  }

  const primary = [];
  const surplus = [];
  for (const contenders of cells.values()) {
    if (contenders[0]) primary.push(contenders[0]);
    if (contenders[1]) surplus.push(contenders[1]);
  }
  primary.sort(compareLocalOverlayRecords);
  surplus.sort(compareLocalOverlayRecords);
  if (primary.length >= cap)
    return primary.slice(0, cap).map((record) => record.entry);
  const candidates = primary.concat(surplus.slice(0, cap - primary.length));
  return candidates.map((record) => record.entry);
}

/**
 * Bind a local layer's visibility and entry lifecycle to the shared host.
 * @param {object} options
 * @param {string} options.sourceId Local layer id.
 * @param {object} [options.host] Test seam for the three host lifecycle calls.
 * @returns {{show:function():void,publish:function(object[]):void,hide:function():void,destroy:function():void}}
 */
export function createLocalInfrastructureOverlayPublisher({ sourceId, host }) {
  let visible = false;
  let published = false;
  let destroyed = false;
  // Local entries have immutable metadata and a mutable Cartesian position.
  // Snapshot coordinates: retaining only the entry reference would miss a
  // stem tip moving in place. Republishing an unchanged cohort invalidates
  // the host and can sustain a render loop when frames exceed the 450 ms walk.
  let lastPublication = null;
  const sourceOptions = {
    cohortLimit: LOCAL_OVERLAY_COHORT_LIMIT,
    collisionCapacity: LOCAL_OVERLAY_COLLISION_CAPACITY,
    moving: false,
  };

  return {
    show() {
      if (destroyed || visible) return;
      visible = true;
      host.setVisible(sourceId, true);
    },
    publish(entries) {
      if (destroyed || !visible) return;
      if (
        lastPublication &&
        entries.length === lastPublication.length &&
        entries.every((entry, index) => {
          const previous = lastPublication[index];
          return (
            entry === previous.entry &&
            entry.position?.x === previous.x &&
            entry.position?.y === previous.y &&
            entry.position?.z === previous.z
          );
        })
      )
        return;
      host.setEntries(sourceId, entries, sourceOptions);
      lastPublication = entries.map((entry) => ({
        entry,
        x: entry.position?.x,
        y: entry.position?.y,
        z: entry.position?.z,
      }));
      published = entries.length > 0;
    },
    hide() {
      if (destroyed) return;
      if (published) host.clearSource(sourceId);
      if (visible) host.setVisible(sourceId, false);
      visible = false;
      published = false;
      lastPublication = null;
    },
    destroy() {
      if (destroyed) return;
      if (published) host.clearSource(sourceId);
      if (visible) host.setVisible(sourceId, false);
      visible = false;
      published = false;
      lastPublication = null;
      destroyed = true;
    },
  };
}

/**
 * Reduce a bundled-dataset load failure to one short, honest stats string.
 *
 * These layers ship their data with the build, so a failure means the asset
 * is missing (404 / bad path) or corrupt â€” never "the network is slow". Both
 * must reach the user's chip; the raw parser message is console-only because
 * a truncated JSON blob is not a status line.
 *
 * @param {Error|{name?:string, message?:string}|null|undefined} error - The thrown load failure.
 * @returns {string} Short reason for getStats().error.
 */
export function localDatasetError(error) {
  if (error?.name === 'SyntaxError') return 'dataset is malformed';
  const message = String(error?.message || '').trim();
  return message ? `dataset unavailable (${message})` : 'dataset unavailable';
}

/**
 * A minimal, rock-solid native implementation for loading local GeoJSON Data.
 * Draws 3D stems (polylines) attached to Point entities and ensures
 * standard scene.pick natively clicks them.
 * @param {object} options Dataset URL, identity, appearance and optional Cesium adapters.
 * @param {object} services Caller-owned operations; see docs/INFRASTRUCTURE-LAYERS.md.
 * @returns {object} A fresh layer implementing init/enable/disable/update/destroy/getStats/getAnalystRecords.
 * One live instance per layer id is allowed in a given viewer/context/overlay host.
 * Destroy the previous instance before replacing it. Importing creates no layers.
 */
export function createLocalGeoJsonLayer(
  {
    id,
    url,
    name,
    color,
    icon = 'ðŸ“',
    source = 'Local JSONL',
    osmDerived = false,
    labels = true,
    labelMax = DEFAULT_LABEL_MAX,
    labelGridPx = DEFAULT_LABEL_GRID_PX,
    bulkPoints = true,
    screenSpaceEventHandlerFactory = (canvas) =>
      new Cesium.ScreenSpaceEventHandler(canvas),
    projectToWindow = (scene, position) =>
      Cesium.SceneTransforms.worldToWindowCoordinates(scene, position),
  },
  {
    overlayHost,
    registerEntityContext,
    selectEntityContext,
    clearSelectedEntityContextForLayer,
    removeEntityContextsForLayer,
    governorRequestRender,
    showOsmCredit,
    hideOsmCredit,
  },
) {
  const markerColorFor = (properties) =>
    caregapLayerMarkerColor(id, properties, color);
  let _dataSource = null;
  /** @type {Cesium.PointPrimitiveCollection|Cesium.BillboardCollection|null} Bulk-mode marker layer. */
  let _bulkPoints = null;
  /** Zoomed-out grid clusters for dense glyph layers (see markerClusters.js). */
  let _clusters = null;
  let _clusterHidBulk = false;
  const dropClusters = () => { try { _clusters?.destroy(); } catch { /* gone */ } _clusters = null; _clusterHidBulk = false; };
    const detailGlyphScale = new Cesium.NearFarScalar(500,1.15,450_000,.58);
    const overviewGlyphScale = new Cesium.NearFarScalar(450_000,1.05,8_000_000,1.35);
  const overviewImageCache = new Map();
  const overviewImageFor = (record,lightOnly) => {
    const count=(record.properties?.__coLocatedRecords?.length||0)+1;
    const key=`${lightOnly}:${record.markerColor}:${record.properties?.hazard||''}:${count>99?'99+':count>50?'50+':count>25?'25+':count>10?'10+':count}`;
    if(!overviewImageCache.has(key))overviewImageCache.set(key,caregapLayerOverviewImage(id,record.markerColor,count,lightOnly,record.properties));
    return overviewImageCache.get(key);
  };
  // Cluster badge art: the SAME icon that appears at zoom-in. For the hazard
  // layer that is the bare 3D scene (no glow plate under it), so the ball is
  // crisp and the count has something solid to sit on.
  const rawArtCache = new Map();
  const clusterArtFor = (record) => {
    const props = record.properties || {};
    const hazardLayer = id === 'local-caregap-hazard';
    const cacheKey = hazardLayer ? hazardRasterKind(props) : id;
    let url = rawArtCache.get(cacheKey);
    if (!url) {
      // Hazard prefers the already-baked sprite (crisp, no reload); every other
      // layer goes straight to its approved source artwork. Both are the SAME
      // 3D icon shown at zoom-in — a bubble must never fall back to a bare
      // coloured plate, which is what made non-hazard layers read as plain
      // yellow/green discs.
      const sprite = hazardLayer ? markerRasterSprite(cacheKey) : null;
      url = sprite && sprite.toDataURL ? sprite.toDataURL('image/png') : layerArtUrl(id, props);
      if (url) rawArtCache.set(cacheKey, url);
    }
    if (url) return url;
    if (typeof window !== 'undefined') window.__gevArtDbgFail = cacheKey;
    if (typeof window !== 'undefined') window.__gevArtDbg = { id, kind: props.hazard, hasMarkerImage: !!record.markerImage };
    return record.markerImage || caregapLayerMarkerImage(id, record.markerColor, 1, record.properties);
  };
  const syncMarkerRepresentation = (record,cameraHeightM) => {
    const phase=cameraHeightM>4_000_000?'light':cameraHeightM>450_000?'beacon':'detail';
    const overview=phase!=='detail';
    if(!record.markerImage||(record.__overviewVisual===phase&&record.__overviewEntity===record.entity))return;
    const image=overview?overviewImageFor(record,phase==='light'):record.markerImage;
    const markers=[[record.index!=null?_bulkPoints?.get(record.index):null,64],[record.entity?.billboard,72]];
    for(const [marker,size] of markers){
      if(!marker)continue;
      marker.image=image;
      // Light phase is a GLOW, not a dot: a wide golden halo so "God's grace"
      // reads from orbit. Beacon and detail stay near the same apparent size,
      // so zooming in never makes the icons balloon.
      marker.width=marker.height=phase==='light'?96:overview?60:size;
      marker.scaleByDistance=overview?overviewGlyphScale:detailGlyphScale;
    }
    record.__overviewVisual=phase;
    record.__overviewEntity=record.entity;
  };
  const _builtBulkRecords = new Set();

  /**
   * Bulk mode: build the full Cesium entity (stem, anchor, selection context)
   * for one record on demand. Idempotent.
   */
  function materializeBulkRecord(record) {
    if (!record || record.entity) return record?.entity || null;
    if (!_dataSource) return null;
    ensureLocalStemGeometry(record);
    const markerColor = Cesium.Color.fromCssColorString(
      record.markerColor || color,
    );
    if (labels && !record.entry) {
      record.entry = createLocalInfrastructureOverlayEntry({
        id: record.id,
        layerId: id,
        position: record.tip,
        properties: record.properties,
        priority: record.priority,
        accent: record.markerColor,
      });
      _overlayEntryCount += 1;
    }
    const entity = new Cesium.Entity({
      id: `bulk-${record.index}`,
      properties: new Cesium.PropertyBag(record.properties || {}),
      position: new Cesium.ConstantPositionProperty(record.tip),
    });
    entity.__localLayerId = id;
    entity.__localBaseCarto = record.carto;
    entity.__localBaseCartesian = record.base;
    entity.polyline = new Cesium.PolylineGraphics({
      positions: record.stemPositionBuffers[record.stemPositionBufferIndex],
      width: 1.4,
      material: new Cesium.ColorMaterialProperty(markerColor.withAlpha(0.32)),
    });
    if (record.markerImage) {
      entity.billboard = new Cesium.BillboardGraphics({
        image: record.markerImage,
        width: 52, height: 52, scaleByDistance: new Cesium.NearFarScalar(500, 1.18, 6_000_000, 0.75),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      });
    } else {
      entity.point = new Cesium.PointGraphics({
        pixelSize: 8,
        color: markerColor,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 1.5,
        disableDepthTestDistance: 15_000,
      });
    }
    _dataSource.entities.add(entity);
    registerEntityContext(entity, {
      id: `${id}:${record.id}`,
      layerId: id,
      layerName: name,
      source,
      dataSource: _dataSource,
      label: featureLabelFromProperties(record.properties || {}, id),
      properties: record.properties || {},
      latitude: Number(Cesium.Math.toDegrees(record.carto.latitude).toFixed(6)),
      longitude: Number(Cesium.Math.toDegrees(record.carto.longitude).toFixed(6)),
    });
    record.entity = entity;
    _builtBulkRecords.add(record);
    return entity;
  }

  function evictBulkDetails(viewer) {
    if (!_bulkPoints || !_builtBulkRecords.size) return;
    let removed = false;
    for (const record of _builtBulkRecords) {
      if (_activeLodIds.has(record.id) || record.entity === viewer.selectedEntity) continue;
      record.entity.show = false;
      _dataSource.entities.remove(record.entity);
      record.entity = null;
      if (record.entry) _overlayEntryCount -= 1;
      record.entry = null;
      record.tip = null;
      record.nextTip = null;
      record.stemPositionBuffers = null;
      record.stemPositionBufferIndex = 0;
      _builtBulkRecords.delete(record);
      removed = true;
    }
    if (removed) removeEntityContextsForLayer(id, {
      retainIds: new Set([
        ...[..._builtBulkRecords].map(record => `${id}:${record.id}`),
        ..._stemRecords.filter(record => record.index == null && record.entity).map(record => `${id}:${record.id}`),
      ]),
    });
  }
  let _enabled = false;
  let _clickHandler = null;
  let _count = 0;
  let _overlayEntryCount = 0;
  /** @type {number|null} Timestamp of the last successful dataset load. */
  let _lastUpdate = null;
  /** @type {string|null} Short reason the bundled dataset failed to load. */
  let _error = null;
  let _preRenderRemover = null;
  let _cameraMoveEndRemover = null;
  let _stemRecords = [];
  // The visibility walk runs while other layers may keep Cesium rendering.
  // Cache the camera-height LOD cohort so each 450 ms pass touches only stems
  // that can currently be visible; the full record list is scanned only when
  // the camera causes a new LOD selection.
  let _activeStemRecords = [];
  let _lastVisibilityWalkRecordCount = 0;
  let _stemGeometryDirty = true;
  let _lastVisibilityUpdate = 0;
  let _destroyed = false;
  let _healthSelectionListener = null;
  let _cameraEvidenceListener = null;
  let _googleCheckController = null;
  let _googleCheckSignature = null;
  let _googleCheckResult = null;
  let _n2yoCheckSignature = null;
  let _n2yoCheckResult = null;
  let _planetCheckSignature = null;
  let _planetCheckResult = null;
  let _copernicusCheckSignature = null;
  let _copernicusCheckResult = null;
  let _smokeCheckSignature = null;
  let _smokeCheckResult = null;
  let _medevacCheckSignature = null;
  let _medevacCheckResult = null;
  let _recentImageryEvidenceOff = null;
  let _recentImageryEvidenceKey = null;
  let _loadPromise = null;
  let _loadController = null;
  let _loadProgress = null;
  /**
   * The parsed bundled dataset, kept across disable/enable so a re-enable
   * rebuilds entities without refetching. The Cesium entities themselves are
   * NOT kept: a hidden data source still costs every frame (DataSourceDisplay
   * walks every visualizer over every entity regardless of `show`), and the
   * ~11k entities of the three bundled layers hold hundreds of MB, so leaving
   * them parked after a toggle-off made the whole scene render ~2Ã— slower for
   * the rest of the session (owner field test 2026-09-13).
   * @type {Array<object>|null}
   */
  let _cachedFeatures = null;
  /**
   * Globe-LOD active set: the record ids allowed to carry a live stem right
   * now. This bounds geometry refreshes and ground-sample work to the
   * camera-height budget in localGeojsonLod.js. Recomputed only
   * when the camera moves (`_stemGeometryDirty`, raised by moveEnd and by the
   * motion fallback below). Empty means "not computed yet" â€” the first
   * post-enable walk fills it.
   * @type {Set<string>}
   */
  let _activeLodIds = new Set();
  /** Eviction-grace bookkeeping for `_activeLodIds` (id -> {misses, since}). */
  let _lodGraceState = new Map();
  /** Budget cap the most recent camera-height band produced (0 until computed). */
  let _lastLodBudgetLimit = 0;
  // Most recent dirty LOD-selection phases for opt-in performance diagnostics.
  // This runs only when camera movement invalidates the selection, never on
  // the recurring parked-camera visibility pass.
  let _lastLodPhaseTimesMs = null;
  /**
   * False until the first post-enable preRender walk has run the LOD
   * selection. While false the walk treats every record as active (old
   * behavior); once true, an EMPTY `_activeLodIds` legitimately means "nothing
   * should carry a stem right now" (e.g. every feature occluded), not "not
   * computed yet".
   */
  let _lodComputed = false;
  /**
   * Camera position the last LOD selection ran from â€” the reference the motion
   * fallback measures travel against. Preallocated: the walk clones into it,
   * so a moving camera allocates nothing per pass. Only meaningful while
   * `_lodComputed` is true.
   */
  const _lastLodCameraPos = new Cesium.Cartesian3();
  /** Last time the motion-fallback probe window opened (or a selection ran). */
  let _lastLodProbeMs = Number.NEGATIVE_INFINITY;
  let _groundRetryTimer = null;
  /** Consecutive self-armed retries since the last grounding/camera motion. */
  let _groundRetryArms = 0;
  /** Last observed scene.sampleHeightSupported; null until the first walk. */
  let _lastGroundSampleCapability = null;

  /**
   * Coalesced one-shot: ask the governor for a frame once the retry window
   * has elapsed, so the preRender ground-sample retry actually runs while the
   * camera is parked. One timer for the whole layer (not per record) â€” the
   * retry pass walks every record anyway. (perf rebase 2026-08-17)
   *
   * Two gates keep this from becoming an idle leak (review round 2):
   *   - CAPABILITY: without `scene.sampleHeightSupported` the sample can never
   *     succeed, so a timer here would re-arm on every requested frame,
   *     forever. Records simply stay at ellipsoid height â€” exactly the
   *     pre-perf keyless behavior.
   *   - BUDGET: sampling can be supported and still keep failing (no sampleable
   *     surface yet/ever). Give up after GROUND_SAMPLE_MAX_ARMED_RETRIES
   *     consecutive arms; free camera-motion frames still retry.
   * @param {Cesium.Viewer} viewer
   * @returns {void}
   */
  function scheduleGroundRetryRender(viewer) {
    if (_groundRetryTimer || !_enabled) return;
    if (!viewer?.scene?.sampleHeightSupported) return;
    if (_groundRetryArms >= GROUND_SAMPLE_MAX_ARMED_RETRIES) return;
    _groundRetryArms += 1;
    _groundRetryTimer = setTimeout(() => {
      _groundRetryTimer = null;
      if (!_enabled || _destroyed) return;
      governorRequestRender(`local-ground-retry:${id}`);
    }, GROUND_SAMPLE_RETRY_MS);
  }

  function clearGroundRetryRender() {
    _groundRetryArms = 0;
    _lastGroundSampleCapability = null;
    if (!_groundRetryTimer) return;
    clearTimeout(_groundRetryTimer);
    _groundRetryTimer = null;
  }
  const _overlayPublisher = createLocalInfrastructureOverlayPublisher({
    sourceId: id,
    host: overlayHost,
  });
  const _selectedOverlayPublisher = createSelectedLocalInfrastructureOverlayPublisher({
    sourceId: `${id}-selected`,
    host: overlayHost,
  });
  function updateSelectedHealthContext(event) {
            const record = event?.detail;
            if (record?.layerId !== id || !record?.entity) {
              _selectedOverlayPublisher.publish([]);
              if (!SITE_PANEL_LAYERS.has(record?.layerId)) hideHealthSitePanel();
              _recentImageryEvidenceOff?.();
              _recentImageryEvidenceOff = null;
              _recentImageryEvidenceKey = null;
              _googleCheckController?.abort();
              _googleCheckController = null;
              _googleCheckSignature = null;
              _googleCheckResult = null;
              return;
            }
            const position = record.entity.position?.getValue?.(Cesium.JulianDate.now());
            if (!position) return;
            const baseAnchor = record.entity.__localBaseCartesian || position;
            if (event?.type === 'gev:entity-selected' && Number.isFinite(record.latitude) && Number.isFinite(record.longitude)) {
              const liveViewer = window.__godsEyeView?.viewer;
              if (typeof liveViewer?.camera?.flyToBoundingSphere === 'function') {
                const curAlt = liveViewer.camera.positionCartographic?.height;
                const targetRange = Number.isFinite(curAlt) && curAlt > 0
                  ? Math.min(curAlt, Math.max(450, curAlt * 0.16))
                  : 900;
                liveViewer.camera.flyToBoundingSphere(
                  new Cesium.BoundingSphere(baseAnchor, 25),
                  {
                    offset: new Cesium.HeadingPitchRange(
                      liveViewer.camera.heading || 0,
                      Cesium.Math.toRadians(-45),
                      targetRange,
                    ),
                    duration: 1.35,
                  },
                );
              }
            }
            const selected = {
              id: record.id,
              properties: record.properties || propertyObject(record.entity),
              entity: record.entity,
              position,
              base: record.entity.__localBaseCartesian || position,
              tip: position,
              latitude: record.latitude,
              longitude: record.longitude,
              nearbyCameras: nearbyCameraEvidence(
                { id: record.id, latitude: record.latitude, longitude: record.longitude },
                window.__gevCctvHealthCatalog || [],
              ),
              nearbyLayers: nearbyContextStoreEntities(
                { id: record.id, latitude: record.latitude, longitude: record.longitude },
                window.__gevContextStore,
              ),
            };
            publishSelectedHealthOverlay(selected);
            const siteEntry = createSelectedHealthSiteEntry(
              { ...selected, position }, id, name, source,
            );
            const panelDetails = selectedHealthSiteDetails(selected.properties, id, source, selected);
            for (const other of selected.nearbyLayers) {
              const otherCat = firstClean([other.properties?.category, other.properties?.healthcare, other.properties?.amenity, other.properties?.type, other.properties?.join_grain, other.properties?.hazard]);
              panelDetails.push(`Co-located / nearby marker (${other.layerName}${other.distanceM > 0 ? ` · ${other.distanceM} m` : ''}): ${[other.label, otherCat, other.source].filter(Boolean).join(' · ')}`);
            }
            if (SITE_PANEL_LAYERS.has(id)) {
              startGoogleSiteCheck(record);
              if (_googleCheckResult?.status === 'matched' && _googleCheckResult.businessStatus === 'OPERATIONAL' && typeof _googleCheckResult.openNow === 'boolean') {
                const unknownIndex = panelDetails.findIndex(line => line.startsWith('Current operation/open status: unknown'));
                if (unknownIndex >= 0) panelDetails.splice(unknownIndex, 1);
              }
              panelDetails.push(...googleSiteCheckLines(_googleCheckResult));
                startN2yoSiteCheck(record);
                  startPlanetSiteCheck(record);
                  startCopernicusSiteCheck(record);
                  startSmokeSiteCheck(record);
                  startMedevacSiteCheck(record);
                  if (_medevacCheckResult?.status === 'ok') {
                    panelDetails.push(`Weather context: wind ${_medevacCheckResult.windKt ?? 'â€”'} kt · gusts ${_medevacCheckResult.gustsKt ?? 'â€”'} kt · visibility ${_medevacCheckResult.visibilityKm ?? 'â€”'} km · cloud ${_medevacCheckResult.cloudCoverPct ?? 'â€”'}%. Landing conditions, aircraft availability and dispatch: unknown.`);
                  }
                  if (_smokeCheckResult?.status === 'ok') {
                    panelDetails.push(`Smoke & Aerosol Plume Detection (CAMS / Open-Meteo · Guru's Grace): ${_smokeCheckResult.plumeLevel} · PM2.5 ${_smokeCheckResult.pm25 ?? 'â€”'} Âµg/mÂ³ · PM10 ${_smokeCheckResult.pm10 ?? 'â€”'} Âµg/mÂ³ · CO ${_smokeCheckResult.carbonMonoxide ?? 'â€”'} Âµg/mÂ³ · AOD ${_smokeCheckResult.aerosolOpticalDepth ?? 'â€”'} · US AQI ${_smokeCheckResult.usAqi ?? 'â€”'}`);
                  }
                  if (_copernicusCheckResult?.status === 'ok' && _copernicusCheckResult.scenes?.length) {
                    const top = _copernicusCheckResult.scenes[0];
                    const dt = top.datetime ? top.datetime.slice(0, 16).replace('T', ' ') + ' UTC' : 'recent';
                    panelDetails.push(`Satellite tracking · Copernicus Sentinel-2 10m (Guru's Grace): ${_copernicusCheckResult.totalReturned} scenes (last 30d) · latest ${dt} · 10m res (${top.platform || 'Sentinel-2'}) · ${top.cloudCover ?? 0}% cloud`);
                  }
                  if (_planetCheckResult?.status === 'ok' && _planetCheckResult.scenes?.length) {
                    const top = _planetCheckResult.scenes[0];
                    const bestRes = Math.min(..._planetCheckResult.scenes.map(s => Number(s.pixelResolutionM) || 3));
                    const acq = top.acquired ? top.acquired.slice(0, 16).replace('T', ' ') + ' UTC' : 'recent';
                    panelDetails.push(`Satellite tracking · Planet Labs ${bestRes}mâ€“3m Optical (Guru's Grace): ${_planetCheckResult.totalReturned} scenes at this facility · latest ${acq} · ${top.pixelResolutionM}m res (${top.itemType}) · ${top.cloudCover ?? 0}% cloud (sat ${top.satelliteId || top.id})`);
                  }
                if (_n2yoCheckResult?.status === 'ok') {
                  panelDetails.push(`Next live satellite overpass · N2YO Live (Guru's Grace): ${_n2yoCheckResult.totalAbove} objects across the full N2YO catalog in the 45Â° sky cone right now`);
                  if (_n2yoCheckResult.fullCatalog) {
                    const names = _n2yoCheckResult.fullSky?.satellites?.length
                      ? ` (${_n2yoCheckResult.fullSky.satellites.slice(0, 8).map(s => s.name).join(', ')})`
                      : '';
                    panelDetails.push(`Satellite tracking · N2YO all-categories sweep (${_n2yoCheckResult.categoryCatalogSize || 'published'} documented categories): ${_n2yoCheckResult.fullSky?.count ?? _n2yoCheckResult.totalAbove} overhead${names}`);
                  }
                  for (const cat of _n2yoCheckResult.categories || []) {
                    if (cat.count > 0) {
                      const names = cat.satellites?.length ? ` (${cat.satellites.map(s => s.name).join(', ')})` : '';
                      panelDetails.push(`Satellite tracking · ${cat.category}: ${cat.count} overhead${names}`);
                    }
                  }
                }
            }
            const context = activeSiteContextLines(record.latitude, record.longitude);
            panelDetails.push(...context.lines);
            for (const camera of selected.nearbyCameras) {
              const updated = Number(camera.updatedAt);
              panelDetails.push(`Nearby public camera: ${camera.name} · ${camera.distanceKm.toFixed(2)} km · ${camera.status || 'health unknown'} · ${Number.isFinite(updated) ? new Date(updated).toISOString() : 'timestamp unknown'}`);
              if (camera.provider) panelDetails.push(`Camera source/provider: ${camera.provider}`);
            }
            showHealthSitePanel({
              siteKey: record.id,
              ownerId: id,
              reopen: event?.type === 'gev:entity-selected',
              title: record.label || featureLabelFromProperties(selected.properties, id),
              details: panelDetails,
              onReport: siteEntry.activate,
              onRoute: () => routeToHealthSite(record),
              latitude: record.latitude,
              longitude: record.longitude,
              imageryStatus: context.imageryModule
                ? 'Recent imagery is available for this location; select Search to query the last 30 days.'
                : 'NASA HLS uses open NASA CMR/GIBS data: Sentinel-2/Landsat 30 m imagery, up to a 30-day search window.',
              onSearchImagery: () => searchRecentImageryAtSite(record.latitude, record.longitude),
            });
            const siteKey = `${id}:${record.id}`;
            if (context.imageryModule?.subscribe && _recentImageryEvidenceKey !== siteKey) {
              _recentImageryEvidenceOff?.();
              _recentImageryEvidenceKey = siteKey;
              _recentImageryEvidenceOff = context.imageryModule.subscribe(() => refreshSelectedHealthContext());
            }
  }

  async function searchRecentImageryAtSite(latitude, longitude) {
    const result = await searchRecentHealthSiteImagery(
      window.__godsEyeView?.dataManager,
      latitude,
      longitude,
    );
    return result.message;
  }

  async function routeToHealthSite(record) {
    const manager = window.__godsEyeView?.dataManager;
    const module = manager?.layers?.get?.('directions')?.module;
    if (!module?.placeEndpoint) return 'Directions layer unavailable.';
    if (!manager.isEnabled('directions') && !await manager.setEnabled('directions', true, { origin: 'programmatic' })) return 'Could not enable Directions.';
    if (!module.placeEndpoint('b', { lat: record.latitude, lon: record.longitude, label: record.label || 'Mapped medical site' })) return 'Site coordinates could not be used for routing.';
    return module.getEndpoints?.().a ? 'Route requested to mapped coordinates.' : 'Destination set. Use Directions SET A to choose your starting point.';
  }

  function startGoogleSiteCheck(record) {
    const props = record.properties || {};
    const endpoints = window.__godsEyeView?.dataManager?.layers?.get?.('directions')?.module?.getEndpoints?.();
    const endpoint = endpoints?.a;
    const origin = endpoint ? { latitude: endpoint.lat, longitude: endpoint.lon } : null;
    const mode = endpoints?.mode || 'car';
    const signature = JSON.stringify([record.id, origin, mode]);
    if (_googleCheckSignature === signature) return;
    _googleCheckController?.abort();
    const controller = new AbortController();
    _googleCheckController = controller;
    _googleCheckSignature = signature;
    _googleCheckResult = { status: 'checking' };
    checkGoogleHealthSite({
      name: String(props.name_latin || props.name_en || props.name || record.label || '').slice(0,160),
      aliases: [props.name, props.name_en, props.name_latin, props.tags?.name].filter(n=>typeof n==='string').slice(0,4).map(n=>n.slice(0,160)),
      category: props.category || props.amenity || props.healthcare,
      latitude: record.latitude, longitude: record.longitude,
      mode,
      ...(origin ? { origin } : {}),
    }, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted || _googleCheckSignature !== signature) return;
      _googleCheckResult = result;
      refreshSelectedHealthContext();
    }).catch(() => {
      if (controller.signal.aborted || _googleCheckSignature !== signature) return;
      _googleCheckResult = { status: 'unavailable' };
      refreshSelectedHealthContext();
    });
  }

  function startMedevacSiteCheck(record) {
      if (!Number.isFinite(Number(record?.latitude)) || !Number.isFinite(Number(record?.longitude))) return;
      const signature = `${Number(record.latitude).toFixed(2)}:${Number(record.longitude).toFixed(2)}`;
      if (_medevacCheckSignature === signature) return;
      _medevacCheckSignature = signature;
      _medevacCheckResult = { status: 'checking' };
      const url = `/api/aviation/medevac?lat=${encodeURIComponent(record.latitude)}&lon=${encodeURIComponent(record.longitude)}`;
      globalThis.fetch?.(url, { cache: 'no-store' })
        ?.then(res => (res.ok ? res.json() : null))
        ?.then(data => {
          if (_medevacCheckSignature !== signature || !data) return;
          _medevacCheckResult = data;
          if (data.status === 'ok') refreshSelectedHealthContext();
        })
        ?.catch(() => {});
    }

    function startSmokeSiteCheck(record) {
      if (!Number.isFinite(Number(record?.latitude)) || !Number.isFinite(Number(record?.longitude))) return;
      const signature = `${Number(record.latitude).toFixed(2)}:${Number(record.longitude).toFixed(2)}`;
      if (_smokeCheckSignature === signature) return;
      _smokeCheckSignature = signature;
      _smokeCheckResult = { status: 'checking' };
      const url = `/api/air-quality/smoke?lat=${encodeURIComponent(record.latitude)}&lon=${encodeURIComponent(record.longitude)}`;
      globalThis.fetch?.(url, { cache: 'no-store' })
        ?.then(res => (res.ok ? res.json() : null))
        ?.then(data => {
          if (_smokeCheckSignature !== signature || !data) return;
          _smokeCheckResult = data;
          if (data.status === 'ok') refreshSelectedHealthContext();
        })
        ?.catch(() => {});
    }

    function startCopernicusSiteCheck(record) {
      if (!Number.isFinite(Number(record?.latitude)) || !Number.isFinite(Number(record?.longitude))) return;
      const signature = `${Number(record.latitude).toFixed(3)}:${Number(record.longitude).toFixed(3)}`;
      if (_copernicusCheckSignature === signature) return;
      _copernicusCheckSignature = signature;
      _copernicusCheckResult = { status: 'checking' };
      const url = `/api/copernicus/scenes?lat=${encodeURIComponent(record.latitude)}&lon=${encodeURIComponent(record.longitude)}`;
      globalThis.fetch?.(url, { cache: 'no-store' })
        ?.then(res => (res.ok ? res.json() : null))
        ?.then(data => {
          if (_copernicusCheckSignature !== signature || !data) return;
          _copernicusCheckResult = data;
          if (data.status === 'ok') refreshSelectedHealthContext();
        })
        ?.catch(() => {});
    }

    function startPlanetSiteCheck(record) {
      if (!Number.isFinite(Number(record?.latitude)) || !Number.isFinite(Number(record?.longitude))) return;
      const signature = `${Number(record.latitude).toFixed(3)}:${Number(record.longitude).toFixed(3)}`;
      if (_planetCheckSignature === signature) return;
      _planetCheckSignature = signature;
      _planetCheckResult = { status: 'checking' };
      const url = `/api/planet/scenes?lat=${encodeURIComponent(record.latitude)}&lon=${encodeURIComponent(record.longitude)}`;
      globalThis.fetch?.(url, { cache: 'no-store' })
        ?.then(res => (res.ok ? res.json() : null))
        ?.then(data => {
          if (_planetCheckSignature !== signature || !data) return;
          _planetCheckResult = data;
          if (data.status === 'ok') refreshSelectedHealthContext();
        })
        ?.catch(() => {});
    }

    function startN2yoSiteCheck(record) {
      if (!Number.isFinite(Number(record?.latitude)) || !Number.isFinite(Number(record?.longitude))) return;
      const signature = `${Number(record.latitude).toFixed(3)}:${Number(record.longitude).toFixed(3)}`;
      if (_n2yoCheckSignature === signature) return;
      _n2yoCheckSignature = signature;
      _n2yoCheckResult = { status: 'checking' };
      const url = `/api/n2yo/above?lat=${encodeURIComponent(record.latitude)}&lon=${encodeURIComponent(record.longitude)}`;
      globalThis.fetch?.(url, { cache: 'no-store' })
        ?.then(res => (res.ok ? res.json() : null))
        ?.then(data => {
          if (_n2yoCheckSignature !== signature || !data) return;
          _n2yoCheckResult = data;
          if (data.status === 'ok') refreshSelectedHealthContext();
        })
        ?.catch(() => {});
    }

    function refreshSelectedHealthContext() {
            const selection = window.__gevContextStore;
            const record = selection?.selectedEntityId
              ? selection.entities.get(selection.selectedEntityId)
              : null;
            if (record?.layerId === id) updateSelectedHealthContext({ detail: record });
  }

  function publishSelectedHealthOverlay(record) {
    if (!SITE_PANEL_LAYERS.has(id)) return;
    const position = record.entity?.position?.getValue?.(Cesium.JulianDate.now()) || record.tip || record.base;
    if (!position) return;
    const gLines = _googleCheckResult ? googleSiteCheckLines(_googleCheckResult) : [];
    const entry = createSelectedHealthSiteEntry(
      { ...record, position },
      id,
      name,
      source,
      gLines,
    );
    // Keep the map badge compact. Full provenance and camera evidence belong
    // in the scrollable detail panel opened by updateSelectedHealthContext.
    _selectedOverlayPublisher.publish([entry]);
  }

  /**
   * Take the built entities out of the scene entirely. The parsed features
   * stay cached, so the next enable() rebuilds without a fetch; what must not
   * survive a disable is the per-frame visualizer walk and the entity memory.
   * @param {object} viewer
   */
  const releaseDataSource = (viewer) => {
    dropClusters();
    if (_bulkPoints) {
      try {
        viewer?.scene?.primitives?.remove(_bulkPoints);
      } catch {
        /* already gone */
      }
      _bulkPoints = null;
    }
    _activeStemRecords = [];
    _lastVisibilityWalkRecordCount = 0;
    if (!_dataSource) return;
    const source = _dataSource;
    _dataSource = null;
    _stemRecords = [];
    _builtBulkRecords.clear();
    _stemGeometryDirty = true;
    _lastVisibilityUpdate = Number.NEGATIVE_INFINITY;
    removeEntityContextsForLayer(id);
    try {
      viewer?.dataSources?.remove(source, true);
    } catch {
      /* already gone */
    }
  };

  const disableLayer = (viewer) => {
    hideOsmCredit?.(viewer, id);
    _enabled = false;
    clearGroundRetryRender();
    _activeLodIds = new Set();
    _activeStemRecords = [];
    _lastVisibilityWalkRecordCount = 0;
    _lodGraceState = new Map();
    _lastLodBudgetLimit = 0;
    _lodComputed = false;
    _lastLodProbeMs = Number.NEGATIVE_INFINITY;
    releaseDataSource(viewer);
    _overlayPublisher.hide();
    _selectedOverlayPublisher.hide();
    _googleCheckController?.abort();
    _googleCheckController = null;
    _googleCheckSignature = null;
    _googleCheckResult = null;
    hideHealthSitePanel(id);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      if (_healthSelectionListener) window.removeEventListener('gev:entity-selected', _healthSelectionListener);
      if (_cameraEvidenceListener) window.removeEventListener('gev:cctv-health-updated', _cameraEvidenceListener);
      window.removeEventListener('gev:directions-endpoint-changed', refreshSelectedHealthContext);
      window.removeEventListener('gev:health-site-report-added', refreshSelectedHealthContext);
    }
    _healthSelectionListener = null;
    _cameraEvidenceListener = null;
    _recentImageryEvidenceOff?.();
    _recentImageryEvidenceOff = null;
    _recentImageryEvidenceKey = null;
    clearSelectedEntityContextForLayer(id);
    if (viewer?.selectedEntity?.__localLayerId === id) {
      viewer.selectedEntity = undefined;
    }
    if (_preRenderRemover) {
      _preRenderRemover();
      _preRenderRemover = null;
    }
    if (_cameraMoveEndRemover) {
      _cameraMoveEndRemover();
      _cameraMoveEndRemover = null;
    }
  };

  return {
    id,
    name,
    icon,
    source,
    updateInterval: 0,
    statsRefreshInterval: 1000,

    init: async (viewer) => {
      // DataLayerManager calls this once
    },

    update: async (viewer) => {
      // DataLayerManager calls this when enabled
    },

    /**
     * @returns {{count:number, lastUpdate:number|null, error:string|null}}
     *   A dead layer must be distinguishable from an empty one: a failed load
     *   surfaces `error` (manager chip â†’ UNAVAILABLE) instead of reporting a
     *   silent zero count as nominal.
     */
    getStats: () => {
      return {
        count: _count,
        lastUpdate: _lastUpdate,
        error: _error,
        loading: Boolean(_loadProgress),
        ...(_loadProgress ? { loadingLabel: _loadProgress } : {}),
      };
    },

    /**
     * Globe-LOD state for QA harnesses (scripts/qa-infra-lod.mjs) and tests.
     * `active` is how many records currently carry a live stem; `total` is the
     * full materialized set. `active < total` means the declutter is engaged.
     * `budgetLimit` is the cap the last camera-height band produced; `computed`
     * is false until the first post-enable walk has run the selection.
     * `walked` is the number of cohort records processed in the latest
     * visibility pass; it excludes the one full candidate scan on a new LOD
     * selection.
     * @returns {{total:number, active:number, budgetLimit:number, computed:boolean, walked:number}}
     */
    getLodDiagnostics: () => ({
      total: _stemRecords.length,
      active: _activeLodIds.size,
      budgetLimit: _lastLodBudgetLimit,
      computed: _lodComputed,
      walked: _lastVisibilityWalkRecordCount,
      overlayEntryCount: _overlayEntryCount,
      phaseTimesMs: _lastLodPhaseTimesMs ? { ..._lastLodPhaseTimesMs } : null,
    }),

    /**
     * Snapshot in-memory infrastructure features as plain JSON-safe objects
     * for the analyst query engine. On-demand only (called at most once per
     * spoken query) â€” zero per-frame cost, no listeners, no caching. Returns
     * [] while the layer is disabled or empty. Disable keeps the loaded
     * stems for reuse; this method still returns [] until the next enable.
     * @param {number} [maxCount=2000] Maximum records to return (truncation).
     * @returns {Array<Object>} See mapAnalystRecord for the record shape.
     */
    getAnalystRecords(maxCount = 2000) {
      if (!_enabled || !_stemRecords.length) return [];
      const limit = Number.isFinite(maxCount)
        ? Math.max(1, Math.floor(maxCount))
        : 2000;
      const result = [];
      for (let i = 0; i < _stemRecords.length; i++) {
        if (result.length >= limit) break;
        const record = _stemRecords[i];
        const carto = record.carto;
        result.push(
          mapAnalystRecord(
            {
              id: record.id,
              lat: carto ? Cesium.Math.toDegrees(carto.latitude) : null,
              lon: carto ? Cesium.Math.toDegrees(carto.longitude) : null,
              properties: record.entity
                ? propertyObject(record.entity)
                : unwrapProperties(record.properties || {}),
            },
            id,
          ),
        );
      }
      return result;
    },

    enable: async (viewer) => {
      if (_destroyed) return;
      _enabled = true;
      _stemGeometryDirty = true;
      _lastVisibilityUpdate = Number.NEGATIVE_INFINITY;
      _groundRetryArms = 0; // fresh give-up budget per enable-cycle
      _lastGroundSampleCapability = null;
      _activeLodIds = new Set(); // fresh globe-LOD selection per enable-cycle
      _activeStemRecords = [];
      _lastVisibilityWalkRecordCount = 0;
      _lodGraceState = new Map();
      _lastLodBudgetLimit = 0;
    _lastLodPhaseTimesMs = null;
      _lodComputed = false;
      _lastLodProbeMs = Number.NEGATIVE_INFINITY;
      _overlayPublisher.show();
      _selectedOverlayPublisher.show();
      if (SITE_PANEL_LAYERS.has(id) && typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !_healthSelectionListener) {
        _healthSelectionListener = updateSelectedHealthContext;
        _cameraEvidenceListener = refreshSelectedHealthContext;
        window.addEventListener('gev:entity-selected', _healthSelectionListener);
        window.addEventListener('gev:cctv-health-updated', _cameraEvidenceListener);
        window.addEventListener('gev:health-site-report-added', refreshSelectedHealthContext);
        window.addEventListener('gev:directions-endpoint-changed', refreshSelectedHealthContext);
      }

      // 1. Initialize data source
      if (!_dataSource) {
        if (!_loadPromise)
          _loadPromise = (async () => {
            _loadController = new AbortController();
            _loadProgress = _cachedFeatures ? 'Preparing map' : 'Fetching local data';
            const _t0 = globalThis.performance?.now?.() ?? Date.now();
            let _tFetched = _t0;
            let _tParsed = _t0;
            const baseColor = Cesium.Color.fromCssColorString(color);

            // Fetch and parse JSON Lines (.geojsonl) into a FeatureCollection.
            // The source is built into a local and committed to `_dataSource`
            // only once setup finishes: a half-built source published early would
            // make every later enable() skip this block, so the layer could never
            // clear its error or retry.
            _error = null;
            let loaded = null;
            // Whether the scene has actually accepted `loaded` â€” the two rollback
            // windows (before vs after the add settles) need different cleanup.
            let addedToScene = false;
            let bulk = null;
            try {
              await prepareMarkerRaster(id);
              if (_destroyed || _loadController.signal.aborted) return;
              let features = _cachedFeatures;
              if (!features) {
                let timeoutId;
                let response;
                let text;
                try {
                  timeoutId = setTimeout(() => {
                    _loadController?.abort(
                      new DOMException('Local data request timed out', 'TimeoutError'),
                    );
                  }, 30_000);
                  response = await fetch(url, { signal: _loadController.signal });
                  if (_destroyed) return;
                  // A 404 returns an HTML body that would otherwise die in JSON.parse
                  // one line later, reported as a parse error for a missing file.
                  if (!response.ok) {
                    throw new Error(`HTTP ${response.status ?? '?'}`);
                  }
                  _loadProgress = 'Reading local data';
                  text = await response.text();
                } finally {
                  clearTimeout(timeoutId);
                }
                if (_destroyed) return;
                _tFetched = globalThis.performance?.now?.() ?? Date.now();
                if (_destroyed) return;
                features = await parseGeojsonLinesYielding(text, {
                  signal: _loadController.signal,
                  onProgress: (done, total) => {
                    _loadProgress = `Parsing records (${done.toLocaleString()} of ${total.toLocaleString()})`;
                  },
                });
                _tParsed = globalThis.performance?.now?.() ?? Date.now();
                _cachedFeatures = features;
              }

              const geojson = {
                type: 'FeatureCollection',
                features,
              };

              const pointFeatures = features.filter(feature => feature.geometry?.type === 'Point');
              const useBulkPoints = shouldUseBulkPoints(pointFeatures, { enabled: bulkPoints, threshold: isCaregapLayer(id) ? 500 : LOCAL_BULK_POINT_THRESHOLD });
              const shapeFeatures = useBulkPoints
                  ? (pointFeatures.length === features.length ? [] : features.filter(feature => feature.geometry?.type !== 'Point'))
                  : [];
              if (useBulkPoints) {
                // Bulk path: one PointPrimitiveCollection for every point;
                // entities only for the LOD-active set (see materializeBulkRecord).
                loaded = new Cesium.CustomDataSource(name);
                loaded.show = false;
                await viewer.dataSources.add(loaded);
                addedToScene = true;
                if (_destroyed) {
                  viewer.dataSources.remove(loaded, true);
                  return;
                }
                // Keep the semantic SVG markers in the batched overview path;
                // previously they were computed below but discarded until a
                // close-up LOD materialized a detail entity.
                const useBulkGlyphs = shouldUseBulkGlyphs(pointFeatures, { id, color });
                const blendOpt = Cesium.BlendOption?.TRANSLUCENT !== undefined
                  ? { blendOption: Cesium.BlendOption.TRANSLUCENT }
                  : {};
                const virtualGlyphs=useBulkGlyphs&&useVisibleBillboards();
                bulk = useBulkGlyphs
                  ? (virtualGlyphs?new VisibleBillboardCollection(blendOpt):new Cesium.BillboardCollection(blendOpt))
                  : new Cesium.PointPrimitiveCollection(blendOpt);
                _count = features.length;
                _stemRecords = [];
                _stemGeometryDirty = true;
                const _bulkCoLocMap = new Map();
                  const _colorCache = new Map();
                  const _imageCache = new Map();
                  const _glyphScale = detailGlyphScale;
                  const _pointScale = new Cesium.NearFarScalar(10_000, 1.1, 8_000_000, 0.45);
                  const _wgs84A2 = 6378137.0 * 6378137.0;
                  const _wgs84B2 = 6356752.314245179 * 6356752.314245179;
                  const _degToRad = Math.PI / 180.0;
                  let _buildSliceStartMs = globalThis.performance?.now?.() ?? Date.now();
                  for (let i = 0; i < pointFeatures.length; i++) {
                    if (i > 0 && i % LOCAL_LOAD_BATCH_SIZE === 0) {
                      _loadProgress = `Building map (${i.toLocaleString()} of ${pointFeatures.length.toLocaleString()})`;
                      const _nowBuildMs = globalThis.performance?.now?.() ?? Date.now();
                      if (_nowBuildMs - _buildSliceStartMs >= 12 || i === LOCAL_LOAD_BATCH_SIZE) {
                        await yieldToMainThread();
                        if (_destroyed) return;
                        _buildSliceStartMs = globalThis.performance?.now?.() ?? Date.now();
                      }
                    }
                    const f = pointFeatures[i];
                    const [lon, lat] = f.geometry.coordinates;
                    const lonNum = +lon;
                    const latNum = +lat;
                    if (!Number.isFinite(lonNum) || !Number.isFinite(latNum)) continue;
                    const rawProps = f.properties || {};
                    // Only identical source coordinates are co-located. Nearby
                    // entrances/facilities must retain their recorded position.
                    const coKey = `${lonNum},${latNum}`;
                    const existingPrimary = _bulkCoLocMap.get(coKey);
                    if (existingPrimary) {
                      if (!Array.isArray(existingPrimary.properties.__coLocatedRecords)) {
                        existingPrimary.properties = { ...existingPrimary.properties, __coLocatedRecords: [] };
                      }
                      existingPrimary.properties.__coLocatedRecords.push(rawProps);
                      continue;
                    }
                    const lonRad = lonNum * _degToRad;
                    const latRad = latNum * _degToRad;
                    const cosLat = Math.cos(latRad);
                    const nx = cosLat * Math.cos(lonRad);
                    const ny = cosLat * Math.sin(lonRad);
                    const nz = Math.sin(latRad);
                    const kx = _wgs84A2 * nx;
                    const ky = _wgs84A2 * ny;
                    const kz = _wgs84B2 * nz;
                    const invGamma = 1.0 / Math.sqrt(nx * kx + ny * ky + nz * kz);
                    const carto = new Cesium.Cartographic(lonRad, latRad, 0);
                    const base = new Cesium.Cartesian3(kx * invGamma, ky * invGamma, kz * invGamma);
                    const properties = rawProps;
                    const recordId = String(f.id ?? i);
                    const index = _stemRecords.length;
                    const markerColor = markerColorFor(properties);
                    let markerImage = _imageCache.get(`${markerColor}|${properties?.hazard || ''}`);
                    if (markerImage === undefined) {
                      markerImage = caregapLayerMarkerImage(id, markerColor, 1, properties);
                      _imageCache.set(`${markerColor}|${properties?.hazard || ''}`, markerImage);
                    }
                    let pointColor = _colorCache.get(markerColor);
                    if (!pointColor) {
                      pointColor = Cesium.Color.fromCssColorString(markerColor);
                      _colorCache.set(markerColor, pointColor);
                    }
                    const bulkMarker = {
                      position: base,
                      ...(virtualGlyphs?{show:false}:{}),
                      disableDepthTestDistance: isCaregapLayer(id) ? Number.POSITIVE_INFINITY : 15_000,
                      id: { __localBulkLayerId: id, index },
                    };
                    if (markerImage) {
                      bulk.add({
                        ...bulkMarker,
                        image: markerImage,
                        width: 52,
                        height: 52,
                        color: Cesium.Color.WHITE,
                        scaleByDistance: _glyphScale,
                      });
                    } else {
                      bulk.add({
                        ...bulkMarker,
                        pixelSize: 4,
                        color: pointColor,
                        outlineColor: Cesium.Color.BLACK,
                        outlineWidth: 0.75,
                        scaleByDistance: _pointScale,
                      });
                    }
                    const priority = labelPriorityFromProperties(properties, id);
                  const stemRecord = {
                    id: recordId,
                    index,
                    markerImage,
                    markerColor,
                    entity: null,
                    properties,
                    carto,
                    base,
                    // Overview markers need only their ground point. Allocate
                    // detail geometry when a record is selected or LOD-visible.
                    tip: null,
                    nextTip: null,
                    stemPositionBuffers: null,
                    stemPositionBufferIndex: 0,
                    groundHeight: 0,
                    groundSampled: false,
                    lastGroundSampleMs: 0,
                    priority,
                    // Only visible/clicked detail records need label copy.
                    // Keep all overview rows without allocating thousands of
                    // unused popup strings during activation.
                    entry: null,
                  };
                  _stemRecords.push(stemRecord);
                  _bulkCoLocMap.set(coKey, stemRecord);
                }
                  for (const rec of _bulkCoLocMap.values()) {
                    const coLen = rec.properties?.__coLocatedRecords?.length || 0;
                    if (coLen > 0) {
                      const updatedImg = caregapLayerMarkerImage(id, rec.markerColor, coLen + 1, rec.properties);
                      if (updatedImg) {
                        rec.markerImage = updatedImg;
                        const prim = bulk.get(rec.index);
                        if (prim && 'image' in prim) prim.image = updatedImg;
                      }
                    }
                  }
                viewer.scene.primitives.add(bulk);
                _bulkPoints = bulk;
                // Dense glyph layers: one golden badge per grid cell when zoomed
                // out, instead of tens of thousands of overlapping icons.
                dropClusters();
                if (virtualGlyphs && _stemRecords.length >= CLUSTER_MIN_RECORDS && useMarkerClusters()) {
                  _clusters = createMarkerClusters({
                    viewer, layerId: id, color, records: _stemRecords,
                    singleImage: (record) => overviewImageFor(record, false),
                    clusterArt: (record) => clusterArtFor(record),
                    canClick: () => _enabled && isPointerFree(),
                  });
                }
              }
              if (!useBulkPoints || shapeFeatures.length) {
              // Natively parse into entities and use it as our _dataSource
              const parsed = await Cesium.GeoJsonDataSource.load(useBulkPoints ? { type: 'FeatureCollection', features: shapeFeatures } : geojson, {
                clampToGround: true,
                stroke: baseColor,
                fill: baseColor.withAlpha(0.3),
                strokeWidth: 2,
                markerSize: 8,
                markerColor: baseColor,
              });

                if (_destroyed) {
                  parsed?.entities?.removeAll?.();
                  return;
                }
              if (useBulkPoints) {
                loaded.entities.suspendEvents();
                try { for (const entity of [...parsed.entities.values]) loaded.entities.add(entity); }
                finally { loaded.entities.resumeEvents(); parsed.entities.removeAll(); }
              } else loaded = parsed;

              if (_destroyed) return;
              loaded.name = name;
              loaded.show = false;
              // Cesium's DataSourceCollection.add() returns a promise and only
              // inserts on a later microtask. Without this await, a throw during
              // post-processing would roll back a source the scene had not
              // accepted yet â€” and Cesium would then insert the "removed" source
              // anyway, leaving an orphan the retry would double up on. Awaiting
              // also routes an add() rejection into the error path below instead
              // of leaving it uncaught with healthy-looking stats.
              if (!useBulkPoints) {
                await viewer.dataSources.add(loaded);
                addedToScene = true;
              }
              if (_destroyed) {
                viewer.dataSources.remove(loaded, true);
                return;
              }

              // Convert parsed points into 3D stems or style polygons
              const entities = loaded.entities.values;
              if (!useBulkPoints) {
                _count = entities.length;
                _stemRecords = [];
              }
              _stemGeometryDirty = true;

              for (let i = 0; i < entities.length; i++) {
                const feature = entities[i];
                feature.__localLayerId = id; // Tag it so our click handler knows it belongs to this layer

                let pos = feature.position?.getValue(Cesium.JulianDate.now());

                if (!pos) {
                  // It's a polygon or line
                  if (feature.polygon) {
                    feature.polygon.outline = true;
                    feature.polygon.outlineColor = baseColor;

                    // Calculate center point for the stem
                    const hierarchy = feature.polygon.hierarchy?.getValue(
                      Cesium.JulianDate.now(),
                    );
                    if (
                      hierarchy &&
                      hierarchy.positions &&
                      hierarchy.positions.length > 0
                    ) {
                      pos = Cesium.BoundingSphere.fromPoints(
                        hierarchy.positions,
                      ).center;
                    }
                  }
                }

                if (!pos) continue;

                const carto = Cesium.Cartographic.fromCartesian(pos);
                const groundHeight = 0; // Ellipsoid surface until a scene sample lands
                const tipHeight = 2000; // Initial Stem height

                const base = Cesium.Cartesian3.fromRadians(
                  carto.longitude,
                  carto.latitude,
                  groundHeight,
                );
                const tip = Cesium.Cartesian3.fromRadians(
                  carto.longitude,
                  carto.latitude,
                  tipHeight,
                );
                const properties = propertyObject(feature);
                const recordId = String(feature.id ?? i);
                const markerColor = markerColorFor(properties);
                const markerImage = caregapLayerMarkerImage(id, markerColor, 1, properties);
                const pointColor = Cesium.Color.fromCssColorString(markerColor);

                // Store references for bounded stem scaling and native picking.
                feature.__localBaseCarto = carto;
                feature.__localBaseCartesian = base;
                registerEntityContext(feature, {
                  id: `${id}:${recordId}`,
                  layerId: id,
                  layerName: name,
                  source,
                  dataSource: loaded,
                  label: featureLabelFromProperties(properties, id),
                  properties,
                  latitude: Number(
                    Cesium.Math.toDegrees(carto.latitude).toFixed(6),
                  ),
                  longitude: Number(
                    Cesium.Math.toDegrees(carto.longitude).toFixed(6),
                  ),
                });

                // Constant properties are refreshed on the existing 450 ms source
                // cadence. Cesium no longer evaluates 2-3 callbacks per entity on
                // every frame, while the point/stem pick surface stays native.
                feature.position = tip;
                const stemPositionBuffers = [
                  [base, tip],
                  [base, tip],
                ];
                feature.polyline = new Cesium.PolylineGraphics({
                  positions: stemPositionBuffers[0],
                  width: 1.4,
                  material: new Cesium.ColorMaterialProperty(pointColor.withAlpha(0.32)),
                });
                feature.point = new Cesium.PointGraphics({
                  pixelSize: 10,
                  color: pointColor,
                  outlineColor: Cesium.Color.BLACK,
                  outlineWidth: 2,
                  // Never depth-cull the anchor against the photoreal mesh â€”
                  // globe-horizon culling is handled by the pre-render occluder.
                  disableDepthTestDistance: 15_000,
                });
                if (markerImage) {
                  feature.billboard = new Cesium.BillboardGraphics({
                    image: markerImage,
                    width: 52, height: 52, scaleByDistance: new Cesium.NearFarScalar(500, 1.18, 6_000_000, 0.75),
                    disableDepthTestDistance: Number.POSITIVE_INFINITY,
                  });
                  feature.point.show = false;
                }

                const priority = labelPriorityFromProperties(properties, id);
                const entry = labels
                  ? createLocalInfrastructureOverlayEntry({
                      id: recordId,
                      layerId: id,
                      position: tip,
                      properties,
                      priority,
                      accent: markerColor,
                    })
                  : null;
                if (entry) _overlayEntryCount += 1;
                _stemRecords.push({
                  id: recordId,
                  entity: feature,
                  markerImage,
                  markerColor,
                  carto,
                  base,
                  tip,
                  nextTip: Cesium.Cartesian3.clone(tip),
                  stemPositionBuffers,
                  stemPositionBufferIndex: 0,
                  groundHeight,
                  groundSampled: false,
                  lastGroundSampleMs: 0,
                  priority,
                  entry,
                });
              }
              } // end entity (non-bulk) path
              {
                const _tEnd = globalThis.performance?.now?.() ?? Date.now();
                console.info(`[local-geojson] ${id} ready in ${Math.round(_tEnd - _t0)}ms (fetch ${Math.round(_tFetched - _t0)}, parse ${Math.round(_tParsed - _tFetched)}, build ${Math.round(_tEnd - _tParsed)}; ${_count} features${_bulkPoints ? ', bulk' : ''})`);
              }
              // Setup finished â€” publish it.
              _dataSource = loaded;
              _lastUpdate = Date.now();
              _loadProgress = null;
            } catch (e) {
              // The dataset ships with the build, so this is a broken install,
              // not a blip â€” it has to reach the chip, not just the console.
              if (!_destroyed) _error = localDatasetError(e);
              _loadProgress = null;
              // Roll the partial build back so a later enable() retries from
              // scratch instead of inheriting a half-populated source. Only the
              // post-add window has something in the scene to remove: a failure
              // before (or inside) add() never reached the collection, and
              // removing then would race Cesium's pending insert.
              if (addedToScene) {
                try {
                  viewer?.dataSources?.remove(loaded, true);
                } catch {
                  /* already gone */
                }
              }
              if (bulk) {
                try {
                  viewer?.scene?.primitives?.remove(bulk);
                } catch {
                  /* already gone */
                }
                if (_bulkPoints === bulk) { _bulkPoints = null; dropClusters(); }
              }
              if (_destroyed) return;
              removeEntityContextsForLayer(id);
              _count = 0;
              _stemRecords = [];
              console.error(`Failed to load ${id}:`, e);
            } finally {
              // Cancellation can arrive at a build yield or while shapes parse,
              // before the local source is published to _dataSource. Own that
              // partial source here too, so destroy never leaves an orphan.
              if (_destroyed) {
                if (addedToScene) {
                  try { viewer?.dataSources?.remove(loaded, true); } catch { /* already gone */ }
                }
                if (bulk && !bulk.isDestroyed?.()) {
                  try {
                    const removed = viewer?.scene?.primitives?.remove(bulk);
                    if (!removed && !bulk.isDestroyed?.()) bulk.destroy?.();
                  } catch { /* viewer already destroyed */ }
                }
                if (_bulkPoints === bulk) { _bulkPoints = null; dropClusters(); }
                _stemRecords = [];
                  removeEntityContextsForLayer(id);
                  _count = 0;
                _builtBulkRecords.clear();
                _loadProgress = null;
              }
            }

            if (_destroyed) return;
            // 2. Install native global click handler
            if (!_clickHandler) {
              _clickHandler = screenSpaceEventHandlerFactory(
                viewer.scene.canvas,
              );
              _clickHandler.setInputAction((click) => {
                // A tool owns the pointer (src/data/inputOwnership.js).
                if (!isPointerFree()) return;
                if (!_enabled) return;
                const picked = viewer.scene.pick(click.position);

                const bulkRecord =
                  picked?.id?.__localBulkLayerId === id
                    ? _stemRecords[picked.id.index]
                    : null;
                const pickedEntity = bulkRecord
                  ? materializeBulkRecord(bulkRecord)
                  : picked?.id;
                if (pickedEntity && pickedEntity.__localLayerId === id) {
                  const entity = pickedEntity;
                  if (SITE_PANEL_LAYERS.has(id)) levelHealthSelectionCamera(viewer.camera);
                  if (bulkRecord) {
                    entity.show = true;
                    const point = _bulkPoints?.get(bulkRecord.index);
                    if (point) point.show = false;
                  }
                  viewer.selectedEntity = entity;
                  selectEntityContext(entity);
                  if (bulkRecord) publishSelectedHealthOverlay(bulkRecord);
                  else {
                    const base = entity.__localBaseCartesian || entity.position?.getValue?.(Cesium.JulianDate.now());
                    if (base) {
                      publishSelectedHealthOverlay({
                        id: entity.__gevContextId || entity.id,
                        properties: propertyObject(entity),
                        entity,
                        base,
                        tip: entity.position?.getValue?.(Cesium.JulianDate.now()),
                      });
                    }
                  }

                  // Selection opens the record while preserving the operator's
                  // current view. Camera focus is an explicit navigation action.
                } else if (SITE_PANEL_LAYERS.has(id)) {
                  _selectedOverlayPublisher.publish([]);
                }
              }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
            }
          })();
        try {
          await _loadPromise;
        } finally {
          _loadPromise = null;
          _loadController = null;
        }
      }

      if (_destroyed) return;
      if (_enabled && _count > 0 && osmDerived) showOsmCredit?.(viewer, id);
      // 3. Add an incredibly fast pre-render occluder to hide points behind the globe
      if (_enabled && !_preRenderRemover) {
        _preRenderRemover = viewer.scene.preRender.addEventListener(() => {
          if (!_enabled || !_dataSource) return;
          // Clustered (zoomed out): the badges replace the per-record walk.
          if (_clusters) {
            if (_clusters.update(viewer.camera.positionCartographic?.height)) {
              if (!_clusterHidBulk) {
                _clusterHidBulk = true;
                for (const record of _stemRecords) {
                  if (record.index != null) {
                    const pt = _bulkPoints?.get(record.index);
                    if (pt?.show) pt.show = false;
                  }
                  record.__overviewCellVisible = false;
                  if (record.entity?.show && record.entity !== viewer.selectedEntity) record.entity.show = false;
                }
                _overlayPublisher.publish([]);
              }
              return;
            }
            if (_clusterHidBulk) {
              // Back to individual icons: recompute the detail selection now.
              // The badges had switched the bulk glyphs off; without this the
              // layer comes back at close range with no icons at all (the
              // sub-55 km hand-back cliff). Records owned by the LOD pass keep
              // their state so an entity and its bulk glyph never double up.
              _clusterHidBulk = false;
              if (_bulkPoints) {
                for (const rec of _stemRecords) {
                  if (rec.index == null || _activeLodIds.has(rec.id)) continue;
                  const pt = _bulkPoints.get(rec.index);
                  if (pt && !pt.show) pt.show = true;
                  rec.__overviewCellVisible = true;
                }
              }
              _stemGeometryDirty = true;
              _lastVisibilityUpdate = Number.NEGATIVE_INFINITY;
            }
          }
          const now = performance.now();
          if (now - _lastVisibilityUpdate < VISIBILITY_UPDATE_MS) return;
          _lastVisibilityUpdate = now;

          const cameraPos = viewer.camera.positionWC;
          if (!cameraPos) return;

          // --- Globe-LOD motion fallback. ---
          // `_stemGeometryDirty` is otherwise raised only by moveEnd, which a
          // tracked-entity follow, Cockpit, route flight, or continuous orbit
          // never emits. Left alone the selection stays pinned to the region
          // the camera left: the walk below hides those records one by one as
          // they pass behind the globe and admits nothing newly visible, so
          // the layer bleeds down to sparse-or-empty until motion stops.
          // Bounded: rate-limited to a probe window, and only when the camera
          // has actually travelled since the last selection.
          if (!_stemGeometryDirty && _lodComputed && _stemRecords.length > 0) {
            const probe = shouldRecomputeInfraLod({
              nowMs: now,
              lastProbeMs: _lastLodProbeMs,
              movedSqM: Cesium.Cartesian3.distanceSquared(
                cameraPos,
                _lastLodCameraPos,
              ),
              cameraHeightM: viewer.camera.positionCartographic?.height,
            });
            _lastLodProbeMs = probe.lastProbeMs;
            // Re-selecting demands fresh stem geometry: a record admitted
            // mid-motion has never had its tip sized for this camera.
            if (probe.recompute) _stemGeometryDirty = true;
          }

          const viewVolume=viewer.scene.mode===Cesium.SceneMode.SCENE3D?cameraViewVolume(viewer.camera):null;
          const occluder = new Cesium.EllipsoidalOccluder(
            Cesium.Ellipsoid.WGS84,
            cameraPos,
          );
          const visibleOverlayRecords = [];
          const refreshStemGeometry = _stemGeometryDirty;

          // A scene that cannot sample heights can never ground a record, so it
          // must never arm a retry (the arm would re-arm on every requested
          // frame, forever) and must not spend ANY per-record work trying.
          // Read once per walk, not per record.
          const canSampleGround = !_bulkPoints && !isCaregapLayer(id) && viewer.scene.sampleHeightSupported === true;
          // Capability can arrive late (WebGL context restore, a tileset that
          // finally supports sampling). A parked camera has no moveEnd to
          // re-open a spent budget, so the falseâ†’true edge does it.
          if (canSampleGround && _lastGroundSampleCapability === false)
            _groundRetryArms = 0;
          _lastGroundSampleCapability = canSampleGround;
          let groundRetryPending = false;
          let groundSampleProgress = false;

          // --- Globe-LOD: recompute the active-stem set on camera moves. ---
          // `_stemGeometryDirty` is set by moveEnd, the first enable, and the
          // motion fallback above â€” exactly when the camera-height budget and
          // per-record distances can have changed. Without this, all local
          // infrastructure features run stem trig + Cesium property writes on
          // every move; with it, only the ~80 (global) to ~420 (regional)
          // budgeted records do.
          // The occluder test is the same cheap dot product used below.
          if (refreshStemGeometry && _stemRecords.length > 0) {
            const phaseNow = () => globalThis.performance?.now?.() ?? Date.now();
            const lodStartMs = phaseNow();
            const cameraHeightM = viewer.camera.positionCartographic?.height;
            const candidates = [];
            const maxLocalRadiusM = Number.isFinite(cameraHeightM) && cameraHeightM >= 0 && cameraHeightM < 400_000
                ? Math.max(250_000, cameraHeightM * 4)
                : Number.POSITIVE_INFINITY;
              const overviewCellRad = _bulkPoints && Number.isFinite(cameraHeightM) && cameraHeightM > 450_000
                ? Math.min(0.065, Math.max(0.008, (cameraHeightM / 6_371_000) * 0.042))
                : 0;
              const seenOverviewCells = overviewCellRad > 0 ? new Set() : null;
                for (let i = 0; i < _stemRecords.length; i++) {
                  const record = _stemRecords[i];
                  if(record.index!=null&&!pointInView(viewVolume,record.base)){
                    const marker=_bulkPoints?.get(record.index);
                    if(marker?.show)marker.show=false;
                    record.__overviewCellVisible=false;
                    if(record.entity?.show)record.entity.show=false;
                    continue;
                  }
                  syncMarkerRepresentation(record, cameraHeightM);
                  const distanceM = Cesium.Cartesian3.distance(cameraPos, record.base);
                  const inLocalRadius = distanceM <= maxLocalRadiusM;
                  if (!inLocalRadius) {
                    if (record.index != null) {
                      const pt = _bulkPoints?.get(record.index);
                      if (pt && pt.show) pt.show = false;
                    }
                    continue;
                  }
                  if (record.index != null) {
                    const pt = _bulkPoints?.get(record.index);
                    if (pt) {
                      // Never draw the bulk glyph while the per-record entity is
                      // already shown: two billboards at one coordinate stacked
                      // their icons and count pills on top of each other.
                      let showBulk = occluder.isPointVisible(record.base) && record.entity?.show !== true;
                      if (seenOverviewCells && record.carto) {
                        if (!occluder.isPointVisible(record.base)) {
                          showBulk = false;
                        } else {
                          const cellKey = `${Math.round(record.carto.latitude / overviewCellRad)}:${Math.round(record.carto.longitude / overviewCellRad)}`;
                          if (seenOverviewCells.has(cellKey)) showBulk = false;
                          else seenOverviewCells.add(cellKey);
                        }
                      }
                      record.__overviewCellVisible = showBulk;
                        if (!_activeLodIds.has(record.id) && pt.show !== showBulk) pt.show = showBulk;
                    }
                  }
                  const maxCandM = _bulkPoints && Number.isFinite(cameraHeightM) && cameraHeightM > 450_000 ? -1 : (_bulkPoints && Number.isFinite(cameraHeightM) && cameraHeightM >= 0 && cameraHeightM < 200_000) ? Math.max(25_000, cameraHeightM * 2.5) : maxLocalRadiusM;
                  if (distanceM > maxCandM || !occluder.isPointVisible(record.base)) continue;
                candidates.push({
                  id: record.id,
                  priority: record.priority,
                  distanceM,
                  inView: true,
                });
              }
              const candidateScanEndMs = phaseNow();
              const selection = selectInfraLod(candidates, {
                cameraHeightM,
                incumbentIds: _activeLodIds,
              });
              const selectionEndMs = phaseNow();
              const grace = applyInfraEvictionGrace({
                selectedIds: selection.activeIds,
                builtIds: [..._activeLodIds],
                graceState: _lodGraceState,
                nowMs: now,
                activeLimit: selection.budget.activeLimit,
              });
              _activeLodIds = new Set(grace.keepIds);
              evictBulkDetails(viewer);
              const priorActive = _lodComputed ? _activeStemRecords : _stemRecords;
              for (const record of priorActive) {
                if (!_activeLodIds.has(record.id)) {
                  if (record.entity?.show) record.entity.show = false;
                  if (record.markerImage && record.index != null) {
                    const point = _bulkPoints?.get(record.index);
                    if (point) {
                      point.show = pointInView(viewVolume,record.base) && occluder.isPointVisible(record.base) && Cesium.Cartesian3.distance(cameraPos, record.base) <= maxLocalRadiusM;
                    }
                  }
                }
              }
              _activeStemRecords = [];
              for (const record of _stemRecords) {
                if (_activeLodIds.has(record.id)) {
                  _activeStemRecords.push(record);
                  // The LOD set draws through its per-record entity. Nothing
                  // ever turned that entity back on after the cluster phase
                  // switched it off, so the bulk glyph was hidden and the
                  // entity stayed invisible: at close range the whole layer
                  // went blank (the sub-55 km hand-back cliff).
                  if (record.entity && record.entity.show !== true) record.entity.show = true;
                  if (record.markerImage && record.index != null) {
                    const point = _bulkPoints?.get(record.index);
                    if (point) point.show = false;
                  }
                }
              }
              _lodGraceState = grace.graceState;
            _lastLodBudgetLimit = selection.budget.activeLimit;
            _lodComputed = true;
            const lodEndMs = phaseNow();
            _lastLodPhaseTimesMs = {
              candidateScan: Math.max(0, candidateScanEndMs - lodStartMs),
              selection: Math.max(0, selectionEndMs - candidateScanEndMs),
              publish: Math.max(0, lodEndMs - selectionEndMs),
              total: Math.max(0, lodEndMs - lodStartMs),
            };
            // Adopt this pass as the motion-fallback reference. Travel is
            // measured from the last SELECTION, never the previous walk, so
            // jitter around a parked camera never accumulates into a
            // recompute while genuine slow travel eventually does.
            Cesium.Cartesian3.clone(cameraPos, _lastLodCameraPos);
            _lastLodProbeMs = now;
          }

          _lastVisibilityWalkRecordCount = _activeStemRecords.length;
          const walkCamH = viewer.camera.positionCartographic?.height;
          const maxDetailRangeM = Number.isFinite(walkCamH) && walkCamH >= 0 && walkCamH < 400_000
            ? Math.max(250_000, walkCamH * 5)
            : Number.POSITIVE_INFINITY;
          for (const record of _activeStemRecords) {
            syncMarkerRepresentation(record, walkCamH);
            const inRange = maxDetailRangeM === Number.POSITIVE_INFINITY ||
              Cesium.Cartesian3.distance(cameraPos, record.base) <= maxDetailRangeM;
            const inView=pointInView(viewVolume,record.base);
            const isVisible = inRange && inView && occluder.isPointVisible(record.base);
            if (!record.entity && isVisible) materializeBulkRecord(record);
            if (record.entity && record.entity.show !== isVisible)
              record.entity.show = isVisible;
            if ((!inRange||!inView) && record.markerImage && record.index != null) {
              const point = _bulkPoints?.get(record.index);
              if (point && point.show) point.show = false;
            }

            // Records outside this cached globe-LOD cohort carry no visible
            // stem. They are hidden when evicted above and skip this periodic
            // pass entirely; selection admits them again after camera motion.

            const wasGroundSampled = record.groundSampled;
            const terrainFloorChanged = refreshLocalTerrainFloor(
              viewer,
              record,
            );
            if (refreshStemGeometry || terrainFloorChanged) {
              updateLocalStemGeometry(viewer, record, now);
            } else if (
              canSampleGround &&
              !record.groundSampled &&
              now - record.lastGroundSampleMs >= GROUND_SAMPLE_RETRY_MS
            ) {
              // Capability first: without it the distance below is pure waste,
              // once per ungrounded record per walk, forever.
              const distance = Cesium.Cartesian3.distance(
                viewer.camera.positionWC,
                record.base,
              );
              if (
                distance < GROUND_SAMPLE_MAX_DISTANCE_M &&
                sampleLocalGroundHeight(viewer, record, now)
              ) {
                updateLocalStemGeometry(viewer, record, now, distance);
              }
            }
            if (!wasGroundSampled && record.groundSampled)
              groundSampleProgress = true;
            // Still unsampled AND close enough for a retry to succeed: this
            // layer has no hold and no periodic update, so under the idle
            // governor the retry's preRender never arrives on a parked camera
            // and the stem stays at ellipsoid height (buried/floating) until
            // the user happens to move. Schedule the frame the retry needs.
            // Gated on a sampleable scene and in-range records only, so a far
            // camera (or a keyless scene) stays fully idle; the distance is
            // only computed for still-unsampled stems.
            if (
              canSampleGround &&
              !record.groundSampled &&
              !groundRetryPending &&
              Cesium.Cartesian3.distance(
                viewer.camera.positionWC,
                record.base,
              ) < GROUND_SAMPLE_MAX_DISTANCE_M
            ) {
              groundRetryPending = true;
            }
            if (isVisible && record.entry && (!viewer.selectedEntity || record.entity !== viewer.selectedEntity)) visibleOverlayRecords.push(record);
          }
          _stemGeometryDirty = false;
          // Tiles ARE streaming in: real progress re-opens the give-up budget
          // so the records still waiting get their own bounded run of retries.
          if (groundSampleProgress) _groundRetryArms = 0;
          if (groundRetryPending) scheduleGroundRetryRender(viewer);

          const canvas = viewer.scene.canvas;
          const cohort = selectLocalInfrastructureOverlayCohort(
            visibleOverlayRecords,
            {
              maxEntries: labelMax,
              gridPx: labelGridPx,
              width: canvas.clientWidth || canvas.width || 0,
              height: canvas.clientHeight || canvas.height || 0,
              cohortLimit: LOCAL_OVERLAY_COHORT_LIMIT,
              project: (record) => projectToWindow(viewer.scene, record.tip),
            },
          );
          _overlayPublisher.publish(cohort);
        });
      }
      if (_enabled && !_cameraMoveEndRemover) {
        _cameraMoveEndRemover = viewer.camera.moveEnd.addEventListener(() => {
          if (!_enabled) return;
          _stemGeometryDirty = true;
          _lastVisibilityUpdate = Number.NEGATIVE_INFINITY;
          // Real camera motion is a fresh situation (new tiles, new distances)
          // and its frames are free, so it re-opens the retry budget that a
          // parked camera may have spent.
          _groundRetryArms = 0;
          viewer.scene.requestRender?.();
        });
      }

      // Honor a disable() that landed while we were awaiting the fetch/parse:
      // disable() runs before _dataSource exists, so its release is a no-op â€”
      // release the finished build here instead of parking it hidden in the
      // scene (the parsed features stay cached for the next enable).
      if (!_enabled) {
        releaseDataSource(viewer);
        return;
      }
      if (_dataSource) _dataSource.show = true;
      viewer.scene.requestRender?.();
    },

    disable: disableLayer,

    destroy: (viewer) => {
      if (_destroyed) return;
      _destroyed = true;
      _loadController?.abort();
      // Defensively disable first so listeners and selection state are
      // torn down even if destroy is called while the layer is enabled.
      disableLayer(viewer);
      removeEntityContextsForLayer(id);
      if (_clickHandler) {
        _clickHandler.destroy();
        _clickHandler = null;
      }
      if (_dataSource && viewer) {
        viewer.dataSources.remove(_dataSource, true);
      }
      _overlayPublisher.destroy();
      _selectedOverlayPublisher.destroy();
      _dataSource = null;
      _cachedFeatures = null;
      _stemRecords = [];
      _count = 0;
      _lastUpdate = null;
      _error = null;
    },
  };
}

function compareLocalOverlayRecords(a, b) {
  return b.priority - a.priority || String(a.id).localeCompare(String(b.id));
}

function insertLocalCellContender(contenders, record) {
  let index = 0;
  while (
    index < contenders.length &&
    compareLocalOverlayRecords(contenders[index], record) <= 0
  ) {
    index++;
  }
  contenders.splice(index, 0, record);
  if (contenders.length > LOCAL_OVERLAY_CELL_SURPLUS)
    contenders.length = LOCAL_OVERLAY_CELL_SURPLUS;
}

function refreshLocalTerrainFloor(viewer, record) {
  const globe = viewer.scene.globe;
  if (!record.groundSampled || !globe?.show || globe.tilesLoaded === false)
    return false;
  if (
    Cesium.Cartesian3.distance(viewer.camera.positionWC, record.base) >=
    GROUND_SAMPLE_MAX_DISTANCE_M
  )
    return false;
  // Camera motion can refine terrain after the first successful depth sample.
  // Reuse the loaded mesh on existing bounded walks; never arm a timer or do
  // another GPU readback just to maintain this floor. Keep roof elevations.
  const height = globe.getHeight?.(record.carto);
  if (
    !Number.isFinite(height) ||
    Math.abs(height) > GROUND_SAMPLE_MAX_ABS_HEIGHT_M ||
    height <= record.groundHeight
  )
    return false;
  setLocalGroundHeight(record, height);
  return true;
}

function sampleLocalGroundHeight(viewer, record, now) {
  if (record.index != null || record.groundSampled || !viewer.scene.sampleHeightSupported) return false;
  if (now - record.lastGroundSampleMs < GROUND_SAMPLE_RETRY_MS) return false;
  record.lastGroundSampleMs = now;
  const globe = viewer.scene.globe;
  if (globe?.show && globe.tilesLoaded === false) return false;
  let sampled;
  try {
    sampled = viewer.scene.sampleHeight(
      record.carto,
      record.entity ? [record.entity] : [],
    );
  } catch {
    return false; // tiles not ready; retry on a later bounded update
  }
  if (
    !Number.isFinite(sampled) ||
    Math.abs(sampled) > GROUND_SAMPLE_MAX_ABS_HEIGHT_M
  )
    return false;
  // A coarse scene-depth sample can lie below the terrain already loaded by
  // the visible globe. Keep that terrain as a floor while allowing roofs and
  // valid below-sea-level elevations. Photoreal scenes hide the globe, so its
  // inactive terrain must not constrain their geometry.
  const terrainHeight = globe?.show
    ? globe.getHeight?.(record.carto)
    : undefined;
  if (
    Number.isFinite(terrainHeight) &&
    Math.abs(terrainHeight) <= GROUND_SAMPLE_MAX_ABS_HEIGHT_M
  ) {
    sampled = Math.max(sampled, terrainHeight);
  }
  record.groundSampled = true;
  setLocalGroundHeight(record, sampled);
  return true;
}

function setLocalGroundHeight(record, height) {
  record.groundHeight = height;
  Cesium.Cartesian3.fromRadians(
    record.carto.longitude,
    record.carto.latitude,
    record.groundHeight,
    Cesium.Ellipsoid.WGS84,
    record.base,
  );
  if (record.entity) record.entity.__localBaseCartesian = record.base;
}

function updateLocalStemGeometry(viewer, record, now, knownDistance = null) {
  ensureLocalStemGeometry(record);
  const distance = Number.isFinite(knownDistance)
    ? knownDistance
    : Cesium.Cartesian3.distance(viewer.camera.positionWC, record.base);
  if (distance < GROUND_SAMPLE_MAX_DISTANCE_M)
    sampleLocalGroundHeight(viewer, record, now);
  // Keep the intended screen-size scaling in close-up views too. A 5 km
  // minimum made a marker hundreds of metres tall beside a nearby building.
  const effectiveDistance = Math.max(distance, 1);
  const canvasHeight = viewer.scene.canvas.clientHeight || 1080;
  const fov = viewer.camera.frustum.fov || Math.PI / 3;
  const targetPx = isCaregapLayer(record.entity?.__localLayerId || '')
    ? (distance < 3_000 ? 14 : 26)
    : 65;
  const fovFactor = 2 * Math.tan(fov / 2) * (targetPx / canvasHeight);
  const tipHeight = record.groundHeight + effectiveDistance * fovFactor;
  Cesium.Cartesian3.fromRadians(
    record.carto.longitude,
    record.carto.latitude,
    tipHeight,
    Cesium.Ellipsoid.WGS84,
    record.nextTip,
  );
  if (
    Cesium.Cartesian3.distanceSquared(record.tip, record.nextTip) <=
    LOCAL_STEM_TIP_EPSILON_SQ
  ) {
    return false;
  }
  Cesium.Cartesian3.clone(record.nextTip, record.tip);
  record.stemPositionBufferIndex = 1 - record.stemPositionBufferIndex;
  const stemPositions =
    record.stemPositionBuffers[record.stemPositionBufferIndex];
  stemPositions[0] = record.base;
  stemPositions[1] = record.tip;
  if (record.entity) {
    record.entity.position.setValue(record.tip);
    record.entity.polyline.positions.setValue(stemPositions);
  }
  return true;
}

function ensureLocalStemGeometry(record) {
  if (record.tip) return;
  record.tip = Cesium.Cartesian3.fromRadians(record.carto.longitude, record.carto.latitude, record.groundHeight + 2000);
  record.nextTip = Cesium.Cartesian3.clone(record.tip);
  record.stemPositionBuffers = [[record.base, record.tip], [record.base, record.tip]];
}

function featureLabelFromProperties(props, layerId) {
  const tags = props.tags || {};

  const candidates = [
    props.name,
    props.name_en,
    tags.name,
    tags['name:en'],
    tags.official_name,
    tags.operator,
    tags['operator:short'],
    props.operator,
    props.output ? `${layerTitle(layerId)} ${props.output}` : '',
    props.osm_id ? `${layerTitle(layerId)} ${props.osm_id}` : '',
  ];

  const text = candidates.map(cleanLabel).find(Boolean);
  return clampLabel(text || layerTitle(layerId));
}

function labelPriorityFromProperties(props, layerId) {
  const tags = props.tags || {};

  let score = 0;
  if (cleanLabel(props.name) || cleanLabel(tags.name)) score += 1000;
  if (cleanLabel(tags['name:en'])) score += 700;
  if (cleanLabel(tags.operator) || cleanLabel(props.operator)) score += 180;
  if (props.output || tags['plant:output:electricity']) score += 120;
  if (layerId === 'local-dams') score += 80;
  if (layerId === 'local-datacenters') score += 60;
  return score;
}

function propertyObject(entity) {
  const source = entity?.properties;
  const raw =
    typeof source?.getValue === 'function'
      ? source.getValue(Cesium.JulianDate.now())
      : source || {};
  return unwrapProperties(raw);
}

function unwrapProperties(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(unwrapProperties);
  const out = {};
  for (const [key, entry] of Object.entries(value)) {
    out[key] =
      entry && typeof entry.getValue === 'function'
        ? unwrapProperties(entry.getValue(Cesium.JulianDate.now()))
        : unwrapProperties(entry);
  }
  return out;
}

function cleanLabel(value) {
  const text = String(value || '').trim();
  if (!text || text === 'undefined' || text === 'null') return '';
  return text;
}

function firstClean(values) {
  return values.map(cleanLabel).find(Boolean) || '';
}

function clampLabel(value) {
  const text = cleanLabel(value);
  return text.length > 34 ? `${text.slice(0, 31)}...` : text;
}

function clampCardLine(value) {
  const text = cleanLabel(value);
  return text.length > 48 ? `${text.slice(0, 45)}...` : text;
}

function clampHealthEvidenceLine(value) {
  const text = cleanLabel(value);
  return text.length > 104 ? `${text.slice(0, 101)}...` : text;
}

export { mapAnalystRecord };
