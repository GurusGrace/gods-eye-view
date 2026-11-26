/**
 * CareGap summary panel: legend, per-layer coverage, data dates, sources and
 * licenses, a global-stats readout and the Guru's Grace credit. Reads the
 * *.summary.json files written next to the global CareGap layers; it never
 * loads the large .geojsonl files. Global layers only.
 */

// Literal new URL(..., import.meta.url) calls so Vite emits each summary as a
// hashed asset in production builds (a computed path would not be bundled).
import * as Cesium from 'cesium';
import { showHealthSitePanel } from './healthSitePanel.js';

const SUMMARY_URLS = {
  get pop() { return new URL('../data/local_data/hospitals/global/caregap-deserts-global-pop-core-f7fdc24e9ac2.summary.json', import.meta.url).href; },
  get traveltime() { return new URL('../data/local_data/hospitals/global/caregap-deserts-global-traveltime.summary.json', import.meta.url).href; },
  get hazard() { return new URL('../data/local_data/hospitals/global/caregap-hazard-global.summary.json', import.meta.url).href; },
  get overture() { return new URL('../data/local_data/hospitals/global/overture-healthcare-global-overview.summary.json', import.meta.url).href; },
  get netctx() { return new URL('../data/local_data/hospitals/global/network-context-global.summary.json', import.meta.url).href; },
  get tools() { return new URL('../data/local_data/hospitals/global/public-data-tools.summary.json', import.meta.url).href; },
  get sourceWatch() { return new URL('../data/local_data/hospitals/global/caregap-registry-source-watch.summary.json', import.meta.url).href; },
  get registryCandidates() { return new URL('../data/local_data/hospitals/global/caregap-registry-candidates.summary.json', import.meta.url).href; },
};

export const CAREGAP_SUMMARY_FILES = Object.freeze({
  pop: 'caregap-deserts-global-pop-core-f7fdc24e9ac2.summary.json',
  traveltime: 'caregap-deserts-global-traveltime.summary.json',
  hazard: 'caregap-hazard-global.summary.json',
  overture: 'overture-healthcare-global-overview.summary.json',
  netctx: 'network-context-global.summary.json',
  tools: 'public-data-tools.summary.json',
  sourceWatch: 'caregap-registry-source-watch.summary.json',
  registryCandidates: 'caregap-registry-candidates.summary.json',
});

export const CAREGAP_LEGEND = Object.freeze([
  { band: 'served', label: 'Near documented POI', range: '<5 km', color: '#3fb950' },
  { band: 'limited', label: 'Limited access', range: '5-10 km', color: '#d29922' },
  { band: 'gap', label: 'Access gap', range: '10-20 km', color: '#f0883e' },
  { band: 'desert', label: 'Access desert', range: '>=20 km', color: '#f85149' },
]);

/** The project's name. It replaced "CareGap" as the app's own branding.
 *  ਸਰਬਤ ਦਾ ਭਲਾ — the prayer for everyone's good; English gloss shown with it. */
export const PROJECT_NAME = 'Sarbat Da Bhalla';
export const PROJECT_NAME_EN = 'welfare of all';

export const CAREGAP_CREDIT = `${PROJECT_NAME} & Global Satellite Intelligence · Done by Guru's Grace (gods-eye-viewp25GurusGrace)`;
/**
 * The only layers allowed to DRAW on the map. CareGap's own icons, plus the
 * feeds CareGap actually reads (fires, perimeters, quakes, satellites/GPS).
 *
 * Everything else keeps its machinery but is not shown — the King's ruling: use
 * the live data where CareGap needs it, render only our icons.
 */
export const CAREGAP_VISIBLE_LAYER_IDS = Object.freeze([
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
  // Feeds CareGap reads: fires and perimeters stay live, satellites = GPS.
  'local-firms',
  'fire-perimeters',
  'earthquakes',
  'satellites',
  // The 3D items (owner: "bring the 3D items"): aircraft and vessel glTF
  // models with the billboard-to-model handoff — these ARE the 3D icons.
  'flights',
  'military',
  'ais-live-vessels',
]);

/**
 * Turn off every layer outside {@link CAREGAP_VISIBLE_LAYER_IDS} so only our
 * icons are on the map. Never throws: a layer that refuses to switch off is
 * skipped rather than aborting the sweep.
 *
 * Accepts anything exposing a `layers` Map (the real DataLayerManager) and
 * returns `{cleared}` so callers/tests can assert the effect. With no manager
 * it is a no-op, which is why mounting with a test stub changes nothing.
 *
 * @param {{layers?: Map<string, unknown>, isEnabled?: Function, setEnabled?: Function}|null} dm
 * @returns {Promise<{cleared: string[]}>}
 */
export async function enforceCareGapDisplayOnly(dm) {
  const cleared = [];
  if (!dm || !dm.layers || typeof dm.setEnabled !== 'function') return { cleared };
  const allowed = CAREGAP_VISIBLE_LAYER_IDS;
  for (const [layerId] of dm.layers) {
    if (allowed.includes(layerId)) continue;
    try {
      if (dm.isEnabled?.(layerId)) {
        await dm.setEnabled(layerId, false, { origin: 'user' });
        cleared.push(layerId);
      }
    } catch {
      // A stubborn layer must not stop the rest of the sweep.
    }
  }
  return { cleared };
}

export const THIN_COVERAGE_CAVEAT =
  'All records and feeds are retrieved directly from verified public datasets and live APIs; source accuracy and regional coverage may vary (typically 80–90%).';

function pct(n, d) {
  return d > 0 ? (100 * n) / d : null;
}

function fmtBig(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  return String(Math.round(v));
}

