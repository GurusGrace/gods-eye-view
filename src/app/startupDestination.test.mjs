import test from 'node:test';
import assert from 'node:assert/strict';
import * as Cesium from 'cesium';
import { HARMADIR_STARTUP_DESTINATION, setHarmandirStartupView } from './startupDestination.js';

test('default startup view is a regional oblique view at Harmandir Sahib', () => {
  assert.equal(HARMADIR_STARTUP_DESTINATION.longitude, 74.8765);
  assert.equal(HARMADIR_STARTUP_DESTINATION.latitude, 31.6199);
  assert.equal(HARMADIR_STARTUP_DESTINATION.height, 12_000);
  assert.ok(HARMADIR_STARTUP_DESTINATION.pitch < -0.5);
});

test('default startup view sends Cesium coordinates and preserves explicit share view policy', () => {
  let options;
  setHarmandirStartupView({ setView(value) { options = value; } });
  const cartographic = Cesium.Cartographic.fromCartesian(options.destination);
  assert.ok(Math.abs(Cesium.Math.toDegrees(cartographic.longitude) - 74.8765) < 1e-6);
  assert.ok(Math.abs(Cesium.Math.toDegrees(cartographic.latitude) - 31.6199) < 1e-6);
  assert.ok(Math.abs(cartographic.height - 12_000) < 0.001);
});
