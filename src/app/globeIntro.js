import * as Cesium from 'cesium';
import {
  holdContinuousRender,
  releaseContinuousRender,
} from '../renderGovernor.js';
import { prepareAllMarkerRasters } from '../caregap/markerRasterAssets.js';

/**
 * Dawn from Harmandir Sahib.
 *
 * On load the Earth sits in night (city lights under the real satellite
 * imagery). A dawn front leaves Harmandir Sahib, Amritsar, and travels outward
 * along great circles until the whole globe is lit. Every mapped icon stays in
 * darkness until the front reaches it, then pops in with a golden glow pulse.
 *
 * How it is drawn (one GPU pass, no per-frame geometry):
 *   - A single PostProcessStage ray-casts the WGS84 ellipsoid per pixel from
 *     the live camera, measures the great-circle angle from Amritsar, and
 *     blends night (NASA Black Marble city lights) -> twilight -> dawn band ->
 *     day (the app's own Esri satellite imagery + Cesium atmosphere). It also
 *     paints NASA Blue Marble clouds during the intro and dims the sky
 *     atmosphere where the light has not arrived yet. Because the stage runs
 *     after the scene, the app's real icons are dark until the front passes.
 *   - Glow pulses live in one owned BillboardCollection that is built ONCE
 *     (one vertex-buffer upload); per frame only the handful of live pulses
 *     have their scale/alpha touched. Markers are clustered into ~1 degree
 *     cells so thousands of icons never stack into a blob.
 *
 * Smoothness:
 *   - The wave does not start while the app is still parsing layers. After the
 *     entry click has completed startup and the loading screens go, it waits
 *     until the main thread is quiet and the globe surface is ready for its
 *     saved destination (bounded wait), so it does not reveal a half-loaded
 *     scene or compete with the expensive first-time startup.
 *   - All timing uses performance.now() inside Cesium's own render loop (held
 *     in continuous mode for the intro only), so motion is time-based and
 *     eased: a dropped frame never slows or stutters the wave.
 *   - Afterwards everything is removed: no stage, no listeners, no holds.
 *
 * `#intro=0` skips it; prefers-reduced-motion shows the lit globe at once.
 * Any pointer / wheel / key input hands the camera straight back to the user.
 */

export const DAWN_SOURCE = Object.freeze({ lat: 31.6199, lon: 74.8765 });

/**
 * The dawn starts once the stage is ready and the main thread has been quiet
 * for a moment, or after a hard bound. Google tile readiness is deliberately
 * not a condition: the 3D map arrives after the animation, not before it.
 */
export function introMayBegin({ quiet, stageReady, waitedMs }) {
  return ((quiet && stageReady) || waitedMs > 2500) && waitedMs > 300;
}

/** True only when the ellipsoid and every currently visible tileset met its view LOD. */
export function isIntroDestinationReady(scene) {
  if (scene?.globe?.show && scene.globe.tilesLoaded === false) return false;
  for (let i = 0; i < (scene?.primitives?.length || 0); i += 1) {
    const primitive = scene.primitives.get(i);
    if (
      primitive?.isCesium3DTileset &&
      primitive.show !== false &&
      primitive.tilesLoaded === false
    ) return false;
  }
  return true;
}

const NIGHT_URL = new URL('../maps/assets/earth-night-4k.jpg', import.meta.url).href;
const CLOUD_URL = new URL('../maps/assets/nasa-clouds-2048.jpg', import.meta.url).href;

// Read before the app rewrites the URL hash with the live camera.
const INITIAL_FLAGS = typeof window === 'undefined' ? '' : String(window.location?.hash || '') + String(window.location?.search || '');

const A = 6378137.0;
const B = 6356752.314245;
const DEG = Math.PI / 180;