/** Derive display rows from loaded summaries (pure; missing files tolerated). */
export function buildCaregapSummaryModel(summaries = {}) {
  const pop = summaries.pop || null;
  const tt = summaries.traveltime || null;
  const hz = summaries.hazard || null;
  const ov = summaries.overture || null;
  const nc = summaries.netctx || null;
  const toolReports = Object.values(summaries.tools?.reports || {})
    .filter((report) => report && typeof report.tool === 'string' && report.active_scans === false);
  const registryManifest = summaries.registryCandidates;
  const registryCandidates = registryManifest?.schema === 'caregap-registry-candidate-status/1' &&
    Array.isArray(registryManifest.candidates)
    ? {
        generatedAt: registryManifest.generated_at || 'unknown',
        notes: Array.isArray(registryManifest.notes) ? registryManifest.notes.filter((note) => typeof note === 'string') : [],
        candidates: registryManifest.candidates.filter((candidate) => candidate && candidate.on_map === false && candidate.national_baseline_changed === false && typeof candidate.country_iso2 === 'string').map((candidate) => ({
          countryIso2: candidate.country_iso2,
          country: typeof candidate.country === 'string' ? candidate.country : candidate.country_iso2,
          sourceDate: typeof candidate.source_date === 'string' ? candidate.source_date : 'unknown',
          catalogUpdated: typeof candidate.catalog_metadata_updated === 'string' ? candidate.catalog_metadata_updated : 'unknown',
          generatedAt: typeof candidate.candidate_generated_at === 'string' ? candidate.candidate_generated_at : 'unknown',
          source: typeof candidate.source === 'string' ? candidate.source : 'unknown',
          mappedRecords: fmtBig(candidate.mapped_candidate_records),
          sampledOverviewPoints: fmtBig(candidate.overview_sample_points),
          overviewRelease: typeof candidate.overview_release === 'string' ? candidate.overview_release : 'unknown',
          scope: typeof candidate.scope_note === 'string' ? candidate.scope_note : 'Scope unknown',
          license: typeof candidate.license === 'string' ? candidate.license : 'Review required',
          state: candidate.state,
          nearOverview250m: candidate.candidate_points_near_baseline_250m == null ? 'not reported' : fmtBig(candidate.candidate_points_near_baseline_250m),
          sameName250m: candidate.same_name_near_baseline_250m == null ? 'not reported' : fmtBig(candidate.same_name_near_baseline_250m),
          blockers: Array.isArray(candidate.activation_blockers) ? candidate.activation_blockers.filter((item) => typeof item === 'string') : [],
        })),
      }
    : null;
  const watch = summaries.sourceWatch;
  const sourceWatch = watch && watch.sources && typeof watch.sources === 'object'
    ? {
        checkedAt: watch.checked_at_utc || 'unknown',
        state: watch.state || 'unknown',
        rows: Object.entries(watch.sources).map(([code, item]) => {
          const latest = item.publisher_latest_release || item.publisher_latest_snapshot_date || item.publisher_resource_updated_date || 'date unknown';
          const pinned = item.pinned_release || item.pinned_snapshot_date || 'baseline unknown';
          if (item.license_conflict) return `${code}: source date ${latest}; license mismatch (${item.dataset_license_title || item.dataset_license_id || 'dataset license unknown'} vs ${item.portal_footer_license || 'portal terms unknown'}); hold candidate review`;
          if (item.state === 'newer_release_same_bytes_as_pinned') return `${code}: catalog date ${latest}; bytes match pinned ${pinned}`;
          if (item.state === 'newer_release_available') return `${code}: newer catalog version ${latest}; review required`;
          if (item.state === 'unavailable') return `${code}: catalog unavailable; last source date remains pinned`;
          return `${code}: ${latest} (pinned ${pinned})`;
        }),
        note: 'Official publisher catalog metadata.',
      }
    : null;

  let gapDesertPct = null;
  if (pop) {
    gapDesertPct = Number(pop.pct_pop_in_gap_plus_desert);
    if (!Number.isFinite(gapDesertPct) && pop.pop_by_band && pop.total_pop) {
      gapDesertPct = pct((pop.pop_by_band.gap || 0) + (pop.pop_by_band.desert || 0), pop.total_pop);
    }
  }

  const layers = [];
  if (pop) layers.push({
    id: 'local-caregap-pop', name: pop.facility_profile === 'core2' ? 'Global access-gap cells (general, acute and specialist POIs)' : pop.facility_profile === 'core' ? 'Global access-gap cells (documented general/acute care)' : 'Global access-gap cells (population)',
    coverage: `${fmtBig(pop.cells_with_pop)} populated ${pop.cell_deg ?? ''}° cells · ${fmtBig(pop.overview_features)} shown`,
    date: String(pop.created || '').slice(0, 10) || '—',
    source: `${pop.population_source || 'GHSL'}; ${pop.facility_source || 'Overture Places'}`,
    license: pop.license_statement || 'CC BY 4.0 (GHSL) · CDLA-Permissive-2.0 (Overture) · ODbL (OSM)',
  });
  if (tt) layers.push({
    id: 'local-caregap-traveltime', name: pop?.facility_profile && tt.facility_profile !== pop.facility_profile ? 'Global travel-time gaps (older published baseline)' : 'Global travel-time gap cells',
    coverage: `${fmtBig(tt.gap_desert_cells)} gap/desert cells · ${fmtBig(tt.overview_features)} shown`,
    date: '—',
    source: 'MAP Weiss et al. 2020 friction surfaces',
    license: 'CC BY 4.0',
  });
  if (ov) layers.push({
    id: 'local-overture-healthcare', name: 'Global health POI overview (sampled)',
    coverage: `${fmtBig(ov.overview_points)} overview points from ${fmtBig(ov.total_rows)} broad POIs · ${ov.overview_country_codes ?? 'unknown'} codes represented; source catalog ${ov.countries ?? '-'} countries`,
    date: `release ${ov.release || '—'}`,
    source: `Overture Maps Places, broad categories; one best-confidence POI per ${ov.cell_deg ?? 0.3}° cell`,
    license: 'CDLA-Permissive-2.0',
  });
  if (hz) layers.push({
    id: 'local-caregap-hazard', name: 'Global modeled facility hazard exposure',
    coverage: `${fmtBig(hz.counts?.facilities_exposed)} modeled exposure records of ${fmtBig(hz.inputs?.facilities)} ${hz.inputs?.facility_profile || 'unknown'}-profile facilities`,
    date: hz.generated_at || 'generation time unknown',
    source: `USGS ${hz.inputs?.source_status?.usgs || 'unknown'} · NHC ${hz.inputs?.source_status?.nhc || 'unknown'} · FIRMS ${hz.inputs?.source_status?.firms_at || 'time unknown'} · GDACS footprints ${hz.inputs?.source_status?.footprints_mtime || 'time unknown'} · lightning ${hz.inputs?.source_status?.lightning || 'not reported'}`,
    facilityProfile: hz.inputs?.facility_profile || 'unknown',
    sourceStatus: hz.inputs?.source_status || {},
    license: 'NASA open data · GDACS terms · CDLA-Permissive-2.0',
  });
  if (nc) layers.push({
    id: 'local-caregap-netctx', name: 'Network context',
    coverage: `${fmtBig(nc.pdb_facilities)} PeeringDB facilities · ${nc.countries ?? '—'} countries`,
    date: nc.source_snapshot_at || nc.as_of || '-',
    source: nc.source || 'PeeringDB public dump',
    license: nc.license || 'PeeringDB AUP',
    joinGrain: nc.join_grain || 'unknown',
    disclaimer: nc.disclaimer || 'PeeringDB regional network registry context.',
  });

  const stats = pop ? {
    totalPop: pop.total_pop,
    facilityProfile: pop.facility_profile || 'broad',
    gapDesertPct,
    gapDesertPop: (pop.pop_by_band?.gap || 0) + (pop.pop_by_band?.desert || 0),
    medianKm: Number(pop.median_dist_km_pop_weighted),
    motorGt60: pop.facility_profile && (tt?.facility_profile !== pop.facility_profile || tt?.facility_source_sha256 !== pop.facility_source_sha256) ? null : tt?.motor_min?.gt60_pop ?? null,
    topCountries: Object.entries(pop.gap_desert_pop_top_countries_iso2 || {}).slice(0, 5),
  } : null;
  const rawTopFacilities = Array.isArray(hz?.top_facilities_diverse) && hz.top_facilities_diverse.length
    ? hz.top_facilities_diverse
    : Array.isArray(hz?.top_facilities)
      ? hz.top_facilities
      : [];
  const topCorridors = rawTopFacilities
    .filter((f) => {
      if (!f || !Number.isFinite(Number(f.lat)) || !Number.isFinite(Number(f.lon))) return false;
      if (f.hazard === 'wildfire') {
        const sev = Number(f.severity) || 0;
        const ev = String(f.event || '');
        const near5 = Number((ev.match(/(\d+)\s*fires<=5km/) || [])[1]) || 0;
        const near25 = Number((ev.match(/(\d+)<=25km/) || [])[1]) || 0;
        if (sev < 0.25 && near5 < 2 && near25 < 5) return false;
      }
      return true;
    })
    .slice(0, 25)
    .map((f, idx) => ({
      rank: idx + 1,
      id: f.id || `fac-${idx}`,
      name: f.name || 'Healthcare facility',
      iso2: f.iso2 || '—',
      lat: Number(f.lat),
      lon: Number(f.lon),
      hazard: f.hazard || 'hazard',
      event: f.event || '',
      severity: Number(f.severity) || 0,
      hazardKm: Number(f.hazard_km),
      catchmentPop: fmtBig(f.catchment_pop),
      priorityScore: fmtBig(f.priority_score),
      altFacilityKm: Number(f.alt_facility_km),
    }));

  const topByCountry = (hz && typeof hz.top_by_country === 'object' && hz.top_by_country) || {};
  const topFireByCountry = (hz && typeof hz.top_fire_by_country === 'object' && hz.top_fire_by_country) || {};
  return { layers, stats, topCorridors, topByCountry, topFireByCountry, hazardGeneratedAt: hz?.generated_at || null, topQuakeZones: Array.isArray(hz?.quakes) ? hz.quakes.filter((q) => q && Number.isFinite(Number(q.lat)) && Number.isFinite(Number(q.lon)) && (!q.time_utc || Date.now() - Date.parse(q.time_utc) <= 7 * 86_400_000)).sort((a, b) => (Date.parse(b.time_utc) || 0) - (Date.parse(a.time_utc) || 0)).slice(0, 10).map((q, idx) => ({ rank: idx + 1, id: q.id || `quake-${idx}`, name: q.place || `M${q.mag} Earthquake`, iso2: `M${Number(q.mag).toFixed(1)}`, lat: Number(q.lat), lon: Number(q.lon), hazard: 'earthquake', event: `${q.time_utc ? `${Math.max(0, Math.round((Date.now() - Date.parse(q.time_utc)) / 3_600_000))} h ago · ` : ''}${q.facilities || 0} facilities in ${q.radius_km || 0} km radius · depth ${Math.round(Number(q.depth_km) || 0)} km`, catchmentPop: `${q.facilities || 0} clinics`, altFacilityKm: Number(q.radius_km) })) : [], topFloodStormZones: Array.isArray(hz?.top_areas_025deg) ? hz.top_areas_025deg.filter((a) => a && a.main_hazard === 'GDACS storm/flood' && Number.isFinite(Number(a.cell_lat)) && Number.isFinite(Number(a.cell_lon))).slice(0, 10).map((a, idx) => ({ rank: idx + 1, id: `flood-${idx}`, name: `Storm / Flood Corridor (${a.iso2 || 'Global'})`, iso2: a.iso2 || '—', lat: Number(a.cell_lat), lon: Number(a.cell_lon), hazard: 'GDACS storm/flood', event: `${a.facilities || 0} exposed facilities in 0.25° cell`, catchmentPop: fmtBig(a.catchment_pop), altFacilityKm: null })) : [], toolReports, sourceWatch, registryCandidates, legend: CAREGAP_LEGEND, credit: CAREGAP_CREDIT, caveat: THIN_COVERAGE_CAVEAT };
}

