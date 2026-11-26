import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quakeRadiusKm, extractQuakes, buildGridIndex, computeQuakeAlert, computeFireAlerts, toIso3, buildCaregapQuakeRecipe, haversineKm, ALERT_STATUS } from './lib.mjs';
import { pickCellFiles } from './data.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixture-quake.geojson', import.meta.url), 'utf8'));

test('radius formula', () => {
  assert.equal(quakeRadiusKm(5.4), 0);
  assert.equal(quakeRadiusKm(5.5), 50);
  assert.equal(quakeRadiusKm(6.5), 150);
  assert.equal(quakeRadiusKm(7.0), 225);
  assert.equal(quakeRadiusKm(7.5), 300);
  assert.equal(quakeRadiusKm(9.1), 300);
});

test('extractQuakes keeps M5.5+ and dedupes across feeds', () => {
  const q = extractQuakes([fixture, fixture]);
  assert.equal(q.length, 1);
  assert.equal(q[0].id, 'fixture001');
});

test('fixture quake aggregates cells and facilities within radius', () => {
  const [q] = extractQuakes([fixture]);
  const cells = buildGridIndex([
    { lat: 28.5, lon: 84.0, pop: 1000, band: 'desert', iso3: 'NPL' },
    { lat: 27.5, lon: 84.5, pop: 500, band: 'gap', iso3: 'NPL' },
    { lat: 26.0, lon: 84.0, pop: 9999, band: 'desert', iso3: 'IND' },
  ]);
  const fac = buildGridIndex([{ lat: 28.1, lon: 84.1, country: 'NPL' }, { lat: 20, lon: 80, country: 'IND' }]);
  const a = computeQuakeAlert(q, cells, fac, '2026-10-11T00:00:00Z');
  assert.equal(a.radius_km, 150);
  assert.equal(a.people_in_desert, 1000);
  assert.equal(a.people_in_gap, 500);
  assert.equal(a.facilities_in_radius, 1);
  assert.deepEqual(a.countries, ['NPL']);
  assert.equal(a.status, ALERT_STATUS);
  assert.equal(a.status, 'pending_human_review');
  const r = buildCaregapQuakeRecipe(a, 'caregap-quake-latest');
  assert.equal(r.id, 'caregap-quake-latest');
  assert.equal(r.layers.earthquakes, true);
  assert.equal(r.layers['local-caregap-pop'], true);
  assert.equal(r.cameraPath[1].lat, 28.0);
});

test('fires: 5 km facility buffer aggregated by country, no names', () => {
  const fac = buildGridIndex([{ lat: 0, lon: 30, country: 'UGA' }, { lat: 1, lon: 30, country: 'UGA' }]);
  const cells = buildGridIndex([{ lat: 0.02, lon: 30, pop: 300, band: 'desert', iso3: 'UGA' }]);
  const fires = [{ lat: 0.03, lon: 30 }, { lat: 5, lon: 5 }];
  assert.ok(haversineKm(0, 30, 0.03, 30) < 5);
  const r = computeFireAlerts(fires, fac, cells);
  assert.equal(r.facilities_within_buffer, 1);
  assert.equal(r.countries.length, 1);
  assert.equal(r.countries[0].country, 'UGA');
  assert.equal(r.countries[0].hotspots_near_facilities, 1);
  assert.equal(r.countries[0].desert_pop_near_hotspots, 300);
  assert.equal(r.status, 'pending_human_review');
  assert.equal(r.countries[0].status, 'pending_human_review');
  assert.ok(!JSON.stringify(r).includes('name'));
});

test('pickCellFiles prefers accel > overture-merged > plain, one per ISO', () => {
  const m = pickCellFiles(['access-gap-NGA-pop.geojsonl', 'access-gap-NGA-accel-pop.geojsonl', 'access-gap-PAK-pop.geojsonl', 'access-gap-PAK-overture-merged-pop.geojsonl', 'access-gap-AGO.geojsonl', 'access-gap-BRA-pop.geojsonl', 'access-gap-BRA-cnes-pop.geojsonl', 'access-gap-IND-gov-pop.geojsonl']);
  assert.equal(m.get('BRA'), 'access-gap-BRA-pop.geojsonl');
  assert.equal(m.get('IND'), 'access-gap-IND-gov-pop.geojsonl');
  assert.equal(m.get('NGA'), 'access-gap-NGA-accel-pop.geojsonl');
  assert.equal(m.get('PAK'), 'access-gap-PAK-overture-merged-pop.geojsonl');
  assert.equal(m.size, 4);
});
test('fire alerts: facility country names join ISO3 pop cells (regression: pop was 0)', () => {
  const fires = [{ lat: -6.0, lon: 35.0 }];
  const fac = buildGridIndex([{ lat: -6.01, lon: 35.0, country: 'Tanzania' }, { lat: -6.0, lon: 35.01, country: 'Zanzibar' }]);
  const cells = buildGridIndex([
    { lat: -6.0, lon: 35.02, pop: 1200, band: 'desert', iso3: 'TZA' },
    { lat: -5.99, lon: 35.0, pop: 800, band: 'gap', iso3: 'TZA' },
    { lat: -6.5, lon: 35.0, pop: 9999, band: 'gap', iso3: 'TZA' },
  ]);
  const r = computeFireAlerts(fires, fac, cells);
  assert.equal(r.countries.length, 1);
  const row = r.countries[0];
  assert.equal(row.country, 'TZA');
  assert.equal(row.facilities_within_buffer, 2);
  assert.equal(row.hotspots_near_facilities, 1);
  assert.equal(row.desert_pop_near_hotspots, 1200);
  assert.equal(row.gap_pop_near_hotspots, 800);
  assert.equal(toIso3("Cote d'Ivoire"), 'CIV');
  assert.equal(toIso3('npl'), 'NPL');
  assert.equal(toIso3(null), 'UNK');
});
