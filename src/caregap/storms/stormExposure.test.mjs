import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGdacsEvents } from './gdacs.js';
import {
  STATUS_PENDING, aggregateExposure, buildAlert, buildStormRecipe, finalizeFootprint, flFootprintFromGdacs,
  footprintContains, forecastWindow, nhcAlertLevel, nhcPoint, nhcShapes, parseGdacsLabel, rankAlerts, tcFootprintFromGdacs,
} from './stormExposure.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));

test('parseGdacsEvents keeps current TC/FL, dedupes, drops EQ and past events', () => {
  const ev = parseGdacsEvents(fx('gdacs-search.json'));
  assert.deepEqual(ev.map((e) => e.id), ['GDACS-TC-900001', 'GDACS-FL-900002']);
  assert.deepEqual(ev[0].countries, ['BGD']);
  assert.equal(ev[0].alertLevel, 'Orange');
  assert.match(ev[0].geometryUrl, /eventtype=TC&eventid=900001&episodeid=7/);
  assert.equal(parseGdacsEvents(fx('gdacs-search.json'), { currentOnly: false }).length, 3);
});

test('TC footprint prefers wind-buffer polygons', () => {
  const fp = tcFootprintFromGdacs(fx('gdacs-tc-geometry.json'), 'Orange', [90, 22]);
  assert.equal(fp.method, 'gdacs_wind_buffers');
  assert.equal(footprintContains(fp, [90, 22]), true);
  assert.equal(footprintContains(fp, [90.2, 23.3]), true); // forecast polygon only
  assert.equal(footprintContains(fp, [92, 22]), false);
});

test('TC footprint falls back to track buffered by alert-level radius', () => {
  const fp = tcFootprintFromGdacs(fx('gdacs-tc-track-only.json'), 'Orange', null);
  assert.equal(fp.method, 'track_buffer_200km');
  assert.equal(footprintContains(fp, [91.5, 21]), true); // ~156 km east
  assert.equal(footprintContains(fp, [92.5, 21]), false); // ~260 km east
  const green = tcFootprintFromGdacs(fx('gdacs-tc-track-only.json'), 'Green', null);
  assert.equal(footprintContains(green, [91.5, 21]), false);
  const none = tcFootprintFromGdacs(null, 'Red', [90, 22]);
  assert.equal(none.method, 'centroid_buffer_300km');
});

test('FL footprint uses affected area (holes respected), not the global basin', () => {
  const fp = flFootprintFromGdacs(fx('gdacs-fl-geometry.json'), [85, 27]);
  assert.equal(fp.method, 'gdacs_affected_area');
  assert.equal(footprintContains(fp, [84.6, 26.6]), true);
  assert.equal(footprintContains(fp, [85, 27]), false); // hole
  assert.equal(footprintContains(fp, [90, 25]), false); // only in Poly_Global
  assert.equal(flFootprintFromGdacs({ features: [] }, [85, 27]).method, 'centroid_buffer_50km');
});

test('aggregateExposure sums gap/desert pop and facility counts inside footprint only', () => {
  const fp = tcFootprintFromGdacs(fx('gdacs-tc-geometry.json'), 'Orange', [90, 22]);
  const cells = [
    { c: [90, 22], pop: 1000.4, band: 'desert', iso3: 'BGD' },
    { c: [90.1, 22.1], pop: 500, band: 'gap', iso3: 'BGD' },
    { c: [90.2, 22.2], pop: 9999, band: 'served', iso3: 'BGD' },
    { c: [95, 22], pop: 7777, band: 'desert', iso3: 'MMR' },
  ];
  const facilities = [{ c: [90, 22.5], iso3: 'BGD', layer: 'L1' }, { c: [99, 22], iso3: 'BGD', layer: 'L1' }];
  const desertPoints = [{ c: [90, 22], pop: 42, band: 'desert', iso3: 'BGD' }];
  const x = aggregateExposure(fp, { cells, facilities, desertPoints });
  assert.equal(x.people_in_desert, 1000);
  assert.equal(x.people_in_gap, 500);
  assert.equal(x.facilities_exposed, 1);
  assert.equal(x.people_in_desert_hotspots, 42);
  assert.deepEqual(x.by_country.BGD, { people_in_desert: 1000, people_in_gap: 500, facilities_exposed: 1 });
  assert.equal(aggregateExposure(finalizeFootprint([], 'none'), { cells }).people_in_desert, 0);
});

