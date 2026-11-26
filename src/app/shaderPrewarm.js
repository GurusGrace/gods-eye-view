/**
 * Compile the app's shader variants before the first real gesture.
 *
 * Cesium builds shader programs lazily: a variant is compiled the first time a
 * primitive of that kind renders. Measured on this box, a first-time link
 * blocks ~230 ms on the ANGLE/D3D11 pipeline — and a zoom gesture walks the
 * camera through altitude bands where new feature classes (billboard phases,
 * extruded polygons, clipped polylines, photoreal tileset models, translucent
 * globe) render for the first time. Every gesture then pays 2-6 link stalls
 * and drops whole frames.
 *
 * The fix is the standard one for lazy pipeline state: drive a throwaway sweep
 * across those bands once, while the canvas is hidden, so the compiles land
 * before the user touches anything. `getShaderProgram` is a cache, so a variant
 * compiled during the sweep is a hit forever after (see shaderCachePin.js —
 * released programs are kept cached).
 *
 * The sweep aborts instantly on user input and restores the camera. It runs
 * until a pass produces no new programs (bounded by maxPasses).
 */
import * as Cesium from 'cesium';

export function installShaderPrewarm(viewer, { delayMs = 5000, stepMs = 260, maxPasses = 2 } = {}) {
  if (!viewer || viewer.isDestroyed?.()) return () => {};
  const scene = viewer.scene;
  const canvas = scene.canvas;
  const gl = canvas?.getContext?.('webgl2') || canvas?.getContext?.('webgl');
  if (!gl) return () => {};

  let created = 0;
  const originalCreate = gl.createProgram.bind(gl);
  gl.createProgram = () => { created += 1; return originalCreate(); };

  // Altitude bands: the marker phases split at 4,000 km and 450 km; the rest
  // covers street level where 3D tiles and extrusions dominate. Places are the
  // regions where the app's vector layers have features, so their primitive
  // kinds actually render.
  const HEIGHTS = [15_000_000, 8_000_000, 4_200_000, 1_200_000, 420_000, 80_000, 15_000];
  const PLACES = [
    [-98, 39],      // continental US: hospitals, dams, datacenters, fires
    [10, 50],       // central Europe: dense caregap clusters
    [78, 22],       // India: caregap population/travel layers
    [86.9, 27.7],   // Nepal: bhoteKoshi event geometry
  ];

  let dead = false;
  let timer = null;
  let userBusy = false;
  let idleTimer = null;

  // A real gesture means the user wants the map now: abort for good, hand the
  // camera straight back. The sweep is only a courtesy.
  const noteInput = () => {
    userBusy = true;
    dead = true;
    clearTimeout(timer);
    restore();
  };
  canvas.addEventListener('pointerdown', noteInput, { passive: true });
  canvas.addEventListener('wheel', noteInput, { passive: true });
  canvas.addEventListener('touchstart', noteInput, { passive: true });

  const camera = viewer.camera;
  const water0 = scene.globe && 'showWaterEffect' in scene.globe ? scene.globe.showWaterEffect : null;
  const light0 = scene.globe ? scene.globe.enableLighting : null;
  const atmo0 = scene.globe && 'showGroundAtmosphere' in scene.globe ? scene.globe.showGroundAtmosphere : null;
  const savedView = {
    destination: camera.positionWC?.clone?.() ?? camera.position?.clone?.(),
    orientation: { heading: camera.heading, pitch: camera.pitch, roll: camera.roll },
  };
  const dropOverlay = () => {
    try { overlay?.remove(); } catch { /* already gone */ }
    overlay = null;
  };
  const restore = () => {
    try { window.__gevShaderPrewarmDone = true; } catch { /* no window */ }
    dropOverlay();
    if (viewer.isDestroyed?.()) return;
    try {
      const globe = scene.globe;
      if (globe) {
        if (water0 !== null && 'showWaterEffect' in globe) globe.showWaterEffect = water0;
        if (light0 !== null) globe.enableLighting = light0;
        if (atmo0 !== null && 'showGroundAtmosphere' in globe) globe.showGroundAtmosphere = atmo0;
      }
      camera.setView(savedView);
      scene.requestRender?.();
    } catch { /* camera API changed */ }
  };

  // A frozen snapshot of the current frame, painted over the canvas while the
  // sweep moves the camera underneath. Hiding the canvas with visibility:hidden
  // instead throttles rAF to a crawl and the sweep starves on its own (measured:
  // the app froze at 0.09 fps with the canvas left hidden).
  let overlay = null;
  const raiseOverlay = () => {
    try {
      const rect = canvas.getBoundingClientRect();
      overlay = document.createElement('img');
      overlay.src = canvas.toDataURL('image/jpeg', 0.8);
      overlay.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;z-index:9998;pointer-events:none;`;
      document.body.appendChild(overlay);
    } catch { /* snapshot failed — sweep still runs, briefly visible */ }
  };

  const stepQueue = [];
  for (const [lon, lat] of PLACES) for (const h of HEIGHTS) stepQueue.push({ lon, lat, h });

  let pass = 0;
  let index = 0;
  let stepState = 0;
  let createdThisPass = 0;

  const startedAt = performance.now();
  const MAX_SWEEP_MS = 90_000;

  const runStep = () => {
    if (dead || viewer.isDestroyed?.()) return;
    try {
      window.__gevShaderPrewarmState = { pass, index, of: stepQueue.length, waiting: userBusy || document.hidden || window.__gevIntroActive === true, elapsedMs: Math.round(performance.now() - startedAt) };
    } catch { /* no window */ }
    if (performance.now() - startedAt > MAX_SWEEP_MS) { restore(); return; }
    if (userBusy || document.hidden || window.__gevIntroActive === true) {
      timer = setTimeout(runStep, 1500);
      return;
    }
    if (index >= stepQueue.length) {
      // A pass that compiled nothing found everything reachable; another pass
      // over the same views would too. Otherwise run one more, then stop.
      if (createdThisPass === 0 || pass + 1 >= maxPasses) { restore(); return; }
      createdThisPass = 0;
      pass += 1;
      index = 0;
    }
    if (pass === 0 && index === 0) raiseOverlay();

    const { lon, lat, h } = stepQueue[index];
    index += 1;
    const before = created;
    try {
      camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(lon, lat, h),
        orientation: { heading: 0, pitch: -Math.PI / 2.2, roll: 0 },
      });
      // Globe-surface shader variants key off the water mask, the reflective
      // ocean and vertex lighting defines, and imagery fills those in lazily as
      // tiles load. Flip each state on alternate steps so both sides of every
      // permutation compile during the sweep instead of mid-gesture, then leave
      // the values as they were.
      const globe = scene.globe;
      if (globe) {
        if (stepState % 2 === 0 && 'showWaterEffect' in globe) globe.showWaterEffect = !globe.showWaterEffect;
        if (stepState % 3 === 0) globe.enableLighting = !globe.enableLighting;
        if (stepState % 2 === 1 && 'showGroundAtmosphere' in globe) globe.showGroundAtmosphere = !globe.showGroundAtmosphere;
      }
      stepState += 1;
      scene.requestRender?.();
    } catch { /* camera API changed */ }

    createdThisPass += created - before;
    timer = setTimeout(runStep, stepMs);
  };

  try { window.__gevShaderPrewarmDone = false; } catch { /* no window */ }
  timer = setTimeout(runStep, delayMs);

  return () => {
    dead = true;
    clearTimeout(timer);
    clearTimeout(idleTimer);
    try { gl.createProgram = originalCreate; } catch { /* context gone */ }
    canvas.removeEventListener('pointerdown', noteInput);
    canvas.removeEventListener('wheel', noteInput);
    canvas.removeEventListener('touchstart', noteInput);
    restore();
  };
}
