/**
 * CareGap feature popup copy: distance band, population, nearest facility
 * distance, travel time and sources. Pure (no DOM / Cesium) so it is testable.
 */

export const CAREGAP_BAND_LABELS = Object.freeze({
  served: 'Served (<5 km)',
  limited: 'Limited (5-10 km)',
  gap: 'Gap (10-20 km)',
  desert: 'Desert (>=20 km)',
});

function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function fmtPop(value) {
  const n = num(value);
  if (n === null) return null;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return String(Math.round(n));
}

export function isCaregapLayer(layerId) {
  return typeof layerId === 'string' &&
    (layerId.startsWith('local-caregap') || layerId === 'local-overture-healthcare');
}

/**
 * @param {object} props Unwrapped feature properties.
 * @param {string} layerId
 * @returns {string[]} Detail lines, most important first.
 */
export function caregapPopupLines(props, layerId) {
  const p = props || {};
  const lines = [];
  const subCount = Array.isArray(p.__coLocatedRecords) ? p.__coLocatedRecords.length : 0;
  if (subCount > 0) {
    lines.push(`Co-located records at this point: ${subCount + 1}`);
  }
  if (layerId === 'local-overture-healthcare') {
    const head = [p.category, p.iso2].filter(Boolean).join(' · ');
    if (head) lines.push(head);
    const conf = num(p.confidence);
    if (conf !== null) lines.push(`Source-reported confidence: ${conf.toFixed(2)} (not a positional accuracy measure)`);
    if (num(p.cell_count) !== null) lines.push(`${p.cell_count} facilities in 0.3° cell`);
    if (p.source) lines.push(`Source: ${p.source}`);
    return lines;
  }
  if (layerId === 'local-caregap-hazard') {
    const severity = num(p.severity);
    if (severity !== null) {
      if (p.hazard === 'wildfire') {
        lines.push('Reason: Modelled proximity to satellite thermal detections');
        lines.push('Fire type, containment and on-site effects: unknown');
      } else if (p.hazard === 'earthquake') {
        lines.push('Reason: Modelled proximity to earthquake observations');
      }
    }
    if (p.risk_band) lines.push(`Exposure priority: ${p.risk_band}${p.iso2 ? ` · ${p.iso2}` : ''}`);
    if (p.hazard) lines.push(`Primary modeled hazard: ${p.hazard}`);
    if (p.event) lines.push(`Matched event: ${p.event}`);
    if (severity !== null) {
      lines.push(`Modeled severity: ${severity.toFixed(3)}`);
    }
    const hazardKm = num(p.hazard_km);
    if (hazardKm !== null) lines.push(`Modeled hazard distance: ${hazardKm.toFixed(1)} km`);
    if (p.facility_status) lines.push('Facility operational status: unknown (not verified by hazard model)');
    if (p.estimate) lines.push('Model type: hazard exposure estimate');
    const eventSource = {
      earthquake: 'USGS earthquake feed',
      wildfire: 'NASA FIRMS active-fire feed',
      'GDACS storm/flood': 'GDACS storm/flood footprints',
      'NHC cyclone': 'NOAA NHC cyclone feed',
    }[p.hazard];
    if (eventSource) lines.push(`Event source: ${eventSource}`);
    return lines;
  }
  if (layerId === 'local-caregap-netctx' || layerId === 'local-caregap-fac-netctx') {
    if (p.city || p.iso || p.iso3) lines.push([p.city, p.iso3 || p.iso].filter(Boolean).join(' · '));
    if (p.join_grain) lines.push(`Registry aggregation: ${p.join_grain}`);
    if (num(p.peeringdb_fac_count) !== null) lines.push(`PeeringDB facilities in aggregate: ${p.peeringdb_fac_count}`);
    if (num(p.peeringdb_ix_count) !== null) lines.push(`Exchange points in aggregate: ${p.peeringdb_ix_count}`);
    if (p.connectivity_tier && p.connectivity_tier !== 'unknown') lines.push(`Registry context tier: ${p.connectivity_tier}`);
    if (p.as_of) lines.push(`Source snapshot: ${p.as_of}`);
    if (p.source) lines.push(`Source: ${Array.isArray(p.source) ? p.source.join('; ') : p.source}`);
    if (p.license) lines.push(`License: ${Array.isArray(p.license) ? p.license.join('; ') : p.license}`);
    return lines;
  }
  const band = p.access_band;
  if (band) lines.push(`${CAREGAP_BAND_LABELS[band] || band}${p.iso3 ? ` · ${p.iso3}` : ''}`);
  if (p.method_note) lines.push(`Data method: ${p.method_note}`);
  const pop = fmtPop(p.pop);
  if (pop) lines.push(`Population ~${pop}`);
  const dist = num(p.dist_km);
  if (dist !== null) lines.push(`Nearest facility ${dist.toFixed(1)} km (straight line)`);
  if (num(p.facilities_within_10km) !== null) lines.push(`Facilities within 10 km: ${p.facilities_within_10km}`);
  const motor = num(p.motor_min);
  const walk = num(p.walk_min);
  if (motor !== null || walk !== null) {
    lines.push(`Travel: ${motor !== null ? `${Math.round(motor)} min motor` : ''}${motor !== null && walk !== null ? ' / ' : ''}${walk !== null ? `${Math.round(walk)} min walk` : ''}`);
  }
  const sources = [p.pop_source, p.traveltime_source].filter(Boolean);
  if (sources.length) lines.push(`Sources: ${sources.join('; ')}`);
  return lines;
}

/**
 * Detail lines for the Antarctic imagery-gap dossier layer.
 * @param {object} props Unwrapped feature properties.
 * @param {string} layerId
 * @returns {string[]}
 */
export function antarcticPopupLines(props, layerId) {
  const p = props || {};
  const lines = [];
  if (layerId !== 'local-antarctic-censored') return lines;
  if (p.site_type || p.status) {
    lines.push(`${[p.site_type ? label(p.site_type) : '', p.status ? label(p.status) : ''].filter(Boolean).join(' · ')}`);
  }
  if (num(p.satellites_live) !== null) {
    const imgTag = num(p.imaging_satellites_live) > 0 ? ` (${p.imaging_satellites_live} imaging)` : '';
    const ex = p.satellite_examples ? ` — ${p.satellite_examples}` : '';
    lines.push(`Live satellites overhead: ${p.satellites_live}${imgTag}${ex}`);
  }
  if (num(p.copernicus_scenes) > 0 || num(p.planet_scenes) > 0) {
    const scParts = [];
    if (num(p.copernicus_scenes) > 0) {
      scParts.push(`Sentinel-2: ${p.copernicus_scenes} scenes (${p.copernicus_latest || '10m'})`);
    }
    if (num(p.planet_scenes) > 0) {
      scParts.push(`Planet 3m: ${p.planet_scenes} scenes (${p.planet_latest || 'PSScene'})`);
    }
    lines.push(`Uncensored optical archive: ${scParts.join(' · ')}`);
  }
  if (p.best_imagery) lines.push(`Best open imagery: ${p.best_imagery} (${p.resolution || '2 m'})`);
  if (p.finding) lines.push(String(p.finding));
  if (p.source_url) lines.push(`Archive link: ${p.source_url}`);
  return lines;
}

function label(value) {
  return String(value)
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
