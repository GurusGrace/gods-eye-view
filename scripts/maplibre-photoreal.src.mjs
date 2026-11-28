/* Google Photorealistic 3D Tiles as a library for the MapLibre hybrid globe.
 *
 * The map owns every input; this only renders. `setView(lat, lon, distance,
 * bearing, pitch)` places the camera at `distance` metres from the ground
 * point, orbit-style — the exact geometry MapLibre's globe camera uses, so the
 * photoreal world and the map's symbols stay glued together.
 *
 * altitude derivation (verified against maplibre's globe transform):
 *   distance_m = cameraToCenterDistance / worldSize * EARTH_CIRCUMFERENCE
 * at z10 ≈ 91 km, z17 ≈ 716 m — matching the visual scale at both ends.
 */
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin } from '3d-tiles-renderer/plugins';

const EARTH_R = 6378137;
const E2 = (1 / 298.257223563) * (2 - 1 / 298.257223563);

function ecef(latDeg, lonDeg, altM) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const N = EARTH_R / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
  return new THREE.Vector3(
    (N + altM) * Math.cos(lat) * Math.cos(lon),
    (N + altM) * Math.cos(lat) * Math.sin(lon),
    (N * (1 - E2) + altM) * Math.sin(lat),
  );
}

function enu(latDeg, lonDeg) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return {
    up: new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)),
    east: new THREE.Vector3(-Math.sin(lon), Math.cos(lon), 0),
    north: new THREE.Vector3(-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)),
  };
}

