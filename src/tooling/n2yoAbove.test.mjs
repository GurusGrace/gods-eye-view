import test from 'node:test';
import assert from 'node:assert/strict';
import {
  N2YO_CATEGORIES,
  N2YO_CURATED_IDS,
  buildN2yoAbovePayload,
} from '../../server/providers/space/n2yoCatalog.js';

const sat = (id, name = `SAT-${id}`, alt = 550.6) => ({
  satid: id,
  satname: name,
  satalt: alt,
});

test('the documented N2YO category catalog is complete enough to attach every group', () => {
  assert.ok(N2YO_CATEGORIES.length >= 50, `expected 50+ categories, got ${N2YO_CATEGORIES.length}`);
  const ids = N2YO_CATEGORIES.map((row) => row.id);
  assert.equal(new Set(ids).size, ids.length, 'category ids are unique');
  for (const id of N2YO_CURATED_IDS) {
    assert.ok(ids.includes(id), `curated category ${id} has a documented label`);
  }
});

test('the headline total is the all-categories count, never the sum of overlapping groups', () => {
  const fullSky = [sat(1), sat(2), sat(3), sat(4)];
  const payload = buildN2yoAbovePayload({
    fullSky,
    categories: [
      { id: 8, label: 'Disaster monitoring', list: [sat(1), sat(2)] },
      { id: 35, label: 'Beidou Navigation System', list: [sat(2), sat(3), sat(4)] },
    ],
  });
  assert.equal(payload.totalAbove, 4);
  assert.equal(payload.fullCatalog, true);
  assert.equal(payload.fullSky.count, 4);
  assert.equal(payload.categories[0].count, 2);
  assert.equal(payload.categories[1].count, 3);
  assert.equal(payload.categories[0].satellites[0].altKm, 551);
});

test('without the all-categories request the fallback de-duplicates instead of double counting', () => {
  const payload = buildN2yoAbovePayload({
    fullSky: null,
    categories: [
      { id: 8, label: 'Disaster monitoring', list: [sat(1), sat(2)] },
      { id: 35, label: 'Beidou Navigation System', list: [sat(2), sat(3)] },
    ],
  });
  assert.equal(payload.totalAbove, 3);
  assert.equal(payload.fullCatalog, false);
});

test('full-sky names are capped so a complete catalog cannot bloat the panel payload', () => {
  const fullSky = Array.from({ length: 400 }, (_, i) => sat(i + 1, `SAT-${i + 1}`));
  const payload = buildN2yoAbovePayload({ fullSky, categories: [] });
  assert.equal(payload.totalAbove, 400);
  assert.equal(payload.fullSky.satellites.length, 24);
});

test('pre-tagged names survive the payload builder', () => {
  const payload = buildN2yoAbovePayload({
    fullSky: [{ satid: 1, name: 'BEIDOU 3M10 [CN 中国卫星]', satalt: 21500 }],
    categories: [],
  });
  assert.equal(payload.fullSky.satellites[0].name, 'BEIDOU 3M10 [CN 中国卫星]');
});
