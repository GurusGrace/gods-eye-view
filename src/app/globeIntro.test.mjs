import test from 'node:test';
import assert from 'node:assert/strict';
import { introMayBegin, isIntroDestinationReady } from './globeIntro.js';

test('the dawn starts on a quiet, ready stage without waiting for 3D tiles', () => {
  assert.equal(introMayBegin({ quiet: true, stageReady: true, waitedMs: 400 }), true);
  assert.equal(introMayBegin({ quiet: true, stageReady: true, waitedMs: 100 }), false);
});

test('the dawn begins promptly after the stage is ready or the short bound expires', () => {
  assert.equal(introMayBegin({ quiet: false, stageReady: false, waitedMs: 2600 }), true);
  assert.equal(introMayBegin({ quiet: false, stageReady: true, waitedMs: 1000 }), false);
  assert.equal(introMayBegin({ quiet: true, stageReady: true, waitedMs: 301 }), true);
});

function sceneWith(primitives = [], globe = { show: true, tilesLoaded: true }) {
  return {
    globe,
    primitives: {
      length: primitives.length,
      get(index) { return primitives[index]; },
    },
  };
}

test('intro destination waits until the ellipsoid is settled', () => {
  assert.equal(isIntroDestinationReady(sceneWith([], { show: true, tilesLoaded: false })), false);
  assert.equal(isIntroDestinationReady(sceneWith([], { show: true, tilesLoaded: undefined })), true);
  assert.equal(isIntroDestinationReady(sceneWith([], { show: false, tilesLoaded: false })), true);
});

test('intro destination waits for visible Google tiles but ignores hidden preloads', () => {
  const loadingTiles = { isCesium3DTileset: true, show: true, tilesLoaded: false };
  const hiddenTiles = { isCesium3DTileset: true, show: false, tilesLoaded: false };
  assert.equal(isIntroDestinationReady(sceneWith([loadingTiles])), false);
  assert.equal(isIntroDestinationReady(sceneWith([hiddenTiles])), true);
  assert.equal(isIntroDestinationReady(sceneWith([
    { isCesium3DTileset: true, show: true, tilesLoaded: true },
  ])), true);
});
