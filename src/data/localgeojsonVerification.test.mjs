import test from 'node:test';
import assert from 'node:assert/strict';
import { healthSiteIdentity } from '../caregap/healthSiteIdentity.js';
import {
  addHealthSiteFieldReport,
  healthSiteVerificationLines,
  levelHealthSelectionCamera,
  nearbyCameraEvidence,
  nearbyContextStoreEntities,
  activeSiteContextLines,
  searchRecentHealthSiteImagery,
  selectedHealthSiteDetails,
  siteImageryBox,
} from './localgeojsonCore.js';

test('ID-less global sites isolate field reports and never adopt a legacy empty-key report', () => {
  const previous = globalThis.localStorage;
  const values = new Map([['gev.health-site-field-reports.v1', JSON.stringify({'local-overture-healthcare:': [{claim:'operating',verifier:'Legacy',observedAt:'2026-10-14',note:'wrong shared key'}]})]]);
  globalThis.localStorage = { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v) };
  try {
    const props = {name:'Community Clinic'};
    const a = {latitude:27,longitude:85}, b = {latitude:28,longitude:85};
    const keyA = healthSiteIdentity('local-overture-healthcare',props,a);
    assert.notEqual(keyA,healthSiteIdentity('local-overture-healthcare',props,b));
    assert.equal(healthSiteIdentity('local-overture-healthcare',props),null);
    assert.equal(addHealthSiteFieldReport(keyA,{verifier:'Visitor A',claim:'visited'}),true);
    const linesA = selectedHealthSiteDetails(props,'local-overture-healthcare','Overture',a);
    const linesB = selectedHealthSiteDetails(props,'local-overture-healthcare','Overture',b);
    assert.ok(linesA.some(line => line.includes('Visitor A')));
    assert.ok(!linesB.some(line => line.includes('Visitor A')));
    assert.ok(![...linesA,...linesB].some(line => line.includes('Legacy')));
    assert.equal(healthSiteIdentity('local-hospitals',{id:'node/41'},a),'local-hospitals:node/41');
  } finally { if (previous === undefined) delete globalThis.localStorage; else globalThis.localStorage = previous; }
});

test('health-site card separates record provenance, presence and operation claims', () => {
  const lines = selectedHealthSiteDetails({
    name: 'Community Health Centre',
    source: 'HDX Nepal registry',
    operator: 'Health Service',
    phone: '+977-1-5550000',
    osm_id: 'node/41',
  }, 'local-hospitals', 'HDX/OSM');
  assert.ok(lines.some((line) => line.includes('HDX Nepal registry')));
  assert.ok(lines.some((line) => line.includes('Record source: HDX / OpenStreetMap')));
  assert.ok(lines.some((line) => line.includes('Provider/operator (source record): Health Service')));
  assert.ok(lines.some((line) => line.includes('Contact (source record)')));
  assert.ok(lines.some((line) => line.includes('Satellite basemap: available')));
});

test('selecting a health marker levels a rolled camera in place without a flight', () => {
  const calls = [];
  const camera = {
    heading: 1.2,
    pitch: -0.4,
    roll: Math.PI / 2,
    setView: (view) => calls.push(view),
    flyTo: () => assert.fail('health-point selection must not fly the camera'),
  };
  assert.equal(levelHealthSelectionCamera(camera), true);
  assert.deepEqual(calls, [{ orientation: { heading: 1.2, pitch: -0.4, roll: 0 } }]);
  assert.equal(levelHealthSelectionCamera({ roll: 0, setView: () => assert.fail('normal views stay untouched') }), false);
});

test('health evidence only accepts explicit, sourced, dated verification records', () => {
  const lines = healthSiteVerificationLines({
    verification_evidence: [
      { method: 'field_visit', source: 'district health office', observed_at: '2026-10-12', claim: 'building present' },
      { method: 'satellite_imagery', source: 'provider image archive', observed_at: '2026-10-10', claim: 'roof visible' },
      { method: 'public_camera', source: '', observed_at: 'today', claim: 'clinic visible' },
    ],
  }, 'local-hospitals');
  assert.ok(lines.some((line) => line.includes('physical site visit')));
  assert.ok(lines.some((line) => line.includes('satellite imagery')));
  assert.ok(!lines.some((line) => line.includes('clinic visible')));
  assert.ok(!lines.some((line) => line.includes('not independently verified')));
});

test('satellite or camera evidence never silently upgrades physical site presence', () => {
  const lines = healthSiteVerificationLines({
    verification_evidence: [
      { method: 'satellite_imagery', source: 'NASA HLS granule 123', observed_at: '2026-10-12', claim: 'building roof visible' },
      { method: 'public_camera', source: 'city transport camera', observed_at: '2026-10-13T09:00:00Z', claim: 'street scene visible' },
    ],
  }, 'local-hospitals');
  assert.ok(!lines.some((line) => line.startsWith('Physical site presence:')));
  assert.ok(lines.some((line) => line.includes('NASA HLS granule 123')));
  assert.ok(lines.some((line) => line.includes('city transport camera')));
});

