import test from 'node:test';
import assert from 'node:assert/strict';
import { requestedStartupMap } from './startupChoice.js';

test('shared imagery views bypass unused 3D startup, while invalid/default/3D views preserve existing startup', () => {
  assert.equal(requestedStartupMap('#lat=27&lon=85&map=esri-imagery'), 'esri-imagery');
  assert.equal(requestedStartupMap('#lat=27&lon=85&map=osm'), 'osm');
  assert.equal(requestedStartupMap('#lat=27&lon=85&map=caregap-earth'), 'caregap-earth');
  assert.equal(requestedStartupMap('#lat=27&lon=85&map=photoreal'), 'photoreal');
  assert.equal(requestedStartupMap('#lat=27&lon=85&map=bing-aerial', {cesiumToken:'configured'}), 'bing-aerial');
  assert.equal(requestedStartupMap('#lat=27&lon=85&map=bing-aerial'), null);
  for (const hash of ['', '#map=osm', '#lat=91&lon=85&map=osm', '#lat=27&lon=oops&map=osm', '#lat=27&lon=85&map=bad']) assert.equal(requestedStartupMap(hash),null);
});