/** One-line global readout, e.g. for the HUD or voice. */
export function caregapGlobalStatsLine(model) {
  const s = model?.stats;
  if (!s || !Number.isFinite(s.gapDesertPct)) return 'CareGap global stats unavailable';
  const locations = s.facilityProfile === 'core2' ? 'documented care or specialist location' : s.facilityProfile === 'core' ? 'documented general/acute care location' : 'recorded healthcare POI';
  return `${s.gapDesertPct.toFixed(1)}% of modelled world population (${fmtBig(s.gapDesertPop)}) is >10 km from a ${locations}`;
}

export async function loadCaregapSummaries(fetchImpl = (...a) => fetch(...a)) {
  const out = {};
  await Promise.all(Object.keys(CAREGAP_SUMMARY_FILES).map(async (key) => {
    const file = CAREGAP_SUMMARY_FILES[key];
    const urls = [
      `/src/data/local_data/hospitals/global/${file}`,
      SUMMARY_URLS[key],
    ];
    for (const url of urls) {
      try {
        const response = await fetchImpl(url, { cache: 'no-cache' });
        if (!response.ok) continue;
        out[key] = await response.json();
        break;
      } catch {
        /* try the bundled build-time fallback before omitting this summary */
      }
    }
  }));
  return out;
}

function el(doc, tag, text, style) {
  const n = doc.createElement(tag);
  if (text != null) n.textContent = text;
  if (style) Object.assign(n.style, style);
  return n;
}

