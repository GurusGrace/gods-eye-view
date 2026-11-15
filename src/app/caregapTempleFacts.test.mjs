import test from 'node:test';
import assert from 'node:assert/strict';
import { caregapSummaryToTempleFacts } from './caregapTempleFacts.js';

test('temple summary maps modeled aggregate counts and keeps source date/profile', () => {
  const facts = caregapSummaryToTempleFacts({
    generated_at: '2026-11-02T09:34:46Z',
    label: 'Exposure estimate; not confirmed impact.',
    inputs: {
      facility_profile: 'core', quakes_m45_7d: 138, fires_24h: 76684,
      gdacs_footprints: 34, nhc_storms: 0,
      source_status: { usgs: 'live', nhc: 'live', firms_at: '2026-11-02T09:28:46Z', footprints_mtime: '2026-11-02T09:31:43Z', fire_heat_filter: { kept: 49000 } },
    },
    quakes: [{ place: 'Example region', mag: 5.2, time_utc: '2026-11-02T09:30:00Z', facilities: 3 }],
    counts: {
      facilities_exposed: 114536,
      catchment_pop_exposed: 627542955,
    },
    per_hazard: {
      wildfire: { facilities_exposed: 96320 },
      'GDACS storm/flood': { facilities_exposed: 17774 },
      earthquake: { facilities_exposed: 429 },
    },
  });

  assert.deepEqual(facts, {
    mappedGurdwaras: null,
    exposedFacilities: 114536,
    catchmentPopulation: 627542955,
    wildfireFacilities: 96320,
    stormFloodFacilities: 17774,
    earthquakeFacilities: 429,
    generatedAt: '2026-11-02T09:34:46Z',
    facilityProfile: 'core',
    earthquakesPast7Days: 138,
    firesRolling24h: 49000,
    gdacsFootprints: 34,
    nhcStorms: 0,
    usgsStatus: 'live',
    nhcStatus: 'live',
    firmsAsOf: '2026-11-02T09:28:46Z',
    gdacsAsOf: '2026-11-02T09:31:43Z',
    latestQuake: 'Example region · M5.2 · 2026-11-02T09:30:00Z · 3 modeled nearby facilities',
    caveat: 'Exposure estimate; not confirmed impact. Facility operation, damage, capacity and route safety remain unknown.',
  });
});

test('missing or malformed facts stay unknown rather than becoming reassuring zeroes', () => {
  const facts = caregapSummaryToTempleFacts({ counts: { facilities_exposed: 'unavailable' } });
  assert.equal(facts.exposedFacilities, null);
  assert.equal(facts.catchmentPopulation, null);
  assert.equal(facts.wildfireFacilities, null);
  assert.equal(facts.mappedGurdwaras, null);
});

test('hazard input counts and source timestamps stay distinguishable', () => {
  const facts = caregapSummaryToTempleFacts({ inputs: { source_status: { usgs: 'unavailable' } } });
  assert.equal(facts.earthquakesPast7Days, null);
  assert.equal(facts.firesRolling24h, null);
  assert.equal(facts.gdacsFootprints, null);
  assert.equal(facts.usgsStatus, 'unavailable');
  assert.equal(facts.firmsAsOf, null);
  assert.equal(facts.latestQuake, null);
});
