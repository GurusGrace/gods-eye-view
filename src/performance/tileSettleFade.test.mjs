import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Event } from 'cesium';
import { installTileSettleFade } from './tileSettleFade.js';

// Deterministic frames: the module only uses rAF to ease, so the test drives it.
let queue = [];
globalThis.window ??= globalThis;
globalThis.requestAnimationFrame = (fn) => queue.push(fn) && queue.length;
globalThis.cancelAnimationFrame = () => {};
const flush = () => {
  const run = queue;
  queue = [];
  for (const fn of run) fn(performance.now());
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = async (ms = 220) => {
  await sleep(ms);
  flush();
};

function fixture({ tilesLoaded = false } = {}) {
  const billboard = { show: true, color: Color.WHITE.clone() };
  const collection = { _billboards: [billboard], add() {} };
  const hidden = { show: true, color: Color.WHITE.clone() };
  const hiddenCollection = { _billboards: [hidden], add() {}, show: false };
  const prims = {
    length: 2,
    get: (i) => [collection, hiddenCollection][i],
  };
  const scene = {
    primitives: prims,
    globe: { maximumScreenSpaceError: 2 },
    requestRender() {},
  };
  const viewer = { scene, camera: { moveStart: new Event(), moveEnd: new Event() } };
  return { viewer, scene, billboard, hidden, tileset: { tilesLoaded } };
}

test('motion holds markers back and coarsens the globe; settle restores both', async () => {
  queue = [];
  const f = fixture();
  const dispose = installTileSettleFade(f.viewer);
  f.viewer.camera.moveStart.raiseEvent();
  assert.equal(f.scene.globe.maximumScreenSpaceError, 2, 'the globe keeps its own error');
  await frame();
  assert.ok(f.billboard.color.alpha < 0.8, `alpha held back (${f.billboard.color.alpha})`);
  assert.equal(f.hidden.color.alpha, 1, 'hidden collections are untouched');

  f.tileset.tilesLoaded = true;
  f.viewer.camera.moveEnd.raiseEvent();
  await frame(20); // settle sees loaded tiles
  await frame(240); // rest timer + ease
  assert.equal(f.billboard.color.alpha, 1);
  dispose();
});

test('settle waits for the ground instead of fading back over unfinished tiles', async () => {
  queue = [];
  const f = fixture();
  const dispose = installTileSettleFade(f.viewer);
  f.viewer.camera.moveStart.raiseEvent();
  await frame();
  const held = f.billboard.color.alpha;
  f.viewer.camera.moveEnd.raiseEvent();
  await frame(20);
  assert.equal(f.billboard.color.alpha, held, 'still held while tiles load');
  f.tileset.tilesLoaded = true;
  await frame(240);
  assert.equal(f.billboard.color.alpha, 1);
  dispose();
});

test('dispose restores full alpha and the saved globe error', async () => {
  queue = [];
  const f = fixture();
  const dispose = installTileSettleFade(f.viewer);
  f.viewer.camera.moveStart.raiseEvent();
  await frame();
  dispose();
  assert.equal(f.billboard.color.alpha, 1);
  assert.equal(f.scene.globe.maximumScreenSpaceError, 2);
});

test('a tileset that reports loaded does not stall the fade back', async () => {
  queue = [];
  const f = fixture({ tilesLoaded: true });
  f.tileset.isDestroyed = () => false;
  const dispose = installTileSettleFade(f.viewer);
  f.viewer.camera.moveStart.raiseEvent();
  await frame();
  f.viewer.camera.moveEnd.raiseEvent();
  await frame(20);
  await frame(240);
  assert.equal(f.billboard.color.alpha, 1);
  dispose();
});