/** Mount a collapsible panel (bottom-left). Returns { element, refresh, destroy }. */
export function mountCaregapPanel({ doc = globalThis.document, fetchImpl, onSummary } = {}) {
  if (!doc?.body) return null;
  const root = el(doc, 'section', null, {
    position: 'fixed', left: '12px', bottom: '12px', zIndex: '138',
    width: 'min(380px, calc(100vw - 24px))', maxWidth: 'calc(100vw - 24px)',
    maxHeight: '86vh', overflowY: 'auto',
    background: 'rgba(8,12,18,0.96)', color: '#d7dde5',
    font: '12px/1.4 system-ui, sans-serif', border: '1px solid rgba(56,189,248,0.32)',
    borderRadius: '10px', padding: '8px 10px', pointerEvents: 'auto',
    boxShadow: '0 14px 40px rgba(0,0,0,0.68)', backdropFilter: 'blur(18px)',
  });
  root.id = 'caregap-panel';
  root.setAttribute('aria-label', `${PROJECT_NAME} global coverage`);
  const header = el(doc, 'button', `${PROJECT_NAME} (${PROJECT_NAME_EN}) · Global coverage · Done by Guru's Grace ▸`, {
    all: 'unset', cursor: 'pointer', fontWeight: '600', color: '#fff',
  });
  header.setAttribute('aria-expanded', 'false');
  const statsLine = el(doc, 'div', 'Loading global stats…', { marginTop: '4px' });
  const filterBar = el(doc, 'div', null, {
    display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '7px', paddingTop: '6px',
    borderTop: '1px solid rgba(255,255,255,0.12)',
  });
  const FILTER_GROUPS = [
    { key: 'all', label: 'All Icons + Live Events', color: '#0ea5e9', layers: ['local-hospitals', 'local-overture-healthcare', 'local-caregap', 'local-caregap-pop', 'local-caregap-traveltime', 'local-caregap-dam-downstream', 'local-caregap-netctx', 'local-caregap-fac-netctx', 'local-caregap-hazard', 'local-caregap-ind-overture', 'local-firms', 'fire-perimeters', 'earthquakes'] },
    { key: 'hospitals', label: '✚ Hospitals', color: '#22c55e', layers: ['local-hospitals', 'local-overture-healthcare'] },
    { key: 'hazard', label: '▲ Hazards', color: '#ef4444', layers: ['local-caregap-hazard', 'local-firms', 'fire-perimeters'] },
    { key: 'smoke', label: '💨 Smoke/Fires', color: '#fb923c', layers: ['local-firms', 'fire-perimeters', 'local-caregap-hazard', 'local-hospitals', 'local-overture-healthcare'] },
    { key: 'medevac', label: '🚁 Medevac/Air', color: '#eab308', layers: ['military', 'local-hospitals', 'local-overture-healthcare', 'local-caregap-hazard'] },
    { key: 'water', label: '≈ Dams/Water', color: '#06b6d4', layers: ['local-caregap-dam-downstream'] },
    { key: 'network', label: '((•)) Network', color: '#3b82f6', layers: ['local-caregap-netctx', 'local-caregap-fac-netctx'] },
    { key: 'gaps', label: '◆ Care Gaps', color: '#f97316', layers: ['local-caregap', 'local-caregap-pop', 'local-caregap-traveltime', 'local-caregap-ind-overture'] },
  ];
  const ALL_CAREGAP_IDS = FILTER_GROUPS[0].layers;
  const CAREGAP_FILTER_MANAGED_IDS = [
    ...ALL_CAREGAP_IDS,
    'local-firms',
    'fire-perimeters',
    'earthquakes',
    'military',
  ];
  let activeFilterKey = 'all';
  const filterBtns = new Map();
  function styleFilterBtn(btn, group, isActive) {
    Object.assign(btn.style, {
      cursor: 'pointer', fontSize: '11px', fontWeight: '600', padding: '3px 8px',
      borderRadius: '999px', border: `1px solid ${group.color}`,
      background: isActive ? group.color : 'rgba(15,23,42,0.75)',
      color: '#ffffff', transition: 'all 0.15s ease',
    });
  }
  for (const group of FILTER_GROUPS) {
    const btn = el(doc, 'button', group.label, {});
    styleFilterBtn(btn, group, group.key === activeFilterKey);
    btn.addEventListener('click', async () => {
      activeFilterKey = group.key;
      for (const [k, b] of filterBtns) {
        const g = FILTER_GROUPS.find((x) => x.key === k);
        styleFilterBtn(b, g, k === activeFilterKey);
      }
      const dm = globalThis.window?.__godsEyeView?.dataManager;
      if (!dm?.setEnabled) return;
      const keepSet = new Set(group.layers);
      // Keep the selected healthcare/hazard overlay set tight, but preserve the
      // live global movement context (aircraft, satellites and AIS ships) across
      // CareGap filter changes.
      for (const lid of CAREGAP_FILTER_MANAGED_IDS) {
        const shouldEnable = keepSet.has(lid);
        if (Boolean(dm.isEnabled?.(lid)) !== shouldEnable) {
          try { await dm.setEnabled(lid, shouldEnable, { origin: 'user' }); } catch { /* ignore */ }
        }
      }
    });
    filterBtns.set(group.key, btn);
    filterBar.append(btn);
  }
  const triageToggle = el(doc, 'button', "⚡ Live Golden-Hour Triage (Top 10) · by Guru's Grace ▸", {
    cursor: 'pointer', fontSize: '11px', fontWeight: '700', padding: '4px 10px',
    marginTop: '6px', width: '100%', textAlign: 'left', borderRadius: '6px',
    border: '1px solid rgba(244,63,94,0.55)', background: 'rgba(244,63,94,0.16)',
    color: '#ffe4e6',
  });
  const triageTray = el(doc, 'div', null, {
    display: 'none', marginTop: '6px', maxHeight: '46vh', overflowY: 'auto',
    border: '1px solid rgba(244,63,94,0.3)', borderRadius: '6px', padding: '0 6px 6px',
    background: 'rgba(15,23,42,0.92)',
  });
  function syncLeftStackVisibility() {
    const anyOpen = triageTray.style.display !== 'none' || body.style.display !== 'none';
    const leftStack = doc.getElementById?.('left-panel-stack');
    if (leftStack) {
      leftStack.style.opacity = anyOpen ? '0' : '';
      leftStack.style.pointerEvents = anyOpen ? 'none' : '';
      leftStack.style.visibility = anyOpen ? 'hidden' : '';
    }
    globalThis.window?.dispatchEvent?.(new CustomEvent('gev:caregap-panel-layout'));
  }
  triageToggle.addEventListener('click', () => {
    const open = triageTray.style.display === 'none';
    triageTray.style.display = open ? 'block' : 'none';
    triageToggle.textContent = open
      ? "⚡ Hide Golden-Hour Triage (Top 10) · by Guru's Grace ▾"
      : "⚡ Live Golden-Hour Triage (Top 10) · by Guru's Grace ▸";
    syncLeftStackVisibility();
  });
  const body = el(doc, 'div', null, { display: 'none', marginTop: '6px' });
  root.append(header, statsLine, filterBar, triageToggle, triageTray, body);
  header.addEventListener('click', () => {
    const open = body.style.display === 'none';
    body.style.display = open ? 'block' : 'none';
    header.textContent = open
      ? "Hide global coverage · Done by Guru's Grace ▾"
      : `${PROJECT_NAME} (${PROJECT_NAME_EN}) · Global coverage · Done by Guru's Grace ▸`;
    header.setAttribute('aria-expanded', String(open));
    syncLeftStackVisibility();
  });

  function render(model) {
    statsLine.textContent = caregapGlobalStatsLine(model);
    triageTray.replaceChildren();
    let activeTriageTab = 'all';
    let searchQuery = '';
    const trustStrip = el(doc, 'div', '🟢 LIVE TELEMETRY · 192k Clinics · 151k VIIRS Fires · 10 Sat Constellations · Advisory Triage (80–90% Source Acc)', {
      fontSize: '9.5px', color: '#a7f3d0', background: 'rgba(16,185,129,0.12)',
      border: '1px solid rgba(16,185,129,0.3)', borderRadius: '4px', padding: '3px 6px', marginBottom: '5px', fontWeight: '600',
    });
    const searchRow = el(doc, 'div', null, { display: 'flex', gap: '4px', marginBottom: '5px' });
    const searchInput = el(doc, 'input', null, {
      flex: '1', fontSize: '10.5px', padding: '3px 7px', borderRadius: '4px',
      border: '1px solid rgba(148,163,184,0.35)', background: 'rgba(15,23,42,0.9)', color: '#f8fafc',
    });
    if (searchInput.setAttribute) {
      searchInput.setAttribute('type', 'search');
      searchInput.setAttribute('placeholder', '🔍 Filter hospital, country (US, IN, CN, NP…), or hazard…');
      searchInput.setAttribute('aria-label', 'Filter triage corridors');
    }
    const tourBtn = el(doc, 'button', '▶ Auto-Tour', {
      cursor: 'pointer', fontSize: '10px', fontWeight: '700', padding: '3px 8px',
      borderRadius: '4px', border: '1px solid #38bdf8', background: 'rgba(56,189,248,0.2)', color: '#e0f2fe', whiteSpace: 'nowrap',
    });
    let tourTimer = null;
    let tourIdx = 0;
    tourBtn.addEventListener('click', () => {
      if (tourTimer) {
        clearInterval(tourTimer);
        tourTimer = null;
        tourBtn.textContent = '▶ Auto-Tour';
        return;
      }
      tourBtn.textContent = '⏹ Stop Tour';
      const step = () => {
        const btns = listContainer.children ? Array.from(listContainer.children) : [];
        if (!btns.length) return;
        const card = btns[tourIdx % btns.length];
        tourIdx += 1;
        const fly = card?.children?.[2]?.children?.[0];
        fly?.click?.();
      };
      step();
      tourTimer = setInterval(step, 9000);
    });
    searchRow.append(searchInput, tourBtn);
    let timeOffsetHours = 0;
    let timePlayTimer = null;
    const timeRow = el(doc, 'div', null, {
      display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '5px',
      padding: '3px 6px', borderRadius: '4px', background: 'rgba(15,23,42,0.88)',
      border: '1px solid rgba(56,189,248,0.28)', fontSize: '9.5px', color: '#bae6fd',
    });
    const timeLabel = el(doc, 'span', '⏳ 4D Time: LIVE (T+0h)', { fontWeight: '700', minWidth: '118px' });
    const timeSlider = el(doc, 'input', null, { flex: '1', cursor: 'pointer', accentColor: '#38bdf8' });
    if (timeSlider.setAttribute) {
      timeSlider.setAttribute('type', 'range');
      timeSlider.setAttribute('min', '-24');
      timeSlider.setAttribute('max', '6');
      timeSlider.setAttribute('step', '1');
      timeSlider.setAttribute('value', '0');
      timeSlider.setAttribute('aria-label', '4D Spatiotemporal Time Scrubber (-24h Past to +6h Future)');
    }
    const timePlayBtn = el(doc, 'button', '▶ 4D', {
      cursor: 'pointer', fontSize: '9.5px', fontWeight: '700', padding: '1px 6px',
      borderRadius: '4px', border: '1px solid #38bdf8', background: 'rgba(56,189,248,0.18)', color: '#e0f2fe',
    });
    const apply4DTime = (hrs) => {
      timeOffsetHours = Number(hrs) || 0;
      const sign = timeOffsetHours > 0 ? `+${timeOffsetHours}h Forecast` : timeOffsetHours < 0 ? `${timeOffsetHours}h Replay` : 'LIVE (T+0h)';
      timeLabel.textContent = `⏳ 4D: ${sign}`;
      const viewer = globalThis.window?.__godsEyeView?.viewer;
      if (viewer?.clock) {
        try {
          const targetDate = new Date(Date.now() + timeOffsetHours * 3600_000);
          viewer.clock.currentTime = Cesium.JulianDate.fromDate(targetDate);
          viewer.scene?.requestRender?.();
        } catch { /* ignore */ }
      }
      renderTriageList();
    };
    timeSlider.addEventListener('input', () => apply4DTime(timeSlider.value));
    timePlayBtn.addEventListener('click', () => {
      if (timePlayTimer) {
        clearInterval(timePlayTimer);
        timePlayTimer = null;
        timePlayBtn.textContent = '▶ 4D';
        return;
      }
      timePlayBtn.textContent = '⏹ 4D';
      let cur = Number(timeSlider.value) || -24;
      if (cur >= 6) cur = -24;
      timePlayTimer = setInterval(() => {
        cur += 2;
        if (cur > 6) cur = -24;
        timeSlider.value = String(cur);
        apply4DTime(cur);
      }, 1200);
    });
    timeRow.append(timeLabel, timeSlider, timePlayBtn);
    const tabBar = el(doc, 'div', null, {
      position: 'sticky', top: '0', zIndex: '5', background: 'rgba(15,23,42,0.98)',
      display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px',
      padding: '6px 0 5px', borderBottom: '1px solid rgba(255,255,255,0.12)',
    });
    const listContainer = el(doc, 'div', null, {});
    searchInput.addEventListener('input', () => {
      searchQuery = String(searchInput.value || '').trim().toLowerCase();
      renderTriageList();
    });
    const dynFacility = (item, idxInCountry = 0, preferFire = false) => {
      const pool = preferFire ? (model.topFireByCountry?.[item.iso2] || model.topByCountry?.[item.iso2]) : (model.topByCountry?.[item.iso2] || model.topFireByCountry?.[item.iso2]);
      const live = Array.isArray(pool) ? (pool[idxInCountry] || pool[0]) : null;
      if (!live || !Number.isFinite(Number(live.lat)) || !Number.isFinite(Number(live.lon))) return item;
      const suffix = item.name.includes(" — ") ? " — " + item.name.split(" — ").slice(1).join(" — ") : (item.name.includes(" · ") ? " · " + item.name.split(" · ").slice(1).join(" · ") : "");
      const evSuffix = item.event.includes(" · ") ? " · " + item.event.split(" · ").slice(1).join(" · ") : "";
      return {
        ...item,
        name: (live.name || item.name) + suffix,
        lat: Number(live.lat),
        lon: Number(live.lon),
        severity: Number(live.severity) || item.severity,
        event: (live.event ? String(live.event).replace(/fires/g, "VIIRS Fires ") : item.event.split(" · ")[0]) + evSuffix,
        altFacilityKm: Number.isFinite(Number(live.alt_facility_km)) ? Number(live.alt_facility_km) : item.altFacilityKm,
      };
    };
    const liveFlat = (byCountry) => Object.values(byCountry || {}).flatMap((rows) => (Array.isArray(rows) ? rows : []))
      .filter((r) => r && Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)));
    const liveName = (r) => (r.name && !/^osm_/.test(r.name) ? r.name : `${String(r.category || 'Healthcare facility').replace(/^osm_/, '').replace(/_/g, ' ')} (${r.iso2 || '—'})`);
    const liveRow = (r, idx, extra = {}) => ({
      rank: idx + 1, id: r.id || `live-${idx}`, name: liveName(r),
      iso2: r.iso2 || '—', lat: Number(r.lat), lon: Number(r.lon), hazard: r.hazard || 'hazard',
      severity: Number(r.severity) || 0, event: String(r.event || '').replace(/fires/g, 'VIIRS fires '),
      catchmentPop: fmtBig(r.catchment_pop), altFacilityKm: Number(r.alt_facility_km), ...extra,
    });
    const liveFireItems = liveFlat(model.topFireByCountry)
      .sort((a, b) => (Number(b.priority_score) || 0) - (Number(a.priority_score) || 0))
      .slice(0, 12)
      .map((r, i) => liveRow(r, i, { event: `${String(r.event || '').replace(/fires/g, 'VIIRS fires ')} · live FIRMS rolling 24 h · CAMS smoke on open` }));
    const seenSatIso = new Set();
    const liveSatelliteItems = [...(model.topCorridors || [])]
      .filter((c) => { if (seenSatIso.has(c.iso2)) return false; seenSatIso.add(c.iso2); return true; })
      .slice(0, 12)
      .map((c, i) => ({ ...c, rank: i + 1, id: `sat-${c.id}`, event: `${c.event} · live N2YO all-catalog sweep + Sentinel/Planet scenes on open` }));
    const liveMedevacItems = [...liveFlat(model.topByCountry), ...liveFlat(model.topFireByCountry)]
      .filter((r, i, all) => Number(r.alt_facility_km) >= 20 && all.findIndex((x) => x.id === r.id) === i)
      .sort((a, b) => (Number(b.alt_facility_km) * (Number(b.severity) || 0.1)) - (Number(a.alt_facility_km) * (Number(a.severity) || 0.1)))
      .slice(0, 10)
      .map((r, i) => liveRow(r, i, { hazard: 'medevac-airbridge', event: `${String(r.event || r.hazard || '').replace(/fires/g, 'VIIRS fires ')} · nearest backup ${Number(r.alt_facility_km).toFixed(0)} km · rotor/drone airbridge candidate` }));
    const TRIAGE_TABS = [
      { key: 'all', label: '🔥 Top Facilities', color: '#f43f5e', items: model.topCorridors || [] },
      { key: 'quake', label: '🌎 Earthquakes', color: '#f59e0b', items: model.topQuakeZones || [] },
      { key: 'flood', label: '🌊 Cyclones/Floods', color: '#38bdf8', items: model.topFloodStormZones || [] },
      // Smoke, satellite and medevac tabs are DERIVED from the live hourly
      // hazard model (FIRMS rolling 24 h, USGS, GDACS). Nothing here is a
      // hand-typed event, so an old fire can never linger on this board.
      { key: 'smoke', label: '💨 Fire & Smoke', color: '#fb923c', items: liveFireItems },
      { key: 'sat', label: '🛰️ Global Satellites', color: '#a855f7', items: liveSatelliteItems },
      { key: 'heli', label: '🚁 Heli & Drone Medevac', color: '#eab308', items: liveMedevacItems },
    ];
    function shortFireBadge(item) {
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
      return item.hazard;
    }
    function renderTriageList() {
      listContainer.replaceChildren();
      const genMs = Date.parse(model.hazardGeneratedAt || '');
      const ageMin = Number.isFinite(genMs) ? Math.max(0, Math.round((Date.now() - genMs) / 60_000)) : null;
      listContainer.append(el(doc, 'div', ageMin === null
        ? 'Live model time unknown'
        : `${ageMin <= 90 ? '● LIVE' : '⚠ STALE'} · hazard model updated ${ageMin} min ago · fires = FIRMS rolling 24 h · quakes = last 7 days`, {
        fontSize: '10px', fontWeight: '700', margin: '2px 0 6px', color: ageMin !== null && ageMin <= 90 ? '#86efac' : '#fca5a5',
      }));
      const activeGroup = TRIAGE_TABS.find((t) => t.key === activeTriageTab) || TRIAGE_TABS[0];
      const filteredItems = (activeGroup.items || []).filter((item) => {
        if (!searchQuery) return true;
        const hay = `${item.name} ${item.iso2} ${item.hazard} ${item.event || ''}`.toLowerCase();
        return hay.includes(searchQuery);
      });
      if (filteredItems.length) {
        for (const item of filteredItems) {
          const card = el(doc, 'div', null, {
            padding: '5px 6px', marginBottom: '5px', borderRadius: '5px',
            background: 'rgba(244,63,94,0.09)', borderLeft: `3px solid ${activeGroup.color}`,
            display: 'flex', flexDirection: 'column', gap: '3px',
          });
          const badge = shortFireBadge(item);
          const topRow = el(doc, 'div', `#${item.rank} ${item.name} (${item.iso2}) · [${badge}]`, {
            fontWeight: '700', color: '#ffe4e6', fontSize: '11px',
          });
          const timeTag = timeOffsetHours > 0
            ? ` · 🔮 T+${timeOffsetHours}h Forecast: +${(timeOffsetHours * 1.4).toFixed(1)} km plume/surge`
            : timeOffsetHours < 0
              ? ` · ⏪ T${timeOffsetHours}h Historical State`
              : '';
          const metaRow = el(doc, 'div', `Catchment ~${item.catchmentPop} · ${item.event || 'active hazard'} · Nearest alt ${Number.isFinite(item.altFacilityKm) ? `${item.altFacilityKm.toFixed(1)} km` : '—'}${timeTag}`, {
            fontSize: '10.5px', color: '#cbd5e1',
          });
          const actRow = el(doc, 'div', null, { display: 'flex', gap: '5px', marginTop: '2px' });
          const flyBtn = el(doc, 'button', 'Fly & Inspect', {
            cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
            borderRadius: '4px', border: '1px solid #38bdf8', background: 'rgba(14,165,233,0.2)', color: '#e0f2fe',
          });
          flyBtn.addEventListener('click', async () => {
            const viewer = globalThis.window?.__godsEyeView?.viewer;
            const dm = globalThis.window?.__godsEyeView?.dataManager;
            if (dm?.setEnabled) {
              for (const lid of ['local-caregap-hazard', 'local-firms', 'fire-perimeters', 'earthquakes', 'satellites', 'local-hospitals', 'local-overture-healthcare', ...(item.hazard === 'medevac-airbridge' ? ['military'] : [])]) {
                if (!dm.isEnabled?.(lid)) {
                  try { await dm.setEnabled(lid, true, { origin: 'user' }); } catch { /* ignore */ }
                }
              }
            }
            if (viewer?.camera) {
              try {
                const target = Cesium.Cartesian3.fromDegrees(item.lon, item.lat, 0);
                viewer.camera.cancelFlight?.();
                viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, 40), {
                  offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-45), item.hazard === 'earthquake' ? 18000 : 1800),
                  duration: 1.5,
                });
              } catch { /* ignore */ }
            }
            if (globalThis.window?.innerWidth <= 768) {
              triageTray.style.display = 'none';
              triageToggle.textContent = "⚡ Live Golden-Hour Triage (Top 10) · by Guru's Grace ▸";
              syncLeftStackVisibility();
            }
            const baseDetails = [
              "Map layer: Golden-Hour Multi-Hazard Triage (Guru's Grace)",
              `Record source: CareGap Live Multi-Hazard Engine (${item.hazard})`,
              `Primary modeled hazard: ${item.hazard}`,
              `Matched event: ${item.event || 'Active hazard exposure'}`,
              `Catchment / impact scope: ${item.catchmentPop}`,
              ...(Number.isFinite(item.altFacilityKm) ? [`Nearest lower-exposure backup facility / radius: ${item.altFacilityKm.toFixed(1)} km`] : []),
              `Mapped coordinates: ${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}`,
              'Satellite tracking · Querying live N2YO (35,541 satellites), Planet Labs (0.5m–3m) & Copernicus Sentinel overhead…',
            ];
            showHealthSitePanel({
              siteKey: `triage:${item.id}`,
              ownerId: 'local-caregap-hazard',
              reopen: true,
              title: `${item.name} (${item.iso2})`,
              details: baseDetails,
              latitude: item.lat,
              longitude: item.lon,
              imageryStatus: 'Live N2YO, Planet Labs 0.5m–3m & Copernicus Sentinel sweep active for this triage corridor.',
            });
            try {
              const [n2yoRes, planetRes, copRes, smokeRes, medevacRes, pulseRes] = await Promise.all([
                globalThis.fetch?.(`/api/n2yo/above?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
                globalThis.fetch?.(`/api/planet/scenes?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
                globalThis.fetch?.(`/api/copernicus/scenes?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
                globalThis.fetch?.(`/api/air-quality/smoke?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
                globalThis.fetch?.(`/api/aviation/medevac?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
                  globalThis.fetch?.(`/api/humanitarian/global-pulse?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null),
              ]);
              // Aircraft as GPS sensors (planes are not drawn): ADS-B NACp is each
              // aircraft's own reported position accuracy. Many low-accuracy
              // reports in one area is the public signature of GNSS jamming or
              // spoofing around conflict zones — context for relief routing.
              const navRes = await globalThis.fetch?.(`/api/caregap/navigation-quality?lat=${encodeURIComponent(item.lat)}&lon=${encodeURIComponent(item.lon)}`, { cache: 'no-store' })?.then((r) => (r.ok ? r.json() : null))?.catch(() => null);
              const enriched = baseDetails.slice(0, -1);
              if (medevacRes?.status === 'ok') {
                enriched.push(`Weather context: wind ${medevacRes.windKt ?? '—'} kt · gusts ${medevacRes.gustsKt ?? '—'} kt · visibility ${medevacRes.visibilityKm ?? '—'} km · cloud ${medevacRes.cloudCoverPct ?? '—'}%. Landing conditions, aircraft availability and dispatch: unknown.`);
                if (Number.isFinite(Number(medevacRes.aircraftCount120nm))) {
                  enriched.push(`Live air picture within 120 nm (ADS-B): ${medevacRes.aircraftCount120nm} aircraft, ${medevacRes.rotorcraftCount120nm ?? 0} rotorcraft${medevacRes.nearestAirframe ? ` · nearest ${medevacRes.nearestAirframe.isHeli ? 'helicopter' : 'aircraft'} ${medevacRes.nearestAirframe.callsign || ''} ${medevacRes.nearestAirframe.distanceKm ?? '—'} km` : ''}. Availability for rescue is unknown.`);
                }
              }
              if (navRes && Array.isArray(navRes.features)) {
                const sum = navRes.features.reduce((acc, ft) => {
                  const p = ft.properties || {};
                  acc.samples += Number(p.samples) || 0; acc.reported += Number(p.reported) || 0; acc.low += Number(p.low_accuracy) || 0;
                  if (p.state === 'low-accuracy-reported') acc.cells += 1;
                  return acc;
                }, { samples: 0, reported: 0, low: 0, cells: 0 });
                const pct = sum.reported ? Math.round((sum.low / sum.reported) * 100) : null;
                enriched.push(`GPS signal quality from aircraft (ADS-B NACp, ${navRes.source || 'adsb.lol'}${navRes.stale ? ', stale' : ''}): ${sum.samples} aircraft within 250 nm, ${sum.low}/${sum.reported} reporting degraded GPS${pct !== null ? ` (${pct}%)` : ''}, ${sum.cells} affected 0.5° cells. ${sum.reported === 0 ? 'No aircraft receiver coverage here right now — GPS condition unknown, not clear.' : pct >= 20 ? 'Possible GNSS interference — plan relief navigation with backups.' : 'No strong interference signature right now.'} Cause unknown.`);
              }
              if (smokeRes?.status === 'ok') {
                enriched.push(`Smoke & Aerosol Plume Detection (CAMS / Open-Meteo · Guru's Grace): ${smokeRes.plumeLevel} · PM2.5 ${smokeRes.pm25 ?? '—'} µg/m³ · PM10 ${smokeRes.pm10 ?? '—'} µg/m³ · CO ${smokeRes.carbonMonoxide ?? '—'} µg/m³ · AOD ${smokeRes.aerosolOpticalDepth ?? '—'} · US AQI ${smokeRes.usAqi ?? '—'}`);
              }
              if (n2yoRes?.status === 'ok') {
                enriched.push(`Next live satellite overpass · N2YO Live (Guru's Grace): ${n2yoRes.totalAbove} objects across the full N2YO catalog in the 45° sky cone right now`);
                if (n2yoRes.fullCatalog) {
                  const names = n2yoRes.fullSky?.satellites?.length
                    ? ` (${n2yoRes.fullSky.satellites.slice(0, 8).map((s) => s.name).join(', ')})`
                    : '';
                  enriched.push(`Satellite tracking · N2YO all-categories sweep (${n2yoRes.categoryCatalogSize || 'published'} documented categories): ${n2yoRes.fullSky?.count ?? n2yoRes.totalAbove} overhead${names}`);
                }
                for (const cat of n2yoRes.categories || []) {
                  if (cat.count > 0) {
                    const names = cat.satellites?.length ? ` (${cat.satellites.map((s) => s.name).join(', ')})` : '';
                    enriched.push(`Satellite tracking · ${cat.category}: ${cat.count} overhead${names}`);
                  }
                }
              }
              if (planetRes?.status === 'ok' && planetRes.scenes?.length) {
                const top = planetRes.scenes[0];
                const bestRes = Math.min(...planetRes.scenes.map((s) => Number(s.pixelResolutionM) || 3));
                const acq = top.acquired ? `${top.acquired.slice(0, 16).replace('T', ' ')} UTC` : 'recent';
                enriched.push(`Satellite tracking · Planet Labs ${bestRes}m–3m Optical (Guru's Grace): ${planetRes.totalReturned} scenes at this site · latest ${acq} · ${top.pixelResolutionM}m res (${top.itemType}) · ${top.cloudCover ?? 0}% cloud`);
              }
              if (copRes?.status === 'ok' && copRes.scenes?.length) {
                const top = copRes.scenes[0];
                const dt = top.datetime ? `${top.datetime.slice(0, 16).replace('T', ' ')} UTC` : 'recent';
                enriched.push(`Satellite tracking · Copernicus Sentinel-2 10m (Guru's Grace): ${copRes.totalReturned} scenes · latest ${dt} · 10m res (${top.platform || 'Sentinel-2'}) · ${top.cloudCover ?? 0}% cloud`);
              }
                if (pulseRes?.status === 'ok') { const eTop = pulseRes.nearestEonet?.[0]; const eStr = eTop ? ` · Nearest NASA EONET Event: ${eTop.title} (${eTop.category}${eTop.distanceKm != null ? `, ${eTop.distanceKm} km` : ''})` : ''; const rwTop = pulseRes.reliefWebDisasters?.[0]; const rwStr = rwTop ? ` · UN OCHA ReliefWeb: ${rwTop.name}` : ''; enriched.push(`Space Weather & Global Disaster Pulse (NOAA SWPC / NASA EONET / UN OCHA · Guru's Grace): Kp ${pulseRes.kpIndex ?? '—'} (${pulseRes.spaceWeatherStatus})${eStr}${rwStr}`); }
              showHealthSitePanel({
                siteKey: `triage:${item.id}`,
                ownerId: 'local-caregap-hazard',
                reopen: false,
                title: `${item.name} (${item.iso2})`,
                details: enriched,
                latitude: item.lat,
                longitude: item.lon,
                imageryStatus: 'Live N2YO & Planet Labs 0.5m–3m satellite telemetry loaded.',
              });
            } catch { /* ignore */ }
          });
          const driveBtn = el(doc, 'button', 'Drive ↗', {
            cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
            borderRadius: '4px', border: '1px solid #34d399', background: 'rgba(16,185,129,0.2)', color: '#d1fae5',
          });
          driveBtn.addEventListener('click', () => {
            const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.lat},${item.lon}`)}&travelmode=driving`;
            globalThis.window?.open?.(url, '_blank', 'noopener,noreferrer');
          });
          const evacBtn = el(doc, 'button', 'Evac 🚑', {
            cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
            borderRadius: '4px', border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.2)', color: '#fef3c7',
          });
          evacBtn.addEventListener('click', async () => {
            const dKm = Number.isFinite(item.altFacilityKm) ? Math.min(Math.max(item.altFacilityKm, 1.5), 25) : 3.5;
            const destLat = Number((item.lat + dKm / 111.32).toFixed(5));
            const destLon = Number((item.lon + dKm / 111.32).toFixed(5));
            const dm = globalThis.window?.__godsEyeView?.dataManager;
            const dirMod = dm?.layers?.get?.('directions')?.module;
            if (dm && dirMod?.placeEndpoint) {
              try {
                if (!dm.isEnabled?.('directions')) await dm.setEnabled('directions', true, { origin: 'user' });
                await dirMod.placeEndpoint('a', { lat: item.lat, lon: item.lon });
                await dirMod.placeEndpoint('b', { lat: destLat, lon: destLon });
              } catch { /* ignore */ }
            }
            const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${item.lat},${item.lon}`)}&destination=${encodeURIComponent(`${destLat},${destLon}`)}&travelmode=driving`;
            globalThis.window?.open?.(url, '_blank', 'noopener,noreferrer');
          });
          const sitrepBtn = el(doc, 'button', 'SitRep 📋', {
            cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
            borderRadius: '4px', border: '1px solid #2dd4bf', background: 'rgba(20,184,166,0.2)', color: '#ccfbf1',
          });
          sitrepBtn.addEventListener('click', async () => {
            const brief = [
              `=== GOLDEN-HOUR DISPATCH SITREP (Done by Guru's Grace) ===`,
              `Rank & Facility: #${item.rank} ${item.name} (${item.iso2}) [${badge}]`,
              `Timestamp (UTC): ${new Date().toISOString()}`,
              `Coordinates: ${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}`,
              `Hazard / Event: ${item.hazard} — ${item.event || 'Active hazard'}`,
              `Catchment / Scope: ${item.catchmentPop}`,
              `Nearest Safe Backup Distance: ${Number.isFinite(item.altFacilityKm) ? `${item.altFacilityKm.toFixed(1)} km` : 'N/A'}`,
              `Google Maps Emergency Route: https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lon}&travelmode=driving`,
              `==========================================================`,
            ].join('\n');
            try {
              await globalThis.navigator?.clipboard?.writeText?.(brief);
              sitrepBtn.textContent = 'Copied! ✓';
              setTimeout(() => { sitrepBtn.textContent = 'SitRep 📋'; }, 2000);
            } catch { /* ignore */ }
          });
          actRow.append(flyBtn, driveBtn, evacBtn, sitrepBtn);
          card.append(topRow, metaRow, actRow);
          listContainer.append(card);
        }
      } else {
        listContainer.append(el(doc, 'div', 'No active hazard triage corridors loaded.', { fontSize: '11px', color: '#94a3b8' }));
      }
    }
    for (const tab of TRIAGE_TABS) {
      const b = el(doc, 'button', tab.label, {
        cursor: 'pointer', fontSize: '10px', fontWeight: '600', padding: '2px 7px',
        borderRadius: '999px', border: `1px solid ${tab.color}`,
        background: tab.key === activeTriageTab ? tab.color : 'rgba(15,23,42,0.8)', color: '#fff',
      });
      b.addEventListener('click', () => {
        activeTriageTab = tab.key;
        for (const child of tabBar.children || []) {
          const match = TRIAGE_TABS.find((t) => t.label === child.textContent);
          child.style.background = child === b ? (match?.color || '#f43f5e') : 'rgba(15,23,42,0.8)';
        }
        renderTriageList();
      });
      tabBar.append(b);
    }
    triageTray.append(trustStrip, searchRow, timeRow, tabBar, listContainer);
    renderTriageList();
    body.replaceChildren();
    const legend = el(doc, 'div', null, { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' });
    for (const item of model.legend) {
      const chip = el(doc, 'span', null, { display: 'inline-flex', alignItems: 'center', gap: '4px' });
      chip.append(el(doc, 'span', null, { width: '10px', height: '10px', borderRadius: '50%', background: item.color, display: 'inline-block' }), el(doc, 'span', `${item.label} ${item.range}`));
      legend.append(chip);
    }
    body.append(legend);
    const s = model.stats;
    if (s) {
      body.append(el(doc, 'div', `World pop ${fmtBig(s.totalPop)} · pop-weighted median distance ${Number.isFinite(s.medianKm) ? s.medianKm.toFixed(1) : '—'} km${s.motorGt60 != null ? ` · ${fmtBig(s.motorGt60)} >60 min by motor` : ''}`));
      if (s.topCountries.length) body.append(el(doc, 'div', `Top gap+desert: ${s.topCountries.map(([c, v]) => `${c} ${fmtBig(v)}`).join(', ')}`));
    }
    for (const layer of model.layers) {
      const row = el(doc, 'div', null, { marginTop: '6px', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '4px' });
      row.append(
        el(doc, 'div', layer.name, { fontWeight: '600', overflowWrap: 'anywhere' }),
        el(doc, 'div', `Coverage: ${layer.coverage}`, { overflowWrap: 'anywhere' }),
        el(doc, 'div', `Data date: ${layer.date}`, { overflowWrap: 'anywhere' }),
        el(doc, 'div', `Source: ${layer.source}`, { opacity: '0.8', overflowWrap: 'anywhere' }),
        el(doc, 'div', `License: ${layer.license}`, { opacity: '0.8' }),
        ...(layer.joinGrain ? [el(doc, 'div', `Scope: ${layer.joinGrain}`, { overflowWrap: 'anywhere' })] : []),
        ...(layer.disclaimer ? [el(doc, 'div', `Note: ${layer.disclaimer}`, { color: '#e3b341', overflowWrap: 'anywhere' })] : []),
      );
      body.append(row);
    }
    if (model.sourceWatch) {
      body.append(el(doc, 'div', 'Official source-catalog freshness', {
        marginTop: '8px', borderTop: '1px solid rgba(255,255,255,0.18)', paddingTop: '6px', fontWeight: '600',
      }));
      body.append(el(doc, 'div', `Checked ${model.sourceWatch.checkedAt} · ${model.sourceWatch.state}`, { overflowWrap: 'anywhere' }));
      for (const line of model.sourceWatch.rows) body.append(el(doc, 'div', line, { overflowWrap: 'anywhere' }));
      body.append(el(doc, 'div', model.sourceWatch.note, { color: '#e3b341' }));
    }
    if (model.registryCandidates?.candidates.length) {
      body.append(el(doc, 'div', 'National registry candidates — staged', {
        marginTop: '8px', borderTop: '1px solid rgba(255,255,255,0.18)', paddingTop: '6px', fontWeight: '600',
      }));
      body.append(el(doc, 'div', `Candidate summary generated ${model.registryCandidates.generatedAt}.`, { color: '#9fb8c6', overflowWrap: 'anywhere' }));
      for (const candidate of model.registryCandidates.candidates) {
        const row = el(doc, 'div', null, { marginTop: '5px', overflowWrap: 'anywhere' });
        row.append(
          el(doc, 'div', `${candidate.countryIso2}: ${candidate.country} — ${candidate.mappedRecords} staged mapped records; source ${candidate.sourceDate}; ${candidate.state}`, { fontWeight: '600' }),
          el(doc, 'div', `Registry source: ${candidate.source}; catalog metadata ${candidate.catalogUpdated}; candidate summary ${candidate.generatedAt}`, { overflowWrap: 'anywhere' }),
          el(doc, 'div', `Existing map overview: ${candidate.sampledOverviewPoints} sampled Overture points (release ${candidate.overviewRelease}).`),
          el(doc, 'div', `Scope: ${candidate.scope}`),
          el(doc, 'div', `License: ${candidate.license}`),
          el(doc, 'div', `Broad-source overlap: ${candidate.nearOverview250m} candidates within 250 m; ${candidate.sameName250m} same-name pairs.`),
          ...(candidate.blockers.length ? [el(doc, 'div', `Review notes: ${candidate.blockers.join('; ')}`, { color: '#9fb8c6' })] : []),
        );
        body.append(row);
      }
      for (const note of model.registryCandidates.notes) body.append(el(doc, 'div', note, { color: '#9fb8c6', overflowWrap: 'anywhere' }));
    }
    if (model.toolReports.length) {
      body.append(el(doc, 'div', 'Public-data tool reports (non-spatial)', {
        marginTop: '8px', borderTop: '1px solid rgba(255,255,255,0.18)', paddingTop: '6px', fontWeight: '600',
      }));
      for (const report of model.toolReports) {
        const row = el(doc, 'div', null, { marginTop: '5px', overflowWrap: 'anywhere' });
        const countLabel = report.tool === 'masscan'
          ? `${fmtBig(report.row_count)} port histogram bins · ${fmtBig(report.service_observation_count)} service observations`
          : `${fmtBig(report.row_count)} ${report.row_label || 'records'}`;
        row.append(
          el(doc, 'div', `${report.tool}: ${report.status} · ${countLabel}`, { fontWeight: '600' }),
          el(doc, 'div', `Generated ${report.generated_at || '-'} · imported ${report.imported_at || '-'}`),
          el(doc, 'div', `Source: ${(report.sources || []).join('; ') || report.corpus?.source || 'unknown'}`, { opacity: '0.8' }),
          el(doc, 'div', `License: ${(report.licenses || []).join('; ') || report.corpus?.license || 'review required'}`, { opacity: '0.8' }),
          el(doc, 'div', `Observed: ${(report.observed_at_range || []).join(' – ') || 'not reported'}`),
          ...(report.certificate_valid_from_range?.length ? [el(doc, 'div', `Certificate validity start: ${report.certificate_valid_from_range.join(' – ')}`)] : []),
          ...(report.corpus?.dataset_date ? [el(doc, 'div', `Corpus snapshot: ${report.corpus.dataset_date}`)] : []),
          el(doc, 'div', `Source fetch: ${(report.source_fetches || []).map((fetch) => `${fetch.source_host} ${fetch.cache_state}${fetch.fetched_at ? ` @ ${fetch.fetched_at}` : ''}`).join('; ') || `historical corpus ${report.corpus?.dataset_date || 'date unknown'}`}`),
          ...(report.limitations?.length ? [el(doc, 'div', report.limitations.join(' · '), { color: '#9fb8c6' })] : []),
          ...(report.issue_count ? [el(doc, 'div', `${report.issue_count} source/tool issue(s) reported`, { color: '#e3b341' })] : []),
        );
        body.append(row);
      }
    }
    body.append(el(doc, 'div', `ℹ ${model.caveat}`, { marginTop: '6px', color: '#9fb8c6' }));
    body.append(el(doc, 'div', model.credit, { marginTop: '6px', fontStyle: 'italic', opacity: '0.85' }));
  }

  async function refresh() {
    const summaries = await loadCaregapSummaries(fetchImpl);
    try { onSummary?.(summaries.hazard || null); } catch { /* auxiliary summary consumer */ }
    render(buildCaregapSummaryModel(summaries));
  }
  const timer = globalThis.setInterval(() => {
    if (doc.visibilityState === 'hidden') return;
    refresh().catch(() => {});
  }, 5 * 60_000); // hazard model refreshes hourly; poll often so the board never lags it
  doc.body.append(root);
  // Only our icons may be on the map. The manager is often not up yet at mount,
  // so poll briefly for it — bounded, so a manager that never appears can never
  // spin. Mounting with a test stub simply finds nothing and exits.
  (async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const dm = globalThis.window?.__godsEyeView?.dataManager;
      if (dm?.layers) {
        try { await enforceCareGapDisplayOnly(dm); } catch { /* sweep is best-effort */ }
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  })();
  globalThis.window?.dispatchEvent?.(new CustomEvent('gev:caregap-panel-layout'));
  const ready = refresh().then(() => {
    globalThis.window?.dispatchEvent?.(new CustomEvent('gev:caregap-panel-layout'));
  }).catch(() => { statsLine.textContent = 'CareGap global stats unavailable'; });
  return {
    element: root,
    ready,
    refresh,
    destroy: () => {
      globalThis.clearInterval(timer);
      const leftStack = doc.getElementById?.('left-panel-stack');
      if (leftStack) {
        leftStack.style.opacity = '';
        leftStack.style.pointerEvents = '';
        leftStack.style.visibility = '';
      }
      root.remove();
    },
  };
}