const FRAGMENT = `
uniform sampler2D colorTexture;
uniform sampler2D nightTexture;
uniform sampler2D cloudTexture;
uniform vec3 u_camPos;
uniform vec3 u_fwd;
uniform vec3 u_right;
uniform vec3 u_up;
uniform vec3 u_src;
uniform float u_front;
uniform float u_soft;
uniform float u_dark;
uniform float u_clouds;
uniform float u_seed;
in vec2 v_textureCoordinates;

const float A_OVER_B = 1.0033640898;
const vec3 DAWN = vec3(1.0, 0.70, 0.34);
const vec3 DUSK = vec3(0.16, 0.20, 0.42);

vec2 equirect(vec3 n) {
  float lon = atan(n.y, n.x);
  float lat = atan(A_OVER_B * n.z, length(n.xy));
  return vec2(fract(lon / 6.28318530718 + 0.5), clamp(lat / 3.14159265359 + 0.5, 0.001, 0.999));
}

float litAt(float ang) {
  return 1.0 - smoothstep(u_front - u_soft, u_front + u_soft * 0.35, ang);
}

void main() {
  vec4 color = texture(colorTexture, v_textureCoordinates);
  vec2 s = v_textureCoordinates * 2.0 - 1.0;
  vec3 dir = normalize(u_fwd + s.x * u_right + s.y * u_up);
  vec3 o = u_camPos;
  float b = dot(o, dir);
  float c = dot(o, o) - 1.0;
  float disc = b * b - c;
  vec3 col = color.rgb;

  if (disc > 0.0 && (-b - sqrt(disc)) > 0.0) {
    vec3 n = normalize(o + (-b - sqrt(disc)) * dir);
    float ang = acos(clamp(dot(n, u_src), -1.0, 1.0));
    float lit = litAt(ang);
    float band = exp(-pow((ang - u_front) / max(u_soft, 1e-3), 2.0));
    // Cool civil-twilight glow just ahead of the front, on the night side.
    float twi = exp(-pow((ang - u_front - u_soft * 0.9) / max(u_soft * 1.3, 1e-3), 2.0));
    // Grazing light at the limb: the atmosphere scatters more there.
    float rim = pow(1.0 - clamp(dot(n, -dir), 0.0, 1.0), 3.0);
    vec2 uv = equirect(n);
    float cloud = smoothstep(0.16, 0.86, texture(cloudTexture, uv).r) * u_clouds;
    vec3 city = pow(texture(nightTexture, uv).rgb, vec3(1.7));

    vec3 day = col * mix(vec3(1.0), vec3(1.16, 1.0, 0.80), band * u_dark);
    day = mix(day, vec3(0.96, 0.97, 1.0) * (0.92 + 0.12 * band), cloud * 0.82);
    day += DAWN * band * (0.38 + 0.25 * rim) * u_dark;

    vec3 night = col * vec3(0.045, 0.06, 0.10);
    night += city * vec3(1.0, 0.80, 0.52) * 1.55 * (1.0 - cloud * 0.8);
    night = mix(night, vec3(0.035, 0.04, 0.055), cloud * 0.5);
    night += DUSK * twi * (0.35 + 0.4 * rim);

    float k = 1.0 - u_dark * (1.0 - lit);
    col = mix(night, day, k);
    col += vec3(1.0, 0.86, 0.58) * exp(-pow(ang / 0.045, 2.0)) * u_seed * 1.4;
  } else {
    float tc = -b;
    if (tc > 0.0) {
      vec3 q = o + tc * dir;
      float r = length(q);
      float halo = 1.0 - smoothstep(1.0, 1.07, r);
      // Icons drawn on the limb spill past the disc: keep them dark too.
      float shade = 1.0 - smoothstep(1.10, 1.30, r);
      if (shade > 0.0) {
        float ang = acos(clamp(dot(q / r, u_src), -1.0, 1.0));
        float lit = litAt(ang);
        float band = exp(-pow((ang - u_front) / max(u_soft, 1e-3), 2.0));
        float k = 1.0 - u_dark * (1.0 - lit) * shade;
        col = mix(col * 0.10, col, k);
        col += DAWN * band * 0.30 * halo * u_dark;
      }
    }
  }
  out_FragColor = vec4(clamp(col, 0.0, 1.0), color.a);
}
`;

