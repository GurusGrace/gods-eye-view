import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sampleLayerScene,
  summarizeFrameTimestamps,
} from './layerFrameSample.js';

test('frame summary reports stable median and tail intervals', () => {
  assert.deepEqual(summarizeFrameTimestamps([0, 10, 30, 50, 90], 100), {
    frames: 5,
    fps: 50,
    medianFrameMs: 20,
    p95FrameMs: 40,
    intervals: 4,
  });
});

test('frame summary handles empty and malformed samples', () => {
  assert.deepEqual(summarizeFrameTimestamps([], 0), {
    frames: 0,
    fps: null,
    medianFrameMs: null,
    p95FrameMs: null,
    intervals: 0,
  });
  assert.deepEqual(summarizeFrameTimestamps([5, 5, NaN, 16], 20), {
    frames: 3,
    fps: 150,
    medianFrameMs: 11,
    p95FrameMs: 11,
    intervals: 1,
  });
});

test('scene sample is read-only and records registered/enabled layer state', async () => {
  const callbacks = new Set();
  const scene = {
    postRender: {
      addEventListener(fn) {
        callbacks.add(fn);
        return () => callbacks.delete(fn);
      },
    },
  };
  const dataManager = {
      getAll: () => [
        {
          id: 'local-caregap-pop',
          name: 'Care gaps',
          enabled: true,
          lifecycleState: 'enabled',
          stats: { count: 8, status: 'live' },
        },
        {
          id: 'earthquakes',
          name: 'Earthquakes',
          enabled: false,
          lifecycleState: 'disabled',
          stats: { count: 0, status: 'idle' },
        },
      ],
  };
  const promise = sampleLayerScene({
    viewer: { scene },
    dataManager,
    durationMs: 250,
  });
  for (let i = 0; i < 6; i++) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    for (const callback of callbacks) callback();
  }
  const result = await promise;
  assert.equal(result.registeredLayerCount, 2);
  assert.equal(result.enabledLayerCount, 1);
  assert.equal(result.allRegisteredLayersEnabled, false);
  assert.equal(result.layers[0].count, 8);
  assert.equal(result.frames > 0, true);
  assert.equal(callbacks.size, 0, 'the sample removes its render listener');
});

test('render-listener registration failure releases the sample lock', async () => {
  const broken = {
    scene: {
      postRender: {
        addEventListener() {
          throw new Error('listener refused');
        },
      },
    },
  };
  await assert.rejects(
    sampleLayerScene({ viewer: broken, durationMs: 250 }),
    /listener refused/,
  );

  const callbacks = new Set();
  const recovery = sampleLayerScene({
    viewer: {
      scene: {
        postRender: {
          addEventListener(fn) {
            callbacks.add(fn);
            return () => callbacks.delete(fn);
          },
        },
      },
    },
    durationMs: 250,
  });
  for (const callback of callbacks) callback();
  await recovery;
  assert.equal(callbacks.size, 0);
});
