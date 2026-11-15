/**
 * Per-record "Sources" strip.
 *
 * When a record is selected (any layer that publishes `gev:entity-selected`
 * through the context store, or a plain Cesium entity selection such as an
 * earthquake), show a small HTML strip of links built ONLY from that record's
 * own fields:
 *   - OpenStreetMap page   from an `id`/`facility_id` like "node/123", or
 *                          `osm_id` + `osm_type`
 *   - Healthsites.io page  for records from the Healthsites export (they carry
 *                          healthsites_uuid); route #!/locality/<type>/<id>
 *   - Website              from the `website` / `contact:website` / `url` tag
 *   - USGS event page      from an earthquake's `usgsId`
 *   - NASA FIRMS map       centred on the fire's coordinates
 *   - NHC advisory         from `advisoryUrl` when a record carries one
 *   - GDACS / ReliefWeb    only when the record carries such a URL
 *   - Google Maps          by the record's coordinates
 * Nothing is guessed: a link appears only when its field exists.
 */
import * as Cesium from 'cesium';

const STRIP_ID = 'gev-source-strip';
const OSM_TYPES = new Set(['node', 'way', 'relation']);
const HEALTH_LAYERS = new Set(['local-hospitals', 'local-caregap-fac-netctx']);

const clean = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  return s === 'None' || s === 'null' || s === 'undefined' ? '' : s;
};

function unwrap(props) {
  if (!props) return {};
  if (typeof props.getValue === 'function') {
    try { return props.getValue(Cesium.JulianDate.now()) || {}; } catch { return {}; }
  }
  return props;
}

function parseTags(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  // Some bundled OSM layers store tags as a Python-repr string.
  const out = {};
  const re = /'([^'\\]+)':\s*'((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(String(raw)))) out[m[1]] = m[2];
  return out;
}

function safeHttpUrl(value) {
  const s = clean(value);
  if (!s) return '';
  const withScheme = /^https?:\/\//i.test(s) ? s : /^www\./i.test(s) ? `https://${s}` : '';
  if (!withScheme) return '';
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (u.username || u.password) return '';
    return u.href;
  } catch {
    return '';
  }
}

function osmRef(props) {
  for (const key of ['id', 'facility_id', '@id', 'osm']) {
    const m = /^(node|way|relation)\/(\d+)$/.exec(clean(props[key]));
    if (m) return { type: m[1], id: m[2] };
  }
  const type = clean(props.osm_type).toLowerCase();
  const id = clean(props.osm_id);
  if (OSM_TYPES.has(type) && /^\d+$/.test(id)) return { type, id };
  return null;
}

function coordsOf(record, entity) {
  let lat = Number(record?.latitude);
  let lon = Number(record?.longitude);
  if ((!Number.isFinite(lat) || !Number.isFinite(lon)) && entity?.position?.getValue) {
    const p = entity.position.getValue(Cesium.JulianDate.now());
    if (p) {
      const c = Cesium.Cartographic.fromCartesian(p);
      if (c) { lat = Cesium.Math.toDegrees(c.latitude); lon = Cesium.Math.toDegrees(c.longitude); }
    }
  }
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

/** Build the links for one record. Exported for tests. */
export function buildSourceLinks({ layerId = '', entityId = '', properties = {}, lat, lon } = {}) {
  const props = unwrap(properties);
  const tags = parseTags(props.tags);
  const field = (...keys) => {
    for (const k of keys) {
      const v = clean(tags[k] ?? props[k]);
      if (v) return v;
    }
    return '';
  };
  const links = [];
  const add = (label, href, note) => {
    if (href && !links.some((l) => l.href === href)) links.push({ label, href, note });
  };

  const osm = osmRef(props);
  if (osm) {
    add('OpenStreetMap', `https://www.openstreetmap.org/${osm.type}/${osm.id}`, `${osm.type} ${osm.id}`);
    // Only records that came from the Healthsites export carry its uuid, so the
    // facility is known to exist there.
    if (HEALTH_LAYERS.has(layerId) && clean(props.healthsites_uuid)) {
      add('Healthsites.io', `https://healthsites.io/map#!/locality/${osm.type}/${osm.id}`, 'facility page');
    }
  }
  add('Website', safeHttpUrl(field('website', 'contact:website', 'url')), 'from the record');

  const usgsId = clean(props.usgsId);
  if (usgsId && /^[a-z0-9]+$/i.test(usgsId)) {
    add('USGS event', `https://earthquake.usgs.gov/earthquakes/eventpage/${usgsId}`, usgsId);
  }
  for (const key of ['advisoryUrl', 'outlookUrl', 'gdacsUrl', 'reliefwebUrl', 'eventUrl', 'link']) {
    const href = safeHttpUrl(props[key]);
    if (!href) continue;
    const host = new URL(href).hostname;
    const label = /gdacs\.org$/.test(host) ? 'GDACS'
      : /reliefweb\.int$/.test(host) ? 'ReliefWeb'
        : /nhc\.noaa\.gov$/.test(host) ? 'NHC advisory'
          : /usgs\.gov$/.test(host) ? 'USGS' : host;
    add(label, href, 'from the record');
  }

  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);
  const isFire = /firms|fire/i.test(layerId) || /firms/i.test(entityId);
  if (isFire && hasCoords) {
    add('NASA FIRMS map', `https://firms.modaps.eosdis.nasa.gov/map/#d:7days;@${lon.toFixed(4)},${lat.toFixed(4)},11.0z`, 'last 7 days here');
  }
  // In-app detail pages (static, sourced) for the record's topic.
  if (isFire || usgsId || /cyclone|quake|hazard/i.test(layerId)) add('Disaster details', '/disaster.html', 'sources and limits');
  else if (HEALTH_LAYERS.has(layerId) || /caregap|health/i.test(layerId)) add('Lung health & medicines', '/health.html', 'WHO facts and CareGap summary');
  if (hasCoords) {
    add('Google Maps', `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`, `${lat.toFixed(4)}, ${lon.toFixed(4)}`);
  }
  return links;
}