test('nearby CCTV matches include distance and feed health but are not site verification', () => {
  const matches = nearbyCameraEvidence(
    { latitude: 27, longitude: 85 },
    [
      { id: 'cam-1', name: 'Main Road', city: 'Town', provider: 'Transport Dept', lat: 27.001, lon: 85, health: { status: 'online', updatedAt: 1791800000000 } },
      { id: 'cam-far', lat: 28, lon: 85 },
      { id: 'bad', lat: null, lon: 85 },
    ],
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].status, 'online');
  assert.equal(matches[0].provider, 'Transport Dept');
  assert.ok(matches[0].distanceKm > 0.1 && matches[0].distanceKm < 0.12);
  assert.deepEqual(nearbyCameraEvidence({ latitude: null, longitude: 85 }, [{ lat: 27, lon: 85 }]), []);
});

test('site imagery query opens the existing NASA archive for a bounded 10 km box', async () => {
  const box = siteImageryBox(27, 85);
  assert.ok(box.north > 27 && box.south < 27 && box.east > 85 && box.west < 85);
  assert.equal(siteImageryBox(86, 85), null);
  assert.equal(siteImageryBox(Number.NaN, 85), null);
  let enabled = false;
  let searchedBox = null;
  const manager = {
    layers: new Map([['recent-imagery', { module: { setBox(value) { searchedBox = value; return true; } } }]]),
    isEnabled() { return enabled; },
    async setEnabled(id, next) { assert.equal(id, 'recent-imagery'); enabled = next; return true; },
  };
  const result = await searchRecentHealthSiteImagery(manager, 27, 85);
  assert.equal(result.ok, true);
  assert.equal(enabled, true);
  assert.deepEqual(searchedBox, box);
  assert.match(result.message, /NASA CMR\/GIBS/);
  assert.match(result.message, /Sentinel-2\/Landsat HLS 30 m/);
});

test('selected-site context reports live app layer status and exact image readout', () => {
  const timestamp = Date.parse('2026-10-13T09:15:00Z');
  const manager = {
    layers: new Map([
      ['satellites', { module: { getStats: () => ({ lastUpdate: timestamp }) } }],
      ['weather-satellite', { module: { getStats: () => ({ observedAt: '2026-10-13T09:10:00Z', stale: false }) } }],
      ['recent-imagery', { module: { getStats: () => ({}), getSnapshot: () => ({ box: { west: 84, east: 86, south: 26, north: 28 }, focus: { day: '2026-10-12', product: 'S30' }, readout: 'Oct 12 · Sentinel-2 via HLS · 30 m · 8% scene cloud' }) } }],
    ]),
    isEnabled: () => true,
  };
  const { lines } = activeSiteContextLines(27, 85, manager);
  assert.ok(lines.some((line) => line.includes('Satellite tracking layer: enabled')));
  assert.ok(lines.some((line) => line.includes('Weather satellite layer: enabled · imagery time 2026-10-13T09:10:00Z')));
  assert.ok(lines.some((line) => line.includes('Oct 12 · Sentinel-2 via HLS · 30 m · 8% scene cloud')));
});

test('field report is attributed, timestamped, and labeled as unaudited local evidence', () => {
  const previous = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  try {
    assert.equal(addHealthSiteFieldReport('local-hospitals:node/41', {
      verifier: 'Mira', claim: 'operating', note: 'Doors open at 09:00', observedAt: '2026-10-13T09:00:00Z',
    }), true);
    const lines = selectedHealthSiteDetails({ name: 'Community Health Centre', osm_id: 'node/41' }, 'local-hospitals');
    assert.ok(lines.some((line) => line.includes('Physical site presence: user-reported visit')));
    assert.ok(lines.some((line) => line.includes('Field report: reported operating')));
    assert.ok(lines.some((line) => line.includes('Mira')));
    assert.ok(lines.some((line) => line.includes('Visit note: Doors open at 09:00')));
    assert.equal(addHealthSiteFieldReport('local-hospitals:node/41', { verifier: '', claim: 'visited' }), false);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});

test('consolidated marker lists co-located sub-markers and nearby cross-layer entities', () => {
  const lines = selectedHealthSiteDetails({
    name: 'Austin Medical Center',
    category: 'hospital',
    source: 'Overture Places',
    __coLocatedRecords: [
      { name: 'Austin Specialty Clinic', category: 'clinic', phone: '+1-512-555-0199', source: 'Overture Places' },
    ],
  }, 'local-overture-healthcare', 'Overture');
  assert.ok(lines.some((line) => line.includes('Consolidated location marker: 2 co-located records at this site')));
  assert.ok(lines.some((line) => line.includes('Sub-marker 2: Austin Specialty Clinic · clinic · +1-512-555-0199')));

  const store = {
    entities: new Map([
      ['local-overture-healthcare:1', { id: 'local-overture-healthcare:1', layerId: 'local-overture-healthcare', layerName: 'Global health POI overview', label: 'Austin Medical Center', latitude: 30.2672, longitude: -97.7431 }],
      ['local-caregap-netctx:2', { id: 'local-caregap-netctx:2', layerId: 'local-caregap-netctx', layerName: 'Global network context', label: 'Austin · US', source: 'PeeringDB', latitude: 30.2672, longitude: -97.7431, properties: { join_grain: 'city' } }],
    ]),
  };
  const nearby = nearbyContextStoreEntities({ id: 'local-overture-healthcare:1', latitude: 30.2672, longitude: -97.7431 }, store);
  assert.equal(nearby.length, 1);
  assert.equal(nearby[0].label, 'Austin · US');
});
