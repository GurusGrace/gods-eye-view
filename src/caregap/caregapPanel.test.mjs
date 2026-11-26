import test from 'node:test';
import assert from 'node:assert/strict';
import { caregapPopupLines, isCaregapLayer } from './caregapPopup.js';
import { buildCaregapSummaryModel, caregapGlobalStatsLine, CAREGAP_CREDIT, loadCaregapSummaries, mountCaregapPanel } from './caregapPanel.js';

test('caregap popup shows band, population, nearest facility and sources', () => {
  const lines = caregapPopupLines({ iso3: 'NPL', access_band: 'gap', dist_km: 13.43, pop: 30797, facilities_within_10km: 0, pop_source: 'WorldPop', motor_min: 52.9, walk_min: 288, traveltime_source: 'MAP' }, 'local-caregap-traveltime');
  assert.equal(lines[0], 'Gap (10-20 km) · NPL');
  assert.ok(lines.includes('Population ~30.8k'));
  assert.ok(lines.includes('Nearest facility 13.4 km (straight line)'));
  assert.ok(lines.some((l) => l.includes('53 min motor / 288 min walk')));
  assert.ok(lines.at(-1).startsWith('Sources: WorldPop; MAP'));
});

test('caregap layer detection and missing properties', () => {
  assert.ok(isCaregapLayer('local-caregap-pop'));
  assert.ok(!isCaregapLayer('local-dams'));
  assert.deepEqual(caregapPopupLines({}, 'local-caregap-pop'), []);
});

test('network context popup keeps city aggregate context separate from facility connectivity', () => {
  const lines = caregapPopupLines({
    city: 'Kathmandu', iso: 'NP', join_grain: 'city', peeringdb_fac_count: 8,
    peeringdb_ix_count: 2, connectivity_tier: 'unknown', as_of: '2026-10-11',
    source: ['peeringdb'], license: ['PeeringDB data terms'],
    disclaimer: 'City aggregate from PeeringDB registry; not a scan of this facility.',
  }, 'local-caregap-fac-netctx');
  assert.ok(lines.includes('Kathmandu · NP'));
  assert.ok(lines.includes('Registry aggregation: city'));
  assert.ok(lines.includes('PeeringDB facilities in aggregate: 8'));
  assert.ok(lines.includes('Source: peeringdb'));
});