export function initPhotoreal(container, key, { fov = 36.87, cacheMB = 128 } = {}) {
  /* The 3D world is an overlay, not the product's artwork: the approved 3D
   * icons and the map labels keep the full device resolution. The tiles
   * renderer does not need MSAA or a 2x buffer - on a shared-memory GPU that
   * cost is what starves the frame rate and makes the globe stall. */
  const renderer = new THREE.WebGLRenderer({ antialias: false, logarithmicDepthBuffer: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(1);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
  container.appendChild(renderer.domElement);
  /* A lost WebGL context (common on shared-memory GPUs under pressure) blanks
   * the 3D canvas until restored. Ask the browser to restore it, and count it
   * so the debug overlay can show it. */
  let contextLost = 0, contextIsLost = false;
  /* The truth about the context: isContextLost() works whether the context
   * was lost, restored by the browser, or replaced by a new one. */
  const contextLostNow = () => {
    try { return !!(renderer.getContext() && renderer.getContext().isContextLost()); } catch { return false; }
  };
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost++;
    contextIsLost = true;
    pictureConfirmed = false;
    pixStats = null;
    console.warn('[photoreal] WebGL context lost');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => { contextIsLost = false; console.warn('[photoreal] WebGL context restored'); });

  const scene = new THREE.Scene();
  /* Near plane is retuned every setView. A fixed 2 m plane at a 17 m eye
   * height clips the first buildings, the other half of the zoom slide. */
  const camera = new THREE.PerspectiveCamera(fov, container.clientWidth / container.clientHeight, 0.5, 4.0e7);
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(1, 1, 1);
  scene.add(sun);

  const tiles = new TilesRenderer('https://tile.googleapis.com/v1/3dtiles/root.json');
  tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key }));
  /* Smooth hysteresis-damped errorTarget prevents mid-zoom LOD thrashing. */
  const errorTargetFor = (distanceM) => {
    if (!Number.isFinite(distanceM)) return 24;
    if (distanceM < 1500) return 12;
    if (distanceM < 6000) return 15;
    if (distanceM < 20000) return 18;
    return 24;
  };
  tiles.errorTarget = 24;
  tiles.errorThreshold = 60;
  /* Rock-steady cache at init: avoids mass eviction cliffs on zoom. */
  const maxBytesSize = Math.max(80, Math.min(192, Number(cacheMB) || 112)) * 1024 * 1024;
  if (tiles.lruCache) {
    tiles.lruCache.minSize = 320;
    tiles.lruCache.maxSize = 800;
    tiles.lruCache.maxBytesSize = maxBytesSize;
    tiles.lruCache.minBytesSize = Math.round(maxBytesSize * 0.75);
    tiles.lruCache.unloadPercent = 0.02; // evict a little at a time, never a whole level at once
  }
  /* Ancestors stay drawn until their children are ready, and siblings load
   * together so a pan does not open gaps (library defaults, set explicitly). */
  tiles.loadAncestors = true;
  tiles.loadSiblings = true;
  /* No LOD gaps: in 0.5.4 a REPLACE parent is drawn until ALL its children are
   * ready ("kicked" children load but are not shown). The gaps came from the
   * parent itself being evicted from the cache, which loadAncestors + the
   * cache floor above prevent. Also keep loaded-but-off-frustum tiles drawn
   * so the edge of the view does not pop while dragging. */
  tiles.displayActiveTiles = true;
  /* NO extra rotation: Google's tileset already delivers its content in the
   * earth frame this renderer uses, so the old -90 deg "Y-up -> Z-up" turn
   * rotated the whole planet. The tile fetched under a Tokyo camera was the
   * Alaska / North-Pacific one - a navy void, at every zoom, which is what
   * "the 3D map is not loading, just lines" actually was. Overridable with
   * ?rot3d=<deg> for diagnosis. */
  const rotQ = new URLSearchParams(location.search).get('rot3d');
  tiles.group.rotation.x = rotQ === null ? 0 : (Number(rotQ) * Math.PI) / 180;
  scene.add(tiles.group);
  tiles.setCamera(camera);
  tiles.setResolutionFromRenderer(camera, renderer);

  const resize = () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
    tiles.setResolutionFromRenderer(camera, renderer);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let last = { lat: 0, lon: 0, distance: 0, bearing: 0, pitch: 0 };
  const setView = (lat, lon, distance, bearing, pitch) => {
    /* Mid-flight the map's transform can hand over a camera that is far away
     * or not finite yet. Forwarding that to the tiles loader asks it for the
     * whole planet and wedges the GPU, so clamp and ignore nonsense. */
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(distance)) return;
    if (!Number.isFinite(bearing)) bearing = 0;
    if (!Number.isFinite(pitch)) pitch = 0;
    /* Remember the distance the map actually asked for; the clamp below is
     * only so the camera maths stays sane. */
    last = { lat, lon, distance, bearing, pitch };
    /* The 400 m floor here was the "zooming in displaces the model and the
     * lines" bug: the map keeps going to z19/z20/z22 (139 m / 69 m / 17 m to
     * the ground) while the tiles were still rendered from 400 m, so the
     * photoreal ground stopped following the camera around z17.5 and slid
     * away from the gold landmark and every vector line, which do stay in map
     * space. Follow the map all the way in; the frame is recentred below, so
     * the small numbers do not cost float precision. */
    const d = Math.min(Math.max(distance, 8), 140000);
    /* Smooth hysteresis-damped errorTarget: only update when target differs by >= 4. */
    const et = errorTargetFor(distance);
    if (Math.abs(et - tiles.errorTarget) >= 4) tiles.errorTarget = et;
    const ground = ecef(lat, lon, 0);
    const { up, east, north } = enu(lat, lon);
    const b = (bearing * Math.PI) / 180;
    const heading = east.clone().multiplyScalar(Math.sin(b)).add(north.multiplyScalar(Math.cos(b)));
    const p = (pitch * Math.PI) / 180;
    const pos = ground.clone()
      .add(up.clone().multiplyScalar(d * Math.cos(p)))
      .add(heading.clone().multiplyScalar(-d * Math.sin(p)));
    /* Frame the world on the point under the camera instead of on the centre
     * of the earth. At 17 m from the ground an ECEF position of ~6.4e6 m
     * leaves about a metre of float32 resolution in the shader, which shows up
     * as jitter and a slow slide of the tiles against the map. Subtracting the
     * ground point leaves the GPU with metre-scale numbers, so the tiles stay
     * welded to the vector layers at every zoom. */
    tiles.group.position.copy(ground).multiplyScalar(-1);
    camera.position.copy(pos).sub(ground);
    camera.up.copy(up);
    camera.lookAt(0, 0, 0);
    const eye = camera.position.length();
    camera.near = Math.max(0.05, Math.min(d * 0.05, eye * 0.25));
    camera.far = Math.max(d * 80, eye + EARTH_R * 2);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
  };

  setView(31.62, 74.8765, 26000, 30, 58);

  /* Exactly one animation loop for the whole lifetime. setEnabled() only
   * flips a flag: the loop stays parked and does no tile work while the 3D
   * layer is off, and it never doubles up on repeated enable/disable. */
  let running = false;
  let lastRenderTs = 0;
  let frames = 0;
  let pixStats = null;
  let pictureConfirmed = false;
  const resetPictureCheck = () => {
    pictureConfirmed = false;
    pixStats = null;
  };
  const hasPicture = () => {
    if (pictureConfirmed) return true;
    /* No sample yet is not proven. The satellite stays until the 3D
     * canvas has actually painted a city, not a flat placeholder. */
    if (!pixStats || pixStats.error) return false;
    if (pixStats.opaqueFraction < 0.9) return false;
    /* A real city has contrast. A flat grey or navy sheet does not. */
    if (pixStats.lumaStd < 12) return false;
    if (pixStats.blueFraction > 0.7 && pixStats.lumaStd < 18) return false;
    return true;
  };
  /* Lightweight 3x3 framebuffer sample: only runs until initial picture is
   * confirmed so we never stall the AMD Vega 8 GPU pipeline every 20 frames. */
  const sampleFrame = () => {
    try {
      const gl = renderer.getContext();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      if (!w || !h) return;
      const px = new Uint8Array(4);
      let opaque = 0, blueish = 0, n = 0;
      const lumas = [];
      const grid = [0.2, 0.5, 0.8];
      for (const fx of grid) {
        for (const fy of grid) {
          gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const [r, g, b, a] = px; n++;
          if (a > 10) opaque++;
          if (b > 1.3 * Math.max(r, g) && b > 25) blueish++;
          lumas.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
        }
      }
      const mean = lumas.reduce((s, v) => s + v, 0) / lumas.length;
      const std = Math.sqrt(lumas.reduce((s, v) => s + (v - mean) ** 2, 0) / lumas.length);
      pixStats = {
        samples: n, opaqueFraction: Math.round((opaque / n) * 100) / 100,
        blueFraction: Math.round((blueish / n) * 100) / 100,
        lumaMean: Math.round(mean), lumaStd: Math.round(std),
      };
    } catch (e) { pixStats = { error: String(e && e.message || e).slice(0, 90) }; }
  };
  const ensureContext = () => {
    if (contextLostNow()) { contextIsLost = true; return false; }
    if (contextIsLost) {
      contextIsLost = false;
      console.warn('[photoreal] WebGL context back');
      try { tiles.group.visible = true; } catch { /* not ready */ }
      if (!tiles.group.parent) scene.add(tiles.group);
    }
    return true;
  };
  const maybeSamplePicture = () => {
    if (!pictureConfirmed && frames % 15 === 0) {
      sampleFrame();
      if (hasPicture()) pictureConfirmed = true;
    }
  };
  const canRender = () => running && container.style.visibility !== 'hidden' && last.distance <= 140000;
  /* Lock-step synchronous render called directly by MapLibre's syncPhotorealCamera(). */
  const renderNow = () => {
    if (!canRender()) return;
    const now = performance.now();
    if (now - lastRenderTs < 16) return;
    if (!ensureContext()) return;
    lastRenderTs = now;
    tiles.update();
    renderer.render(scene, camera);
    frames++;
    maybeSamplePicture();
  };
  /* Lightweight background loop: only ticks at ~50ms while tiles are still
   * streaming/refining or waiting for initial picture confirmation. */
  const animate = (now) => {
    requestAnimationFrame(animate);
    if (!canRender()) return;
    const streaming = tiles.stats.downloading > 0 || tiles.stats.parsing > 0 || tiles.stats.queued > 0;
    if (!streaming && pictureConfirmed) return;
    if (now - lastRenderTs < 50) return;
    if (!ensureContext()) return;
    lastRenderTs = now;
    tiles.update();
    renderer.render(scene, camera);
    frames++;
    maybeSamplePicture();
  };
  requestAnimationFrame(animate);

  /* Temporary diagnostic hook (?debug3d=1): lets a real-GPU session inspect
   * what the tiles renderer is actually doing instead of guessing from pixels. */
  if (new URLSearchParams(location.search).get('debug3d') === '1') {
    window.__photorealDebug = () => {
      const cam = camera.position, c = new THREE.Vector3();
      camera.getWorldDirection(c);
      let withContent = 0, drawn = 0;
      for (const t of tiles.visibleTiles) {
        if (t.content) withContent++;
        if (t.__used || t.used) drawn++;
      }
      return {
        errorTarget: tiles.errorTarget, pixels: pixStats, tilesLoaded: tiles.stats.loaded, failed: tiles.stats.failed,
        visibleTiles: tiles.visibleTiles.size, withContent, drawn, used: tiles.stats.used,
        cam: [+cam.x.toFixed(1), +cam.y.toFixed(1), +cam.z.toFixed(1)],
        dir: [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)],
        fov: camera.fov, near: camera.near, far: camera.far,
        bg: scene.background ? String(scene.background.type || scene.background) : null,
        groupInScene: !!tiles.group.parent, groupVisible: tiles.group.visible, groupRot: +tiles.group.rotation.x.toFixed(3),
        groupChildren: tiles.group.children.length,
        last: last ? { lat: +last.lat.toFixed(4), lon: +last.lon.toFixed(4), distance: Math.round(last.distance) } : null,
        maxDepthSeen: (() => { let m = 0; for (const t of tiles.visibleTiles) m = Math.max(m, t.__depth ?? 0); return m; })(),
        blueFraction: pixStats && pixStats.blueFraction, lumaStd: pixStats && pixStats.lumaStd,
      };
    };
  }

  return {
    setView,
    renderNow,
    resize,
    hasPicture,
    resetPictureCheck,
    isReady() {
      const v = tiles.visibleTiles.size;
      if (!v) return false;
      if (tiles.loadProgress < 0.2 && v < 6) return false;
      return hasPicture();
    },
    state() {
      const st = tiles.stats; const c = tiles.lruCache || {};
      return { visible: tiles.visibleTiles.size, active: tiles.activeTiles.size, loaded: c.itemSet ? c.itemSet.size : null,
        cacheMB: Math.round((c.cachedBytes || 0) / 1048576), cacheMaxMB: Math.round((c.maxBytesSize || 0) / 1048576),
        progress: Math.round(tiles.loadProgress * 100) / 100, downloading: st.downloading, parsing: st.parsing, queued: st.queued,
        errorTarget: tiles.errorTarget, pixels: pixStats, pictureConfirmed,
        running, frames, contextLost, contextIsLost: contextIsLost || contextLostNow(), gpuObjects: renderer.info ? renderer.info.memory.geometries + 'g/' + renderer.info.memory.textures + 't' : null };
    },
    setEnabled(on) {
      running = on;
      if (!on) resetPictureCheck();
    },
    destroy() { running = false; ro.disconnect(); tiles.dispose?.(); renderer.dispose(); /* take the canvas with it, or the dead ones pile up */ renderer.domElement.remove(); },
  };
}