test('forecast window uses latest forecast polygon label for TC, episode dates for FL', () => {
  const [tc, fl] = parseGdacsEvents(fx('gdacs-search.json'));
  const w = forecastWindow(tc.props, fx('gdacs-tc-geometry.json'));
  assert.deepEqual(w, { start: '2026-10-09T00:00:00.000Z', end: '2026-10-12T06:00:00.000Z', basis: 'gdacs_forecast_polygons' });
  assert.equal(forecastWindow(fl.props, fx('gdacs-fl-geometry.json')).end, '2026-10-12T01:00:00.000Z');
  assert.equal(parseGdacsLabel('02/01 03:00', '2026-12-30T00:00:00Z'), '2027-01-02T03:00:00.000Z');
});

test('alerts are aggregate-only, pending_human_review, ranked; recipe is valid', () => {
  const [tc, fl] = parseGdacsEvents(fx('gdacs-search.json'));
  const fpTc = tcFootprintFromGdacs(fx('gdacs-tc-geometry.json'), tc.alertLevel, tc.centroid);
  const fpFl = flFootprintFromGdacs(fx('gdacs-fl-geometry.json'), fl.centroid);
  const cells = [{ c: [90, 22], pop: 100, band: 'gap', iso3: 'BGD' }];
  const mk = (e, fp) => buildAlert({ event: e, footprint: fp, exposure: aggregateExposure(fp, { cells }), window: forecastWindow(e.props, null), gridCountries: ['BGD'], facilityCountries: [], generatedAt: 'T' });
  const alerts = rankAlerts([mk(fl, fpFl), mk(tc, fpTc)]);
  assert.equal(alerts[0].event_id, 'GDACS-TC-900001');
  for (const a of alerts) {
    assert.equal(a.status, STATUS_PENDING);
    for (const k of ['event_id', 'type', 'alert_level', 'countries', 'people_in_desert', 'people_in_gap', 'facilities_exposed', 'forecast_window']) assert.ok(k in a, k);
    assert.doesNotMatch(JSON.stringify(a), /"name_en"|node\/\d|ssa-mfl\//);
  }
  const r = buildStormRecipe(alerts);
  assert.equal(r.id, 'caregap-storm-latest');
  assert.equal(r.cameraPath.length, 2);
  assert.equal(r.layers['local-caregap-pop'], true);
  assert.ok(!('military' in r.layers) || r.layers.military === false);
  assert.equal(buildStormRecipe([]).cameraPath.length, 1);
});

test('NHC helpers: cone preferred, track buffer fallback, wind -> level', () => {
  const cone = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
  assert.equal(nhcShapes({ cone }, 'Green')[0].source, 'nhc_cone');
  assert.equal(nhcShapes({ track: { type: 'LineString', coordinates: [[0, 0], [1, 1]] } }, 'Red')[0].radiusKm, 300);
  const pos = nhcShapes({ position: { longitude: -80, latitude: 25 } }, 'Orange');
  assert.equal(pos[0].source, 'nhc_position');
  assert.equal(footprintContains(finalizeFootprint(pos, 'x'), [-80, 26]), true);
  assert.deepEqual(nhcPoint([1, 2]), [1, 2]);
  assert.equal(nhcPoint(null), null);
  assert.equal(nhcAlertLevel(100), 'Red');
  assert.equal(nhcAlertLevel(70), 'Orange');
  assert.equal(nhcAlertLevel(30), 'Green');
});
