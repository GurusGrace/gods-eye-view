import test from 'node:test';
import assert from 'node:assert/strict';
import { describePhotorealFailure } from './photorealFailure.js';

test('the blocked GetRootTileset response names the Google Cloud fix', () => {
  const d = describePhotorealFailure(
    'Requests to this API tile method google.maps.tile.v1.ThreeDTilesService.GetRootTileset are blocked.',
  );
  assert.equal(d.code, 'api-not-enabled');
  assert.match(d.action, /enable Map Tiles API/);
});

test('referrer, quota, billing and invalid-key failures are distinguished', () => {
  assert.equal(describePhotorealFailure('Requests from referer <empty> are blocked').code, 'referrer');
  assert.equal(describePhotorealFailure('Quota exceeded for quota metric').code, 'quota');
  assert.equal(describePhotorealFailure('The Google Cloud billing account is not enabled').code, 'billing');
  assert.equal(describePhotorealFailure('API key not valid. Please pass a valid API key.').code, 'key-invalid');
});

test('an empty failure stays honest rather than inventing a cause', () => {
  const d = describePhotorealFailure('');
  assert.equal(d.code, 'unknown');
  assert.match(d.action, /console/);
});

test('an unrecognised failure shows its own text, capped', () => {
  const long = 'x'.repeat(400);
  const d = describePhotorealFailure(long);
  assert.equal(d.code, 'other');
  assert.equal(d.action.length, 140);
});
