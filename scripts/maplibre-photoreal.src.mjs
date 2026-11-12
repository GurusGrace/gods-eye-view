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

export function initPhotoreal(container, key, { fov = 36.87 } = {}) {
  /* The 3D world is an overlay, not the product's artwork: the approved 3D
   * icons and the map labels keep the full device resolution. The tiles
   * renderer does not need MSAA or a 2x buffer - on a shared-memory GPU that
   * cost is what starves the frame rate and makes the globe stall. */
  const renderer = new THREE.WebGLRenderer({ antialias: false, logarithmicDepthBuffer: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(1);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, container.clientWidth / container.clientHeight, 2, 4.0e7);
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(1, 1, 1);
  scene.add(sun);

  const tiles = new TilesRenderer('https://tile.googleapis.com/v1/3dtiles/root.json');
  tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key }));
  /* GoogleCloudAuthPlugin asks for errorTarget 20, which pulls a very dense
   * tile set. Raising it keeps the photoreal readable while cutting the tile
   * count - the difference between a smooth globe and a stalled one. */
  tiles.errorTarget = 42;
  /* The library's default tile cache is 0.4 GB / 8000 tiles. On a shared-memory
   * GPU that is what takes the browser down when you fly away and come back.
   * A small, recent cache keeps the photoreal sharp near the camera and frees
   * everything else. */
  if (tiles.lruCache) {
    tiles.lruCache.maxSize = 400;
    tiles.lruCache.maxBytesSize = 80 * 1024 * 1024;
  }
  tiles.group.rotation.x = -Math.PI / 2; // glTF Y-up -> Z-up earth frame
  scene.add(tiles.group);
  tiles.setCamera(camera);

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
    const d = Math.min(Math.max(distance, 400), 45000);
    const ground = ecef(lat, lon, 0);
    const { up, east, north } = enu(lat, lon);
    const b = (bearing * Math.PI) / 180;
    const heading = east.clone().multiplyScalar(Math.sin(b)).add(north.multiplyScalar(Math.cos(b)));
    const p = (pitch * Math.PI) / 180;
    const pos = ground.clone()
      .add(up.clone().multiplyScalar(d * Math.cos(p)))
      .add(heading.clone().multiplyScalar(-d * Math.sin(p)));
    camera.position.copy(pos);
    camera.up.copy(up);
    camera.lookAt(ground);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
  };

  setView(31.62, 74.8765, 26000, 30, 58);

  /* Exactly one animation loop for the whole lifetime. setEnabled() only
   * flips a flag: the loop stays parked and does no tile work while the 3D
   * layer is off, and it never doubles up on repeated enable/disable. */
  let running = false;
  let lastFrame = 0;
  const MIN_FRAME_MS = 50; // the 3D overlay does not need 60 fps
  const animate = (now) => {
    requestAnimationFrame(animate);
    if (!running) return;
    /* While the dawn owns the screen the map is hidden; rendering the tiles
     * then is pure waste and competes with the intro animation. */
    if (container.style.visibility === 'hidden') return;
    /* Only pull tiles while the camera is near the ground. A distant camera
     * makes every tile in the tileset visible, which is how the renderer
     * used to stall on a long flight. */
    /* 26 km is about zoom 9.5: below that the tiles cover the region, above
     * it they cover continents and the queue explodes. */
    if (last.distance > 26000) return;
    if (now - lastFrame < MIN_FRAME_MS) return;
    lastFrame = now;
    tiles.update();
    renderer.render(scene, camera);
  };
  requestAnimationFrame(animate);

  return {
    setView,
    resize,
    /* True once real 3D geometry has been added to the scene. The map keeps
     * its raster imagery visible until then, so the overlay never opens on a
     * black or half-covered screen while tiles are still in flight. */
    isReady() { return tiles.group.children.length > 0; },
    setEnabled(on) { running = on; },
    destroy() { running = false; ro.disconnect(); tiles.dispose?.(); renderer.dispose(); },
  };
}