function installStyle() {
  if (document.getElementById(`${STRIP_ID}-style`)) return;
  const style = document.createElement('style');
  style.id = `${STRIP_ID}-style`;
  style.textContent = `
    #${STRIP_ID} {
      position: fixed; left: 50%; bottom: 92px; transform: translateX(-50%);
      z-index: 40; max-width: min(92vw, 720px);
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px;
      padding: 7px 34px 7px 12px; border-radius: 10px;
      background: rgba(8, 14, 22, 0.86); border: 1px solid rgba(255, 206, 120, 0.32);
      font: 12px system-ui, sans-serif; color: #eadfc9;
      box-shadow: 0 6px 22px rgba(0,0,0,0.45); backdrop-filter: blur(6px);
    }
    #${STRIP_ID} .lbl { color: rgba(255,214,140,0.85); text-transform: uppercase; letter-spacing: 1.2px; font-size: 10.5px; margin-right: 2px; }
    #${STRIP_ID} .ttl { color: #fff3d2; font-weight: 600; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #${STRIP_ID} a {
      color: #ffe6b0; text-decoration: none; padding: 3px 8px; border-radius: 7px;
      border: 1px solid rgba(255,206,120,0.28); background: rgba(255,196,95,0.08);
    }
    #${STRIP_ID} a:hover { background: rgba(255,196,95,0.2); text-decoration: underline; }
    #${STRIP_ID} button {
      position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
      background: none; border: 0; color: rgba(255,214,140,0.8); font-size: 17px; cursor: pointer;
    }
    body.gev-intro-running #${STRIP_ID}, body.gev-intro-flight #${STRIP_ID},
    body.ui-clean-view #${STRIP_ID}, body.recording-mode #${STRIP_ID} { display: none; }
  `;
  document.head.appendChild(style);
}

function hide() {
  document.getElementById(STRIP_ID)?.remove();
}

function show(title, links) {
  hide();
  if (!links.length) return;
  installStyle();
  const strip = document.createElement('div');
  strip.id = STRIP_ID;
  strip.setAttribute('role', 'region');
  strip.setAttribute('aria-label', 'Sources for the selected item');
  const lbl = document.createElement('span');
  lbl.className = 'lbl';
  lbl.textContent = 'Sources';
  strip.appendChild(lbl);
  if (title) {
    const t = document.createElement('span');
    t.className = 'ttl';
    t.textContent = title;
    t.title = title;
    strip.appendChild(t);
  }
  for (const l of links) {
    const a = document.createElement('a');
    a.href = l.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = l.label;
    if (l.note) a.title = `${l.note} - ${l.href}`;
    strip.appendChild(a);
  }
  const close = document.createElement('button');
  close.setAttribute('aria-label', 'Close sources');
  close.textContent = '\u00d7';
  close.addEventListener('click', hide);
  strip.appendChild(close);
  document.body.appendChild(strip);
}

export function installSourceLinks(viewer) {
  const onSelected = (event) => {
    const record = event.detail || {};
    const coords = coordsOf(record, record.entity);
    const links = buildSourceLinks({
      layerId: record.layerId || '',
      entityId: String(record.id || ''),
      properties: record.properties || record.entity?.properties,
      lat: coords?.lat,
      lon: coords?.lon,
    });
    window.__gevLastSourceLinks = links;
    show(clean(record.label) || clean(record.layerName), links);
  };
  const onCleared = () => hide();
  // Plain Cesium selections (e.g. earthquakes) that do not go through the store.
  const offEntity = viewer?.selectedEntityChanged?.addEventListener?.((entity) => {
    if (!entity) return;
    if (entity.__gevContextId) return; // handled by gev:entity-selected
    const props = unwrap(entity.properties);
    const coords = coordsOf({}, entity);
    const links = buildSourceLinks({
      layerId: String(entity.id || '').split(':')[0],
      entityId: String(entity.id || ''),
      properties: props,
      lat: coords?.lat,
      lon: coords?.lon,
    });
    window.__gevLastSourceLinks = links;
    const title = clean(props.place) || clean(props.name) || clean(entity.name);
    show(title, links);
  });
  window.addEventListener('gev:entity-selected', onSelected);
  window.addEventListener('gev:entity-selection-cleared', onCleared);
  window.__gevSourceLinks = { buildSourceLinks, show, hide };
  return () => {
    window.removeEventListener('gev:entity-selected', onSelected);
    window.removeEventListener('gev:entity-selection-cleared', onCleared);
    try { offEntity?.(); } catch { /* gone */ }
    hide();
  };
}