test('summary model computes global stats with caveat and credit', () => {
  const model = buildCaregapSummaryModel({ pop: { total_pop: 1000, pop_by_band: { gap: 100, desert: 74 }, pct_pop_in_gap_plus_desert: 17.4, created: '2026-10-11T22:36:17' } });
  assert.equal(model.credit, CAREGAP_CREDIT);
  assert.match(model.credit, /Guru's Grace/);
  assert.equal(model.layers[0].date, '2026-10-11');
  assert.match(caregapGlobalStatsLine(model), /^17\.4% .*recorded healthcare POI/);
  assert.equal(caregapGlobalStatsLine(buildCaregapSummaryModel({})), 'CareGap global stats unavailable');
});

test('Overture overview reports sampled map points separately from source rows', () => {
  const model = buildCaregapSummaryModel({
    overture: {
      overview_points: 38238,
      total_rows: 5202717,
      countries: 238,
      overview_country_codes: 230,
      cell_deg: 0.3,
      release: '2026-09-23.1',
    },
  });
  const layer = model.layers[0];
  assert.equal(layer.name, 'Global health POI overview (sampled)');
  assert.match(layer.coverage, /38\.2k overview points from 5\.2M broad POIs/);
  assert.match(layer.coverage, /230 codes represented; source catalog 238 countries/);
  assert.match(layer.source, /one best-confidence POI per 0\.3° cell/);
  assert.match(layer.date, /2026-09-23\.1/);
});

test('hazard summary keeps source timestamps, profile and missing-lightning state visible', () => {
  const model = buildCaregapSummaryModel({
    hazard: {
      generated_at: '2026-10-13T07:29:33Z',
      inputs: {
        facility_profile: 'core',
        facilities: 1573781,
        source_status: {
          usgs: 'live',
          nhc: 'live',
          firms_at: '2026-10-13T07:28:40Z',
          footprints_mtime: '2026-10-13T07:29:01Z',
          lightning: 'not used: raster density only',
        },
      },
      counts: { facilities_exposed: 9534 },
    },
  });
  const layer = model.layers[0];
  assert.equal(layer.date, '2026-10-13T07:29:33Z');
  assert.equal(layer.facilityProfile, 'core');
  assert.match(layer.source, /FIRMS 2026-10-13T07:28:40Z/);
  assert.match(layer.source, /GDACS footprints 2026-10-13T07:29:01Z/);
  assert.match(layer.sourceStatus.lightning, /not used/);
});

test('source catalog watch distinguishes metadata freshness from activated data', () => {
  const model = buildCaregapSummaryModel({
    sourceWatch: {
      checked_at_utc: '2026-10-13T11:25:30Z', state: 'success',
      sources: {
        OVERTURE: { state: 'current', pinned_release: '2026-09-23.1', publisher_latest_release: '2026-09-23.1' },
        CHL: { state: 'newer_release_same_bytes_as_pinned', pinned_snapshot_date: '2026-09-10', publisher_latest_snapshot_date: '2026-10-06' },
        PER: { state: 'unavailable', pinned_snapshot_date: '2026-09-30' },
        BRA: { state: 'newer_release_available', pinned_snapshot_date: '2025-06', publisher_resource_updated_date: '2026-10-13', license_conflict: true,
          dataset_license_title: 'Creative Commons Attribution', portal_footer_license: 'Creative Commons Attribution-NoDerivatives 3.0' },
      },
    },
  });
  assert.equal(model.sourceWatch.checkedAt, '2026-10-13T11:25:30Z');
  assert.match(model.sourceWatch.rows[0], /OVERTURE: 2026-09-23\.1/);
  assert.match(model.sourceWatch.rows[1], /CHL: catalog date 2026-10-06; bytes match pinned 2026-09-10/);
  assert.match(model.sourceWatch.rows[2], /PER: catalog unavailable/);
  assert.match(model.sourceWatch.rows[3], /BRA: source date 2026-10-13; license mismatch/);
  assert.match(model.sourceWatch.note, /Official publisher catalog metadata/);
});

test('summary loader prefers runtime-served local data so imports update an open app', async () => {
  const calls = [];
  const summaries = await loadCaregapSummaries(async (url, options) => {
    calls.push({ url: String(url), cache: options.cache });
    return String(url).startsWith('/src/data/local_data/')
      ? { ok: true, json: async () => ({ runtime: true }) }
      : { ok: false };
  });
  assert.equal(Object.keys(summaries).length, 8);
  assert.equal(summaries.sourceWatch.runtime, true);
  assert.equal(summaries.registryCandidates.runtime, true);
  assert.equal(calls.length, 8, 'successful live JSON avoids the bundled fallback');
  assert.ok(calls.every((call) => call.cache === 'no-cache'));
});

test('summary loader falls back to bundled JSON when the runtime file route is unavailable', async () => {
  const calls = [];
  const summaries = await loadCaregapSummaries(async (url, options) => {
    calls.push({ url: String(url), cache: options.cache });
    return String(url).startsWith('/src/data/local_data/')
      ? { ok: false }
      : { ok: true, json: async () => ({ bundled: true }) };
  });
  assert.equal(Object.keys(summaries).length, 8);
  assert.equal(summaries.sourceWatch.bundled, true);
  assert.equal(summaries.registryCandidates.bundled, true);
  assert.equal(calls.length, 16, 'each summary tries the runtime route then the build-time fallback');
  assert.ok(calls.every((call) => call.cache === 'no-cache'));
});

test('CareGap panel publishes the current hazard summary to a small independent consumer', async (t) => {
  class FakeElement {
    constructor() { this.children = []; this.style = {}; this.attributes = {}; this._text = ''; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = [...nodes]; this._text = ''; }
    addEventListener() {}
    setAttribute(key, value) { this.attributes[key] = value; }
    remove() {}
    set textContent(value) { this._text = String(value ?? ''); }
    get textContent() { return this._text + this.children.map((child) => child.textContent || '').join(''); }
  }
  const summary = {
    schema: 'caregap-live-hazard-impact/2.0',
    generated_at: '2026-11-02T09:34:46Z',
    counts: { facilities_exposed: 114536, catchment_pop_exposed: 627542955 },
    per_hazard: {
      wildfire: { facilities_exposed: 96320 },
      'GDACS storm/flood': { facilities_exposed: 17774 },
      earthquake: { facilities_exposed: 429 },
    },
    inputs: { facility_profile: 'core' },
  };
  let observed = null;
  const doc = { body: new FakeElement(), createElement: () => new FakeElement() };
  const panel = mountCaregapPanel({
    doc,
    onSummary: (value) => { observed = value; },
    fetchImpl: async (url) => ({
      ok: true,
      json: async () => String(url).includes('caregap-hazard-global.summary.json') ? summary : {},
    }),
  });
  t.after(() => panel.destroy());
  await panel.refresh();
  assert.equal(observed, summary);
});

test('CareGap panel ready promise resolves after its first hazard summary has been published', async (t) => {
  class FakeElement {
    constructor() { this.children = []; this.style = {}; this.attributes = {}; this._text = ''; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = [...nodes]; this._text = ''; }
    addEventListener() {}
    setAttribute(key, value) { this.attributes[key] = value; }
    remove() {}
    set textContent(value) { this._text = String(value ?? ''); }
    get textContent() { return this._text + this.children.map((child) => child.textContent || '').join(''); }
  }
  let published = false;
  const doc = { body: new FakeElement(), createElement: () => new FakeElement() };
  const panel = mountCaregapPanel({
    doc,
    onSummary: (summary) => { published = Boolean(summary?.generated_at); },
    fetchImpl: async (url) => ({
      ok: true,
      json: async () => String(url).includes('caregap-hazard-global.summary.json')
        ? { generated_at: '2026-11-02T09:34:46Z', counts: { facilities_exposed: 1 } }
        : {},
    }),
  });
  t.after(() => panel.destroy());
  await panel.ready;
  assert.equal(published, true);
});

test('network context summary exposes actual dump date, license and city-level caveat', () => {
  const model = buildCaregapSummaryModel({
    netctx: {
      pdb_facilities: 5885,
      countries: 147,
      source: 'PeeringDB public dump',
      source_snapshot_at: '2026-10-11T20:30:26Z',
      license: 'PeeringDB Acceptable Use / data terms (attribution)',
      join_grain: 'city aggregate; Nepal facility sidecar retained separately',
      disclaimer: 'Registry context is not a scan or evidence of connectivity at an individual care facility.',
    },
  });
  const layer = model.layers[0];
  assert.equal(layer.date, '2026-10-11T20:30:26Z');
  assert.equal(layer.source, 'PeeringDB public dump');
  assert.match(layer.license, /attribution/);
  assert.match(layer.joinGrain, /city aggregate/);
  assert.match(layer.disclaimer, /not a scan/);
});

test('network context scope and disclaimer are rendered in the panel', async (t) => {
  class FakeElement {
    constructor() { this.children = []; this.style = {}; this.attributes = {}; this._text = ''; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = [...nodes]; this._text = ''; }
    addEventListener() {}
    setAttribute(key, value) { this.attributes[key] = value; }
    remove() {}
    set textContent(value) { this._text = String(value ?? ''); }
    get textContent() { return this._text + this.children.map((child) => child.textContent || '').join(''); }
  }
  const doc = { body: new FakeElement(), createElement: () => new FakeElement() };
  const panel = mountCaregapPanel({
    doc,
    fetchImpl: async (url) => ({
      ok: true,
      json: async () => String(url).includes('network-context-global')
        ? { pdb_facilities: 8, countries: 1, source_snapshot_at: '2026-10-11T20:30:26Z',
            source: 'PeeringDB public dump', license: 'PeeringDB terms',
            join_grain: 'city aggregate', disclaimer: 'Not evidence of connectivity at an individual care facility.' }
        : String(url).includes('caregap-registry-candidates')
          ? { schema: 'caregap-registry-candidate-status/1', generated_at: '2026-10-13T13:10:00Z', notes: ['Do not add candidate counts to sample counts.'], candidates: [
              { country_iso2: 'PE', country: 'Peru', source_date: '2026-09-30', catalog_metadata_updated: 'unknown', candidate_generated_at: '2026-10-13T12:54:28Z', mapped_candidate_records: 22947, state: 'staged_candidate_needs_review_not_activated', on_map: false, national_baseline_changed: false, license: 'ODC-By-1.0', source: 'RENIPRESS', scope_note: 'National registry; dated authorization only.', overview_sample_points: 391, overview_release: '2026-09-23.1', candidate_points_near_baseline_250m: 20296, same_name_near_baseline_250m: 5756, activation_blockers: ['Dictionary conflict remains.'] },
            ] }
        : String(url).includes('caregap-registry-source-watch')
          ? { checked_at_utc: '2026-10-13T11:25:30Z', state: 'success', sources: {
              CHL: { state: 'newer_release_same_bytes_as_pinned', pinned_snapshot_date: '2026-09-10', publisher_latest_snapshot_date: '2026-10-06' },
            } }
        : {},
    }),
  });
  t.after(() => panel.destroy());
  await panel.refresh();
  assert.match(panel.element.textContent, /Scope: city aggregate/);
  assert.match(panel.element.textContent, /Not evidence of connectivity at an individual care facility/);
  assert.match(panel.element.textContent, /Official source-catalog freshness/);
  assert.match(panel.element.textContent, /Official publisher catalog metadata/);
  assert.match(panel.element.textContent, /National registry candidates — staged/);
  assert.match(panel.element.textContent, /PE: Peru — 22\.9k staged mapped records; source 2026-09-30/);
  assert.match(panel.element.textContent, /Existing map overview: 391 sampled Overture points/);
  assert.match(panel.element.textContent, /20\.3k candidates within 250 m; 5\.8k same-name pairs/);
  assert.match(panel.element.textContent, /verified public datasets and live APIs/);
});

test('tool report summaries stay non-spatial and retain source timestamps and limitations', () => {
  const model = buildCaregapSummaryModel({
    tools: {
      reports: {
        shodan: {
          tool: 'shodan', status: 'PARTIAL', active_scans: false, row_count: 3,
          generated_at: '2026-10-13T10:00:00Z', imported_at: '2026-10-13T10:01:00Z',
          sources: ['Cert Spotter public CT', 'https://rdap.org/autnum/64500'],
          licenses: ['Not verified; review source terms before redistribution'],
          observed_at_range: ['2026-10-01', '2026-10-02'],
          limitations: ['Certificate names can be stale', 'No per-host IP discovery'],
        },
          masscan: {
            tool: 'masscan', status: 'COMPLETE', active_scans: false, row_count: 72,
            row_label: 'port histogram bins', service_observation_count: 1015,
            generated_at: '2026-10-12T12:35:41Z', sources: ['Scans.io LZR1 historical corpus'],
            licenses: ['Non-commercial use only; redistribution terms unresolved'],
            corpus: { dataset_date: '2020-08' }, limitations: ['Historical observations only'],
          },
        rejected: { tool: 'other', active_scans: true },
      },
    },
  });
  assert.equal(model.toolReports.length, 2);
  assert.equal(model.toolReports.find((report) => report.tool === 'shodan').row_count, 3);
  const masscan = model.toolReports.find((report) => report.tool === 'masscan');
  assert.equal(masscan.row_label, 'port histogram bins');
  assert.equal(masscan.service_observation_count, 1015);
});

test('Overture overview is clearly separated from gap cells and full source rows', () => {
  const model = buildCaregapSummaryModel({
    overture: {
      overview_points: 38238,
      total_rows: 5202717,
      countries: 238,
      cell_deg: 0.3,
      release: '2026-09-23.1',
    },
  });
  const layer = model.layers[0];
  assert.equal(layer.name, 'Global health POI overview (sampled)');
  assert.match(layer.coverage, /38\.2k overview points from 5\.2M broad POIs/);
  assert.match(layer.source, /one best-confidence POI per 0\.3° cell/);
  assert.match(layer.date, /2026-09-23\.1/);
});

test('core profile is labelled and older travel-time totals are not mixed into it', () => {
  const model = buildCaregapSummaryModel({
    pop: { facility_profile: 'core', facility_source_sha256: 'new', total_pop: 1000, pct_pop_in_gap_plus_desert: 12.4, pop_by_band: {gap: 100, desert: 24}, license_statement: 'See provenance' },
    traveltime: {motor_min: {gt60_pop: 999}},
  });
  assert.match(caregapGlobalStatsLine(model), /documented general\/acute care location/);
  assert.equal(model.stats.motorGt60, null);
  assert.equal(model.layers[0].license, 'See provenance');
  assert.match(model.layers[1].name, /older published baseline/);
  const compatible = buildCaregapSummaryModel({pop:{facility_profile:'core',facility_source_sha256:'same'},traveltime:{facility_profile:'core',facility_source_sha256:'same',motor_min:{gt60_pop:10}}});
  assert.equal(compatible.stats.motorGt60,10);
});

test('hazard popup shows model fields and separates event from facility provenance', () => {
  const lines = caregapPopupLines({
    risk_band: 'high', iso2: 'NP', hazard: 'earthquake', event: 'M5.2 Nepal', severity: 0.375,
    hazard_km: 12.34, facility_status: 'unknown', estimate: 'exposure_estimate_not_confirmed_impact',
    name: 'Example Hospital', category: 'hospital',
  }, 'local-caregap-hazard');
  assert.ok(lines.some((line) => line.startsWith('Exposure priority: high')));
  assert.ok(lines.includes('Primary modeled hazard: earthquake'));
  assert.ok(lines.includes('Matched event: M5.2 Nepal'));
  assert.ok(lines.includes('Modeled severity: 0.375'));
  assert.ok(lines.includes('Modeled hazard distance: 12.3 km'));
  assert.ok(lines.includes('Model type: hazard exposure estimate'));
  assert.ok(lines.includes('Event source: USGS earthquake feed'));
  assert.ok(!lines.some((line) => /Overture|NASA FIRMS|GDACS/.test(line)));
});

test('hazard popup maps only present event types to their event sources', () => {
  for (const [hazard, source] of [
    ['wildfire', 'NASA FIRMS active-fire feed'],
    ['GDACS storm/flood', 'GDACS storm/flood footprints'],
    ['NHC cyclone', 'NOAA NHC cyclone feed'],
  ]) {
    const lines = caregapPopupLines({ hazard }, 'local-caregap-hazard');
    assert.deepEqual(lines, [`Primary modeled hazard: ${hazard}`, `Event source: ${source}`]);
  }
});

test('model severity and country do not imply fire type or containment',()=>{
  for(const severity of [.1,.3,.8])for(const iso2 of ['IN','DE','US']){
    const lines=caregapPopupLines({hazard:'wildfire',severity,iso2,facility_status:'operational'},'local-caregap-hazard');
    assert.ok(lines.includes('Reason: Modelled proximity to satellite thermal detections'));
    assert.ok(lines.includes('Fire type, containment and on-site effects: unknown'));
    assert.ok(lines.includes('Facility operational status: unknown (not verified by hazard model)'));
    assert.ok(!lines.some(line=>/contained|Factory|Crop|HVAC|industrial|Facility status: operational/.test(line)));
  }
});

test('source confidence is not presented as coordinate precision',()=>{
  const lines=caregapPopupLines({confidence:.97},'local-overture-healthcare');
  assert.ok(lines.includes('Source-reported confidence: 0.97 (not a positional accuracy measure)'));
});

test('hazard popup omits absent or malformed model values without inventing attribution', () => {
  const lines = caregapPopupLines({ severity: 'bad', hazard_km: null }, 'local-caregap-hazard');
  assert.deepEqual(lines, []);
});

test('shodan panel renders all supplied limitations including certificate-only scope', async () => {
  class FakeElement {
    constructor() { this.children = []; this.style = {}; this.attributes = {}; this._text = ''; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = [...nodes]; this._text = ''; }
    addEventListener() {}
    setAttribute(key, value) { this.attributes[key] = value; }
    remove() {}
    set textContent(value) { this._text = String(value ?? ''); }
    get textContent() { return this._text + this.children.map((child) => child.textContent || '').join(''); }
  }
  const limitations = [
    'Certificate names can be stale',
    'No per-host IP discovery',
    'Public certificate-transparency and RDAP sources only',
    'CERTIFICATE_ONLY: no port/product dataset supplied; fields remain null',
  ];
  const doc = { body: new FakeElement(), createElement: () => new FakeElement() };
  const panel = mountCaregapPanel({
    doc,
    fetchImpl: async (url) => ({
      ok: true,
      json: async () => String(url).includes('public-data-tools')
        ? { reports: { shodan: { tool: 'shodan', status: 'PARTIAL', active_scans: false, row_count: 0, limitations } } }
        : {},
    }),
  });
  await panel.refresh();
  assert.match(panel.element.textContent, /CERTIFICATE_ONLY: no port\/product dataset supplied; fields remain null/);
  panel.destroy();
});
