import { createLocalGeoJsonLayer } from './localGeojsonCore.js';
import { INFRASTRUCTURE_DATA_URLS } from '../sources/infrastructureData.js';

/**
 * Create fresh datacenter and dam layers without starting or loading them.
 * @param {object} services Caller-owned context, overlay and render operations.
 * @returns {object[]} Datacenters then dams, with stable standalone identities.
 */
export function createInfrastructureLayers(services) {
  const datacentersUrl = INFRASTRUCTURE_DATA_URLS['local-datacenters'];
  const damsUrl = INFRASTRUCTURE_DATA_URLS['local-dams'];
  const datacenters = createLocalGeoJsonLayer(
    {
      id: 'local-datacenters',
      url: datacentersUrl,
      name: 'Datacenters',
      color: '#00ffff', // Cyan
      icon: '▣',
      source: 'Local',
      osmDerived: true,
      labels: true,
      labelMax: 700,
      labelGridPx: 138,
    },
    services,
  );

  const dams = createLocalGeoJsonLayer(
    {
      id: 'local-dams',
      url: damsUrl,
      name: 'Dams',
      color: '#0088ff', // Blue
      icon: '▰',
      source: 'USACE',
      osmDerived: true,
      labels: true,
      labelMax: 900,
      labelGridPx: 132,
    },
    services,
  );

  // CareGap (Sapphire Health): real HDX/OSM Nepal health facilities (ODbL).
  const hospitals = createLocalGeoJsonLayer(
    {
      id: 'local-hospitals',
      url: INFRASTRUCTURE_DATA_URLS['local-hospitals'],
      name: 'Nepal health facilities',
      color: '#ff3b6b',
      icon: '+',
      source: "HDX/OSM · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 600,
      labelGridPx: 140,
    },
    services,
  );

  // CareGap Access Gap: NPL gap+desert + SSA HIGH-15 desert cells (>=20 km)
  // straight-line from nearest facility (build_access_gap.py; no pop weighting).
  // Full SSA gap+desert research file: caregap-deserts-SSA.geojsonl (not wired).
  const caregap = createLocalGeoJsonLayer(
    {
      id: 'local-caregap',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap'],
      name: 'Nepal + selected SSA access-gap cells',
      color: '#ffb000',
      icon: '!',
      source: "CareGap · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );

  // CareGap pop-ranked deserts, GLOBAL overview: top 32k gap/desert 0.05deg cells (>=10 km straight-line
  // to nearest Overture 2026-09-23.1 + OSM/HOT facility) with GHSL GHS-POP 2025 1km pop (CC BY 4.0),
  // plus NPL rows (WorldPop) kept verbatim. File: global/caregap-deserts-global-pop.geojsonl.
  // Build: data/global/build_global_gap_v2.py (17.4% world pop in gap+desert; China low-confidence).
  const caregapPop = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-pop',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-pop'],
      name: 'Global population-weighted access-gap cells',
      color: '#ff6a00',
      icon: '!',
      source: "CareGap/WorldPop · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );


  // CareGap travel-time, GLOBAL: same cells as local-caregap-pop (global overview + NPL rows), enriched with
  // MAP Weiss et al. 2020 motor/walk minutes (CC BY). File: global/caregap-deserts-global-traveltime.geojsonl.
  const caregapTravel = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-traveltime',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-traveltime'],
      name: 'Global travel-time gap model',
      color: '#9b59ff',
      icon: '!',
      source: "CareGap/MAP Weiss 2020 · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );


  // CareGap dam downstream: GDW v1.0 x HydroRIVERS exposure (desert+gap pop),
  // GLOBAL: all 41,106 traced GDW dams vs global facilities + GHSL gap/desert cells; UI = top 12k by desert pop.
  // File: global/caregap-dam-downstream-global-top.geojsonl. Aggregate only; open licenses.
  const caregapDam = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-dam-downstream',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-dam-downstream'],
      name: 'Global modeled dam-downstream exposure',
      color: '#0d9488',
      icon: '!',
      source: "CareGap/GDW+HydroRIVERS · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );

  // CareGap PeeringDB network-context, GLOBAL: NPL cell rows kept + 2,107 city aggregates (147 countries)
  // from the public PeeringDB fac/ix dump (no scans). File: global/network-context-global.geojsonl.
  const caregapNetctx = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-netctx',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-netctx'],
      name: 'Global network context (city aggregates)',
      color: '#2563eb',
      icon: '!',
      source: "CareGap/PeeringDB · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );

  // CareGap Overture healthcare, GLOBAL (Overture Places 2026-09-23.1, CDLA-Permissive/ODbL).
  // UI overview = one best-confidence broad health POI per 0.3deg cell (38,238 points from 5,202,717 rows).
  // The overview contains 230 country codes; the full source catalog covers 238 countries.
  // Global per-country parquet: data/global/overture/by_country/. 14-country detail files kept below.
  // Full per-country detail: local_data/hospitals/overture-healthcare/overture-healthcare-<ISO2>.geojsonl
  // Built by scripts/caregap/build_overture_hazard_layers.py.
  const overtureHealth = createLocalGeoJsonLayer(
    {
      id: 'local-overture-healthcare',
      url: INFRASTRUCTURE_DATA_URLS['local-overture-healthcare'],
      name: 'Global health POI overview (sampled)',
      color: '#22c55e',
      icon: '+',
      source: "Overture Places, broad categories · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 400,
      labelGridPx: 160,
    },
    services,
  );

  // CareGap GLOBAL hazard exposure overview. `priority_score` (also copied to the legacy
  // `people_at_risk` field) is an exposure-weighted ranking, not casualties or capacity.
  // `risk_band` buckets that score: high >=10,000, medium >=1,000, low otherwise.
  // The capped GeoJSONL is an overview; its generated summary carries current counts and provenance.
  // Facility operation, beds and route safety remain unknown; review is required.
  const caregapHazard = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-hazard',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-hazard'],
      name: 'Global modeled facility hazard exposure',
      color: '#dc2626',
      icon: '!',
      source: "CareGap/FIRMS+storms · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );


  // CareGap NPL facility-level PeeringDB network context (city join; no scans).
  // UI sample: facility-network-context-NPL-top.geojsonl (4000 feats, ~2.765 MB; 1560 PeeringDB hits + 2440 fill).
  const caregapFacNetctx = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-fac-netctx',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-fac-netctx'],
      name: 'NPL facility network context',
      color: '#7c3aed',
      icon: '!',
      source: "CareGap/PeeringDB · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );

  // CareGap India rejoin against Overture + government facilities (separate from the
  // gov-based IND rows in local-caregap-pop). File: caregap-deserts-IND-overture-merged-pop.geojsonl
  // (16,218 gap/desert cells; 1.86% pop in gap+desert, pop-weighted median 2.16 km).
  const caregapIndOverture = createLocalGeoJsonLayer(
    {
      id: 'local-caregap-ind-overture',
      url: INFRASTRUCTURE_DATA_URLS['local-caregap-ind-overture'],
      name: 'Care gap India (Overture facilities)',
      color: '#a855f7',
      icon: '!',
      source: "CareGap/WorldPop · CareGap — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 300,
      labelGridPx: 160,
    },
    services,
  );

  // Antarctic imagery-gap dossier: blurred/blanked/consumer-low-res Antarctic zones,
  // plus the sites where the open REMA scientific archive holds far better pixels.
  // File: antarctic/antarctic-imagery-gap.geojsonl
  const antarcticCensored = createLocalGeoJsonLayer(
    {
      id: 'local-antarctic-censored',
      url: INFRASTRUCTURE_DATA_URLS['local-antarctic-censored'],
      name: 'Antarctic imagery-gap dossier',
      color: '#38bdf8',
      icon: '✕',
      source:
        "REMA/PGC + N2YO live overhead · Antarctic dossier — by Guru's Grace (gods-eye-viewp25GurusGrace)",
      osmDerived: true,
      labels: true,
      labelMax: 60,
      labelGridPx: 132,
    },
    services,
  );

  return [datacenters, dams, hospitals, caregap, caregapPop, caregapTravel, caregapDam, caregapNetctx, caregapFacNetctx, overtureHealth, caregapHazard, caregapIndOverture, antarcticCensored];
}