function glowSprite() {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const h = size / 2;
  const core = g.createRadialGradient(h, h, 0, h, h, h);
  core.addColorStop(0, 'rgba(255,253,240,1)');
  core.addColorStop(0.10, 'rgba(255,238,196,0.92)');
  core.addColorStop(0.26, 'rgba(255,205,120,0.42)');
  core.addColorStop(0.55, 'rgba(255,170,70,0.10)');
  core.addColorStop(1, 'rgba(255,150,40,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = 'rgba(255,214,140,0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(h, h, h * 0.6, 0, Math.PI * 2);
  g.stroke();
  return canvas;
}

const easeInOutSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function isVisibleElement(el) {
  if (!el || !el.isConnected) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
}

/** Gather every icon position the layers have put on the globe. Read-only. */
function collectMarkers(viewer, exclude, limit = 16000) {
  const out = [];
  const now = Cesium.JulianDate.now();
  const push = (p) => { if (p && out.length < limit && Number.isFinite(p.x)) out.push(p); };
  const fromEntities = (entities) => {
    for (const e of entities?.values || []) {
      if (out.length >= limit) return;
      if ((!e.billboard && !e.point) || e.show === false) continue;
      if (String(e.id || '').startsWith('golden-source')) continue;
      try { push(e.position?.getValue?.(now)); } catch { /* skip */ }
    }
  };
  fromEntities(viewer.entities);
  const ds = viewer.dataSources;
  for (let i = 0; i < (ds?.length || 0); i += 1) {
    const src = ds.get(i);
    if (src?.show !== false) fromEntities(src.entities);
  }
  const walk = (collection, depth) => {
    if (!collection || collection === exclude || collection.show === false || depth > 3) return;
    if (collection instanceof Cesium.LabelCollection) return;
    const size = collection.length;
    if (!Number.isFinite(size) || typeof collection.get !== 'function') return;
    // Huge collections (tens of thousands of icons) are sampled evenly, so
    // the pulses cover every layer and the scan stays a few milliseconds.
    const stride = Math.max(1, Math.ceil(size / 4000));
    for (let i = 0; i < size && out.length < limit; i += stride) {
      const item = collection.get(i);
      if (!item) continue;
      if (item.position instanceof Cesium.Cartesian3) {
        if (item.show !== false) push(item.position);
      } else if (typeof item.get === 'function' && Number.isFinite(item.length)) {
        walk(item, depth + 1);
      }
    }
  };
  walk(viewer.scene.primitives, 0);
  return out;
}

const STYLE_ID = 'gev-globe-intro-style';
function installIntroStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  // The first-run launcher waits until the whole intro has finished, then fades in.
  style.textContent = `
    #first-run-launcher { transition: opacity 600ms ease; }
    body.gev-intro-running #first-run-launcher,
    body.gev-intro-flight #first-run-launcher { opacity: 0 !important; pointer-events: none !important; }
  `;
  document.head.appendChild(style);
}

/**
 * @param {Cesium.Viewer} viewer
 * @param {{durationMs?: number, flyHomeMs?: number, maxPulses?: number}} [options]
 */
export function installGlobeIntro(viewer, { durationMs = 6600, flyHomeMs = 3400, maxPulses = 1400 } = {}) {
  const overlay = () => document.getElementById('gev-intro');
  const liftOverlay = (ms = 900) => {
    const el = overlay();
    if (!el) return;
    el.dispatchEvent(new CustomEvent('gev:intro-ready'));
    el.style.transition = `opacity ${ms}ms ease`;
    el.classList.add('gev-out');
    setTimeout(() => el.remove(), ms + 80);
  };
  const stats = { state: 'waiting', startedAt: 0, markers: 0, cells: 0, pulses: 0, frames: 0 };
  window.__gevIntroStats = stats;
  if (!viewer || viewer.isDestroyed?.() || typeof document === 'undefined') {
    liftOverlay(300);
    return { destroy() {} };
  }
  const hash = INITIAL_FLAGS + String(window.location?.hash || '');
  // The dawn wave is now OPT-IN (`#wave=1`). The King's default is the plain
  // result: the app's own view, tiles streaming, every icon already lit, and the
  // golden light standing at Harmandir Sahib. No build-up to sit through.
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const wantsWave = /wave=1/.test(hash) || /introslow=/.test(hash);
  if (window.__gevNoIntro || /intro=0/.test(hash) || (!wantsWave && !reduced)) {
    stats.state = 'disabled';
    liftOverlay(200);
    return { destroy() {} };
  }
  // The 3D tiles stay hidden for the whole animation (they keep preloading).
  // They are released after the info card, see teardown().
  window.__gevIntroHoldTiles = true;
  // Hide the info card from the moment the intro is armed. The startup chrome
  // creates the card after the loading screens, before the dawn starts.
  installIntroStyle();
  document.body?.classList.add('gev-intro-running');

  // `#introslow=4` stretches every phase (frame-by-frame review / capture).
  const SLOW = Math.min(20, Math.max(1, Number((hash.match(/introslow=([0-9.]+)/) || [])[1]) || 1));
  durationMs *= SLOW;
  flyHomeMs *= SLOW;
  stats.slow = SLOW;

  // The globe holds its frame: no descent into the saved view, no westward
  // drift. The dawn still leaves Harmandir Sahib and each icon still lights as
  // the front reaches it — only the camera stops moving, so the globe stays
  // exactly as it is. `#holdglobe=0` restores the old flight for comparison.
  const HOLD_GLOBE = !/holdglobe=0/.test(hash);
  stats.holdGlobe = HOLD_GLOBE;

  const scene = viewer.scene;
  const camera = viewer.camera;
  let dead = false;
  let stage = null;
  let pulses = null;
  let removePre = null;
  let held = false;
  let savedResolutionScale = null;
  let savedSse = null;
  let userTookControl = false;
  let longTaskObserver = null;
  const timers = [];
  const listeners = [];

  const srcCart = Cesium.Cartesian3.fromDegrees(DAWN_SOURCE.lon, DAWN_SOURCE.lat, 0);
  const srcUnit = Cesium.Cartesian3.normalize(srcCart, new Cesium.Cartesian3());
  const srcScaled = new Cesium.Cartesian3(srcCart.x / A, srcCart.y / A, srcCart.z / B);
  Cesium.Cartesian3.normalize(srcScaled, srcScaled);

  // Per-frame uniform state (written in preRender, read by the stage).
  const U = {
    camPos: new Cesium.Cartesian3(), fwd: new Cesium.Cartesian3(),
    right: new Cesium.Cartesian3(), up: new Cesium.Cartesian3(),
    front: 0, soft: 0.16, dark: 1, clouds: 0, seed: 0,
  };
  const scaleInto = (v, out, k = 1) => Cesium.Cartesian3.fromElements((v.x / A) * k, (v.y / A) * k, (v.z / B) * k, out);
  const updateCameraUniforms = () => {
    const f = camera.frustum;
    const tanY = Math.tan((f.fovy ?? f.fov ?? Math.PI / 3) / 2);
    const tanX = tanY * (f.aspectRatio || scene.canvas.clientWidth / Math.max(1, scene.canvas.clientHeight));
    scaleInto(camera.positionWC, U.camPos);
    scaleInto(camera.directionWC, U.fwd);
    scaleInto(camera.rightWC, U.right, tanX);
    scaleInto(camera.upWC, U.up, tanY);
  };

  const onUserInput = () => {
    if (['running', 'flying'].includes(stats.state)) {
      userTookControl = true;
      try { camera.cancelFlight(); } catch { /* none */ }
    }
  };
  for (const type of ['pointerdown', 'wheel', 'touchstart']) {
    scene.canvas.addEventListener(type, onUserInput, { passive: true });
    listeners.push(() => scene.canvas.removeEventListener(type, onUserInput));
  }
  const onKey = (ev) => { if (!ev.repeat) onUserInput(); };
  window.addEventListener('keydown', onKey, { passive: true });
  listeners.push(() => window.removeEventListener('keydown', onKey));

  const teardown = () => {
    if (dead) return;
    dead = true;
    window.__gevIntroActive = false;
    window.__gevIntroTilesBelowM = 0;
    document.body?.classList.remove('gev-intro-running', 'gev-intro-flight');
    // Release the 3D map a moment after the card has appeared, so the order is
    // animation, icons, info, then the real Google 3D world.
    setTimeout(() => {
      window.__gevIntroHoldTiles = false;
      try { scene.requestRender?.(); } catch { /* scene gone */ }
    }, 1600);
    for (const t of timers) clearTimeout(t);
    for (const off of listeners) off();
    try { longTaskObserver?.disconnect(); } catch { /* gone */ }
    removePre?.();
    if (stage) { try { scene.postProcessStages.remove(stage); } catch { /* gone */ } stage = null; }
    if (pulses) { try { scene.primitives.remove(pulses); } catch { /* gone */ } pulses = null; }
    if (held) { releaseContinuousRender('globe-intro'); held = false; }
    try {
      if (savedResolutionScale) viewer.resolutionScale = savedResolutionScale;
      savedResolutionScale = null;
      window.__gevResolutionScale = null;
      if (savedSse != null) scene.globe.maximumScreenSpaceError = savedSse;
      savedSse = null;
    } catch { /* viewer gone */ }
    liftOverlay(400);
    scene.requestRender?.();
    if (stats.state !== 'done') stats.state = ['running', 'flying'].includes(stats.state) ? 'aborted' : stats.state;
  };
  // Hard ceiling: nothing from the intro may outlive this.
  timers.push(setTimeout(() => { stats.state = stats.state === 'done' ? 'done' : 'timeout'; teardown(); }, 90000));

  // ---- 1. wait until the loading screens are gone ----
  const loadersGone = () => !isVisibleElement(document.getElementById('ios-loader')) &&
    !isVisibleElement(document.getElementById('loading-screen'));
  const waitStart = performance.now();
  const waitForLoaders = () => {
    if (dead) return;
    if (!loadersGone() && performance.now() - waitStart < 60000) {
      timers.push(setTimeout(waitForLoaders, 120));
      return;
    }
    if (reduced) {
      stats.state = 'reduced-motion';
      teardown();
      stats.state = 'reduced-motion';
      return;
    }
    // Start the Harmandir light-front immediately; realistic marker art loads
    // alongside it. The reveal pulse is its own cached glow sprite, so artwork
    // readiness is not a prerequisite for the cinematic.
    void prepareAllMarkerRasters().catch(() => {});
    settle();
  };

  // ---- 2. park the camera on the night globe and wait for a quiet main thread ----
  const START = { lon: DAWN_SOURCE.lon, lat: 22, h: 15_500_000 };
  const DRIFT = (/introdrift=0/.test(hash) || HOLD_GLOBE) ? 0 : 92;
  const END = { lon: DAWN_SOURCE.lon - DRIFT, lat: DRIFT ? 18 : 22, h: 15_500_000 };
  const setFar = (lon, lat, h) => camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(lon, lat, h),
    orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 },
  });
  let home = null;

  function settle() {
    stats.state = 'settling';
    window.__gevIntroActive = true;
    installIntroStyle();
    document.body?.classList.add('gev-intro-running');
    holdContinuousRender('globe-intro');
    held = true;
    // The wave paints a full-screen glow over the whole globe, so it is the one
    // moment worth trading pixel density for pace. adaptiveResolution rewrites
    // resolutionScale every frame, so pin the scale through its override hook
    // instead of writing viewer.resolutionScale directly (FXAA still runs on
    // top, so the edges stay smooth).
    try {
      savedResolutionScale = viewer.resolutionScale;
      window.__gevResolutionScale = Math.min(savedResolutionScale, 0.62);
    } catch { /* keep the app value */ }
    // Replaying the intro from a city view makes Cesium drop hundreds of tiles
    // and start hundreds more just as the wave begins. A coarser screen-space
    // error for the length of the cinematic keeps the streaming load flat; the
    // globe is under the night gradient anyway and the value is restored below.
    try {
      savedSse = scene.globe.maximumScreenSpaceError;
      scene.globe.maximumScreenSpaceError = Math.max(savedSse, 4);
    } catch { /* no globe */ }
    try { scene.requestRenderMode = false; } catch { /* keep */ }
    try { camera.cancelFlight(); } catch { /* none */ }
    home = {
      destination: Cesium.Cartesian3.clone(camera.positionWC),
      orientation: { heading: camera.heading, pitch: camera.pitch, roll: camera.roll },
    };
    setFar(START.lon, START.lat, START.h);
    updateCameraUniforms();

    // The stage is added now (fully dark) so its textures upload while the
    // launch cover is still up; the first visible frame is already night.
    stage = new Cesium.PostProcessStage({
      name: 'godsEyeView_dawnFromHarmandirSahib',
      fragmentShader: FRAGMENT,
      uniforms: {
        nightTexture: NIGHT_URL,
        cloudTexture: CLOUD_URL,
        u_camPos: () => U.camPos, u_fwd: () => U.fwd, u_right: () => U.right, u_up: () => U.up,
        u_src: () => srcScaled,
        u_front: () => U.front, u_soft: () => U.soft, u_dark: () => U.dark,
        u_clouds: () => U.clouds, u_seed: () => U.seed,
      },
    });
    U.dark = 1; U.front = 0; U.seed = 0.25; U.clouds = 0.9;
    scene.postProcessStages.add(stage);

    let lastBusy = performance.now();
    try {
      longTaskObserver = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) lastBusy = Math.max(lastBusy, e.startTime + e.duration);
      });
      longTaskObserver.observe({ type: 'longtask', buffered: false });
    } catch { longTaskObserver = null; }
    const settleStart = performance.now();
    let lastFrame = 0;
    removePre = scene.preRender.addEventListener(() => {
      if (dead) return;
      const now = performance.now();
      if (lastFrame && now - lastFrame > 50) lastBusy = Math.max(lastBusy, now);
      lastFrame = now;
      if (!userTookControl) setFar(START.lon, START.lat, START.h);
      updateCameraUniforms();
      const quiet = now - lastBusy > 900;
      const waited = now - settleStart;
      if (introMayBegin({ quiet, stageReady: Boolean(stage.ready), waitedMs: waited })) {
        stats.settleMs = Math.round(waited);
        stats.settleQuiet = quiet;
        stats.settleReady = Boolean(stage.ready);
        removePre?.();
        removePre = null;
        try { longTaskObserver?.disconnect(); } catch { /* gone */ }
        longTaskObserver = null;
        begin();
      }
    });
    // Hard timer fallback. Cesium stops its render loop while the tab is
    // hidden/occluded or the canvas is 0x0, and then the preRender gate above
    // never fires: the intro stayed in "settling" forever and the user saw a
    // frozen night globe. Start the dawn on wall-clock time regardless.
    timers.push(setTimeout(() => {
      if (dead || stats.state !== 'settling') return;
      stats.settleMs = Math.round(performance.now() - settleStart);
      stats.settleQuiet = false;
      stats.settleReady = Boolean(stage?.ready);
      removePre?.();
      removePre = null;
      try { longTaskObserver?.disconnect(); } catch { /* gone */ }
      longTaskObserver = null;
      begin();
    }, 2700));
    scene.requestRender?.();
  }

  // ---- 3. the dawn ----
  function begin() {
    if (dead || stats.state !== 'settling') return;
    stats.state = 'running';
    pulses = scene.primitives.add(new Cesium.BillboardCollection({ scene }));
    // One shared atlas entry: a string id, not a fresh canvas per billboard.
    const sprite = glowSprite().toDataURL('image/png');

    // Cluster markers into ~1 degree cells; one pulse per cell. Sorted by
    // their great-circle angle from Amritsar.
    const cells = new Map();
    const known = new Set();
    let order = [];
    let nextIdx = 0;
    const active = [];
    let rawCount = 0;
    const scanMarkers = (reach) => {
      const found = collectMarkers(viewer, pulses);
      const fresh = [];
      for (const p of found) {
        const key = `${Math.round(p.x / 50)}:${Math.round(p.y / 50)}:${Math.round(p.z / 50)}`;
        if (known.has(key)) continue;
        known.add(key);
        rawCount += 1;
        const n = Cesium.Cartesian3.normalize(p, new Cesium.Cartesian3());
        const ang = Math.acos(Math.max(-1, Math.min(1, Cesium.Cartesian3.dot(n, srcUnit))));
        if (ang <= reach) continue; // already in daylight: it is simply lit
        const lat = Math.asin(Math.max(-1, Math.min(1, n.z)));
        const lon = Math.atan2(n.y, n.x);
        const step = 1.0 * DEG;
        const latK = Math.floor(lat / step);
        const lonK = Math.floor((lon * Math.max(0.15, Math.cos(lat))) / step);
        const cellKey = `${latK}:${lonK}`;
        const cell = cells.get(cellKey);
        if (cell) { cell.weight += 1; continue; }
        if (cells.size >= maxPulses) continue;
        const m = { p, n, ang, weight: 1, bb: null, t0: 0 };
        cells.set(cellKey, m);
        fresh.push(m);
      }
      if (fresh.length) {
        // One batch of adds -> one vertex-buffer rebuild on the next frame.
        for (const m of fresh) {
          m.bb = pulses.add({
            position: m.p, image: sprite, width: 26, height: 26, scale: 0.01, show: false,
            color: new Cesium.Color(1, 0.9, 0.7, 0),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          });
        }
        const rest = order.slice(nextIdx).concat(fresh).sort((a, b) => a.ang - b.ang);
        order = order.slice(0, nextIdx).concat(rest);
      }
      stats.markers = rawCount;
      stats.cells = cells.size;
    };
    scanMarkers(-1);

    const visibleFromCamera = (m, camPos) => {
      const dx = camPos.x - m.p.x, dy = camPos.y - m.p.y, dz = camPos.z - m.p.z;
      return m.n.x * dx + m.n.y * dy + m.n.z * dz > 0;
    };

    const PULSE_MS = 1000 * SLOW;
    const pulseColor = new Cesium.Color(1, 0.9, 0.7, 0);
    // Every pulse is a live billboard write per frame, and Cesium rebuilds the
    // whole collection buffer when one changes. Hundreds at once bought nothing
    // the eye could see on a weak GPU, so the live set is bounded; markers past
    // the cap are simply lit by their own layer instead of bursting.
    const MAX_ACTIVE = 380;
    const SCAN_MS = 1500;
    const PRE_MS = 700 * SLOW; // overlay lifts while the seed of light brightens
    const t0 = performance.now();
    let lastScan = t0;
    let lastFrame = 0;
    // Minimum frames the light-front must take to cross the globe.
    const MIN_WAVE_FRAMES = 34;
    let waveProgress = 0;
    let waveEndAt = 0;
    let flyStarted = false;
    let flight = null;
    const frameLog = [];
    const waveLog = [];
    window.__gevIntroFrameLog = frameLog;
    window.__gevIntroWaveLog = waveLog;
    stats.startedAt = Math.round(t0);
    liftOverlay(PRE_MS + 300);

    const tick = () => {
      if (dead) return;
      const now = performance.now();
      let dt = 16;
      if (lastFrame) {
        dt = now - lastFrame;
        const d = +dt.toFixed(2);
        frameLog.push(d);
        if (!flyStarted) waveLog.push(d);
      }
      lastFrame = now;
      stats.frames += 1;
      const e = now - t0;

      // Seed: the light gathers at Harmandir Sahib before it spreads.
      const pre = clamp01(e / PRE_MS);
      const w0 = waveProgress;
      // Progress per frame: the clock rate when frames are healthy, but never
      // more than 1/MIN_WAVE_FRAMES per frame, so a struggling GPU still gets a
      // readable spread instead of the whole front jumping across in seven.
      // (min, not max — max let a 1000 ms frame swallow 15% of the wave.)
      waveProgress = Math.min(1, w0 + Math.min(dt / durationMs, 1 / MIN_WAVE_FRAMES));
      const w = waveProgress;
      U.seed = 0.25 + 0.75 * easeInOutSine(pre) * (1 - easeInOutSine(clamp01((w - 0.05) / 0.25)));
      U.front = Math.PI * 1.04 * easeInOutCubic(w);
      U.soft = 0.10 + 0.12 * easeInOutSine(w);
      if (w >= 1 && !waveEndAt) waveEndAt = now;
      const afterWave = waveEndAt ? now - waveEndAt : 0;
      const endFade = clamp01(afterWave / (900 * SLOW));
      U.dark = 1 - easeInOutSine(endFade);
      U.seed *= 1 - easeInOutSine(endFade);
      const h = camera.positionCartographic.height;
      U.clouds = 0.9 * clamp01((h - 2_500_000) / 6_000_000) * (1 - easeInOutSine(clamp01((e - PRE_MS - durationMs) / (flyHomeMs * 0.6))));

      // Camera: drift west with the light, then hand back to the app's view.
      if (!userTookControl && !flyStarted && !HOLD_GLOBE) {
        const cw = easeInOutSine(w);
        setFar(START.lon + (END.lon - START.lon) * cw, START.lat + (END.lat - START.lat) * cw, START.h);
      }
      // One continuous, eased camera path home (no Cesium flyTo: its arc
      // climbs first, which read as the camera "shifting up"). It starts while
      // the last of the wave is still crossing, so the dawn flows straight
      // into the descent with no pause.
      if (!flyStarted && w >= 0.9) {
        flyStarted = true;
        document.body?.classList.remove('gev-intro-running');
        // Holding the globe: no descent, so there is no transition to cover and
        // the tiles never get held back for an approach that will not happen.
        if (HOLD_GLOBE) {
          stats.state = 'holding';
        } else {
        // The descent is still part of the intro: keep the first-run card back
        // until the camera has landed, so nothing covers the transition.
        document.body?.classList.add('gev-intro-flight');
        // Keep the photoreal tiles back until ~90 km (globe hides below 60 km).
        window.__gevIntroTilesBelowM = 90_000;
        if (!userTookControl && home) {
          stats.state = 'flying';
          const c0 = camera.positionCartographic;
          const c1 = Cesium.Cartographic.fromCartesian(home.destination);
          if (c1) {
            let dLon = c1.longitude - c0.longitude;
            if (dLon > Math.PI) dLon -= 2 * Math.PI;
            if (dLon < -Math.PI) dLon += 2 * Math.PI;
            let dHead = (home.orientation.heading || 0) - camera.heading;
            dHead = Math.atan2(Math.sin(dHead), Math.cos(dHead));
            flight = {
              t0: now, ms: flyHomeMs,
              lon0: c0.longitude, dLon, lat0: c0.latitude, lat1: c1.latitude,
              lh0: Math.log(Math.max(50, c0.height)), lh1: Math.log(Math.max(50, c1.height)),
              head0: camera.heading, dHead,
              pitch0: camera.pitch, pitch1: home.orientation.pitch ?? -Math.PI / 2,
              roll1: home.orientation.roll || 0,
            };
          }
        }
        }
      }
      if (userTookControl) window.__gevIntroTilesBelowM = 0;
      if (flight && !userTookControl) {
        const f = clamp01((now - flight.t0) / flight.ms);
        const pe = easeInOutCubic(f);
        // Height falls monotonically on a log scale (never climbs).
        const he = easeInOutSine(f);
        // Tilt from straight-down to the saved view only in the last 40%.
        const te = easeInOutSine(clamp01((f - 0.6) / 0.4));
        camera.setView({
          destination: Cesium.Cartesian3.fromRadians(
            flight.lon0 + flight.dLon * pe,
            flight.lat0 + (flight.lat1 - flight.lat0) * pe,
            Math.exp(flight.lh0 + (flight.lh1 - flight.lh0) * he),
          ),
          orientation: {
            heading: flight.head0 + flight.dHead * te,
            pitch: flight.pitch0 + (flight.pitch1 - flight.pitch0) * te,
            roll: flight.roll1 * te,
          },
        });
        if (f >= 1) flight = null;
      }
      updateCameraUniforms();

      // Icons: reveal exactly as the front passes them.
      const reach = U.front - U.soft * 0.2;
      if (now - lastScan > SCAN_MS && w < 0.85) { scanMarkers(reach); lastScan = now; }
      while (nextIdx < order.length && order[nextIdx].ang <= reach) {
        const m = order[nextIdx];
        nextIdx += 1;
        if (w >= 1) continue; // past the end: no burst, they are simply lit
        if (active.length >= MAX_ACTIVE) continue;
        m.t0 = now;
        m.bb.show = true;
        active.push(m);
        stats.pulses += 1;
      }
      const camPos = camera.positionWC;
      for (let i = active.length - 1; i >= 0; i -= 1) {
        const m = active[i];
        const a = (now - m.t0) / PULSE_MS;
        if (a >= 1) {
          m.bb.show = false;
          active[i] = active[active.length - 1];
          active.pop();
          continue;
        }
        // Only write what changed. Each property set marks the collection dirty,
        // and the whole buffer is rebuilt on the next frame.
        const vis = visibleFromCamera(m, camPos);
        if (m.vis !== vis) { m.vis = vis; m.bb.show = vis; }
        if (!vis) continue;
        // Pop (overshoot) then a soft decay; bigger cells glow a touch larger.
        const big = Math.min(1.35, 0.85 + 0.12 * Math.log2(1 + m.weight));
        const popT = clamp01(a / 0.28);
        const scale = a < 0.28 ? 0.15 + 1.1 * easeOutBack(popT) : 1.25 - 0.45 * easeInOutSine((a - 0.28) / 0.72);
        m.bb.scale = scale * big;
        pulseColor.alpha = 0.9 * (a < 0.14 ? easeInOutSine(a / 0.14) : Math.pow(1 - (a - 0.14) / 0.86, 1.6));
        m.bb.color = pulseColor;
      }

      // Frame-gated, not clock-gated: the wave is only over once the front has
      // actually arrived on screen (waveEndAt is set by the frame loop), so a
      // slow GPU can never cut the spread short.
      const finished =
        afterWave > 300 &&
        active.length === 0 &&
        !flight;
      if (finished) {
        const summarize = (arr) => {
          const s = arr.slice(2);
          const mean = s.reduce((x, y) => x + y, 0) / Math.max(1, s.length);
          const sorted = [...s].sort((x, y) => x - y);
          return {
            fps: +(1000 / Math.max(1e-3, mean)).toFixed(1),
            p50: sorted[Math.floor(sorted.length * 0.5)] || 0,
            p95: sorted[Math.floor(sorted.length * 0.95)] || 0,
            max: sorted[sorted.length - 1] || 0,
            over25: s.filter((d) => d > 25).length,
            n: s.length,
          };
        };
        const all = summarize(frameLog);
        stats.fps = all.fps; stats.p95ms = all.p95; stats.maxMs = all.max; stats.longFrames = all.over25;
        stats.wave = summarize(waveLog);
        stats.state = 'done';
        teardown();
        stats.state = 'done';
      }
    };
    removePre = scene.preRender.addEventListener(tick);
    scene.requestRender?.();
  }

  timers.push(setTimeout(waitForLoaders, 60));
  return { destroy: teardown, stats };
}
