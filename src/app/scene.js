import { createApplicationOperations } from './operations.js';
import * as Cesium from 'cesium';
import {
  createApplicationViewer,
  installTrackpadPinchZoom,
} from '../app/viewer.js';
import { registerDataCredits } from '../data/dataCredits.js';
import { configureCreditKeyboardAccess } from '../creditKeyboard.js';
import { MapStackController } from '../mapStackController.js';
import { loadPhotorealisticTileset } from '../mapStartup.js';
import { createEsriImagery, createIonImagery } from '../maps/imagery.js';
import { createWorldTerrain } from '../maps/terrain.js';
import { requestedStartupMap } from '../maps/startupChoice.js';
import { applySurfaceVisibility, photorealSurfaceReady } from '../maps/surfaceVisibility.js';
import { describePhotorealFailure } from '../maps/photorealFailure.js';
import { initLogoGaze } from '../logoGaze.js';
import {
  uninstallRenderGovernor,
  governorRequestRender,
} from '../renderGovernor.js';
import { describeError } from './errors.js';
import { installGoldenSource } from './goldenSource.js';
import { installSourceLinks } from '../ui/sourceLinks.js';
import { isConstrainedDevice } from './deviceProfile.js';
import { installGlobeIntro } from './globeIntro.js';
import { installGlobeRealism } from './globeRealism.js';
import { installQualityPass } from './qualityPass.js';
import { installTileGate } from './tileGate.js';
import { installGoldenEntry } from './goldenEntry.js';
import { setHarmandirStartupView } from './startupDestination.js';
import {
  installGoldenGrade,
  installPhotorealRealism,
  requestedQuality,
} from './realism.js';

/** Construct the application globe using the caller's local configuration. */
export async function createApplicationScene({
  requestServices,
  googleApiKey,
  googleTokens = null,
  cesiumToken,
  credits,
  MapController = MapStackController,
  mapOptions = {},
  loaderStatus,
  signal,
  defer,
}) {
  const operations = createApplicationOperations({
    requests: requestServices,
    signal,
  });
  defer(initLogoGaze());
  if (googleApiKey) window.__GOOGLE_MAPS_API_KEY__ = googleApiKey;
  loaderStatus.textContent = 'Configuring viewer...';
  // Provider attribution stays visible, including clean-view and recording.
  const creditContainer = document.createElement('div');
  creditContainer.id = 'cesium-credits';
  document.body.appendChild(creditContainer);
  defer(() => creditContainer.remove());
  const viewer = createApplicationViewer({
    container: 'cesiumContainer',
    creditContainer,
  });
  // Real planet under the photoreal tiles: NASA Blue Marble at the bottom of
  // the imagery stack so the globe reads as a lit world, not a flat map.
  const removeQuality = installQualityPass(viewer);
  defer(() => removeQuality());
  // Golden-hour grade: one warm key light over buildings, terrain and imagery
  // so the world reads as a lit photograph, not a flat map. `#golden=0` turns
  // it off; `#golden=0.8` strengthens it.
  const goldenMatch = String(window.location?.hash || '').match(/golden=([0-9.]+)/);
  const goldenHandle = installGoldenGrade(viewer, {
    intensity: goldenMatch ? Number(goldenMatch[1]) : 0.42,
  });
  if (goldenHandle) defer(() => goldenHandle.destroy());
  // Prewarm the real Google tile branch at the destination the golden intro
  // will return to. The intro may orbit at global scale, then eases back here.
  if (!requestedStartupMap(window.location?.hash, { cesiumToken })) {
    setHarmandirStartupView(viewer.camera);
  }
  defer(() => {
    uninstallRenderGovernor(viewer);
    if (!viewer.isDestroyed()) viewer.destroy();
  });
  defer(installTrackpadPinchZoom(viewer));
  registerDataCredits(viewer, credits);
  configureCreditKeyboardAccess(document);
  const requestedMap = requestedStartupMap(window.location?.hash, { cesiumToken });
  loaderStatus.textContent = requestedMap ? 'Loading the selected map...' :
    'Loading the photorealistic 3D world...';
  // Photoreal (Google Photorealistic 3D Tiles) is the default: it is the only
  // source with real buildings, streets and terrain. Flat imagery is the
  // fallback when the 3D tileset cannot be built.
  const startupMap = requestedMap || 'photoreal';
  const photoreal = startupMap !== 'photoreal' ? { tileset: null, route: 'deferred', errors: [] } : await loadPhotorealisticTileset(Cesium, {
    googleApiKey,
    googleTokens,
    cesiumToken,
  });
  const tileset = photoreal.tileset;
  window.__gevPhotoreal = {
    startupMap,
    route: photoreal.route,
    ok: Boolean(tileset),
    errors: photoreal.errors.map((e) => String(e?.message || e)),
  };
  if (!tileset && photoreal.errors.length) {
    // Record the cause in plain words so the screen and console can say why
    // the globe shows satellite imagery instead of Google 3D.
    const diagnosis = describePhotorealFailure(window.__gevPhotoreal.errors[0]);
    window.__gevPhotorealDiagnosis = diagnosis;
    console.warn(`[photoreal] ${diagnosis.title}. ${diagnosis.action}`);
  }
  window.__gevViewer = viewer;
  // A provider can finish after cancellation; retain ownership of its result.
  defer(() => {
    if (tileset && !tileset.isDestroyed()) {
      if (!viewer.scene.primitives.remove(tileset)) tileset.destroy();
    }
  });
  signal.throwIfAborted();
  if (tileset) {
    tileset.foveatedTimeDelay = 0.0;
    tileset.preloadFlightDestinations = true;
    if (tileset.environmentMapManager) {
      tileset.environmentMapManager.enabled = false;
    }
    tileset.tileLoadProgressEvent?.addEventListener?.(() => {
      viewer.scene?.requestRender?.();
    });
    viewer.scene.primitives.add(tileset);
    // King's rule: the Google tiles are invisible above 400 km and cost the GPU
    // real money. Off above, on below — the orbital globe stays sharp and fluid.
    const removeTileGate = installTileGate(viewer, tileset, { maxHeight: 2_500_000 });
    defer(() => removeTileGate());
    // Realism: adaptive screen-space error (fluid while moving, crisp when
    // still), full-frame sharpness, and a tile cache big enough that zooming
    // back into a visited city is instant. `#quality=high|balanced` softens it
    // for weaker GPUs; ultra is the default.
    const quality = requestedQuality(window.location?.hash);
    defer(
      installPhotorealRealism(viewer, tileset, {
        ultra: quality === 'ultra',
        quality,
      }),
    );
    window.__gevRealism = {
      quality,
      movingSse: tileset.maximumScreenSpaceError,
      foveated: tileset.foveatedScreenSpaceError,
    };
    // NOTE: Cesium World Terrain intentionally disabled â€” conflicts with Google 3D Tiles at high zoom.
    // Google Photorealistic 3D Tiles provide their own terrain/elevation.
    // The globe stays VISIBLE: it is the real Earth underneath the tiles, so
    // zooming never swaps surfaces and never pops. Tiles draw on top where
    // Google has scanned. Cesium World Terrain stays off near the ground.
    viewer.scene.globe.show = true;
  } else {
    /* Rate limits (429) and transient failures: retry quietly, three times. */
  schedulePhotorealRetry(viewer, photoreal, { googleApiKey, googleTokens, cesiumToken });

  if (photoreal.errors.length) {
      const tileError = photoreal.errors.at(-1);
      console.warn(
        '[Init] Google 3D Tiles unavailable, using the keyless globe:',
        tileError,
      );
      const tileErrorDetail = describeError(tileError);
      loaderStatus.textContent = `Google 3D Tiles unavailable (${tileErrorDetail}). Loading the keyless globe...`;
    }
    viewer.scene.globe.show = true;
  }

  loaderStatus.textContent = 'Initializing systems...';

  const mapStackController = new MapController(viewer, {
    requestRender: governorRequestRender,
    ...mapOptions,
    googleTileset: tileset,
    ...(!tileset && (googleApiKey || googleTokens || cesiumToken) ? {
      createPhotorealTileset: async ({ signal: sourceSignal }) => {
        sourceSignal.throwIfAborted();
        const result = await loadPhotorealisticTileset(Cesium, { googleApiKey, googleTokens, cesiumToken });
        if (sourceSignal.aborted && result.tileset && !result.tileset.isDestroyed()) result.tileset.destroy();
        sourceSignal.throwIfAborted();
        if (!result.tileset) throw new Error('Google 3D is unavailable; the selected map remains available.');
        result.tileset.enableCollision = true;
        return result.tileset;
      },
    } : {}),
    cesiumToken,
    initialStack: startupMap,
    // Task 5 (height-datum fix): rebroadcast stack changes as a window
    // CustomEvent so data layers (CCTV per-regime ground resolution) can
    // react without coupling MapStackController to layer modules. Fires on
    // 'switching'/'ready'/'error'; listeners derive the surface regime from
    // live scene state, so intermediate emissions are harmless.
    onChange: (state) => {
      window.dispatchEvent(
        new CustomEvent('gev:map-stack-changed', { detail: state }),
      );
    },
    onError: (message) => console.warn('[MapStack]', message),
  });
  defer(() => mapStackController.destroy());
  // Every icon already carries a golden light; this gives that light a single
  // origin at Harmandir Sahib, with rings travelling outward and a golden
  // thread to every mapped icon - one connected field, not scattered dots.
  const goldenSource = installGoldenSource(viewer, { grade: goldenHandle });
  // Per-record "Sources" strip (links built from the selected record's own fields).
  try { window.__gevSourceLinksOff = installSourceLinks(viewer); } catch (error) { console.warn('[sourceLinks]', error); }
  defer(() => goldenSource.destroy());
  window.__gevGoldenSource = goldenSource;
  // Google Photorealistic 3D Tiles stop selecting anything past roughly
  // 15,000 km, which draws an empty black frame. Hand the far view back to the
  // globe with real satellite imagery, and return to the 3D world on zoom-in,
  // so every zoom level shows something real.
  let satelliteUnderlay = null;
  if (tileset) {
    // Phones/iOS: no photoreal tiles above 2,000 km (they add nothing visible
    // from that high but cost memory); desktop keeps 14,000 km.
    const FAR_VIEW_M = isConstrainedDevice() ? 2_000_000 : 14_000_000;
    let farLayer = null;
    let farLayerPending = false;
    let nightLayer = null;
    let nightLayerPending = false;
    // NOTE: the map stack's own "CareGap Earth" layer is already Esri World
    // Imagery (real satellite photography), so adding a second copy only
    // fought it for z-order. The realism work happens in the LIGHTING and the
    // colour grade, plus a slight boost applied to the base layer after the
    // stack is set (see below).
    // Real elevation for the globe. The tileset carries its own terrain where
    // Google scanned; everywhere the globe shows instead, Cesium World Terrain
    // gives true height so mountains and plains are real geometry, not a ball.
    let terrainReady = false;
    const ensureTerrain = () => {
      if (terrainReady || !cesiumToken) return;
      terrainReady = true;
      createWorldTerrain(cesiumToken)
        .then(({ provider }) => {
          if (viewer.isDestroyed()) return;
          viewer.terrainProvider = provider;
          viewer.scene.requestRender?.();
        })
        .catch(() => {
          terrainReady = false;
        });
    };
    const syncFarView = () => {
      if (viewer.isDestroyed()) return;
      const photorealActive = mapStackController.getActiveId?.() === 'photoreal';
      const camHeight = viewer.camera.positionCartographic.height;
      // During the dawn intro's descent the satellite globe carries the whole
      // fall; the photoreal tiles join only near the ground (their coarse
      // mid-altitude levels read as a different map popping in).
      const introHold = Number(window.__gevIntroTilesBelowM) || 0;
      // The whole intro (dawn, icons, descent, info card) shows the satellite
      // globe; Google 3D is released only afterwards.
      const holdTiles = window.__gevIntroHoldTiles === true;
      const far = holdTiles || camHeight > FAR_VIEW_M || (introHold > 0 && camHeight > introHold);
      if (far) ensureTerrain();
      // A real Earth is lit: keep the day/night terminator, the ground
      // atmosphere and the city lights, instead of an evenly-lit cartoon ball.
      // The night side stays readable because the Earth-at-Night layer draws
      // only where the sun has set. (This used to force lighting OFF on every
      // camera move, which flattened the globe — the sun is what makes the
      // far view photorealistic.)
      if (!viewer.scene.globe.enableLighting) {
        viewer.scene.globe.enableLighting = true;
        viewer.scene.requestRender?.();
      }
      if (viewer.scene.globe.showGroundAtmosphere === false) {
        viewer.scene.globe.showGroundAtmosphere = true;
        viewer.scene.requestRender?.();
      }
      if (!nightLayer && !nightLayerPending && cesiumToken) {
        nightLayerPending = true;
        createIonImagery(3812, cesiumToken)
          .then((provider) => {
            if (viewer.isDestroyed()) return;
            nightLayer = viewer.imageryLayers.addImageryProvider(provider);
            nightLayer.dayAlpha = 0.0;
            nightLayer.nightAlpha = 1.0;
            nightLayer.brightness = 1.35;
            nightLayer.gamma = 1.15;
            viewer.scene.requestRender?.();
          })
          .catch(() => {})
          .finally(() => {
            nightLayerPending = false;
          });
      }
      if (!farLayer && !farLayerPending) {
        farLayerPending = true;
        createEsriImagery()
          .then((provider) => {
            if (viewer.isDestroyed()) return;
            farLayer = viewer.imageryLayers.addImageryProvider(provider);
            farLayer.show = true;
            viewer.scene.requestRender?.();
          })
          .catch(() => {})
          .finally(() => {
            farLayerPending = false;
          });
      }
      // A tileset object can exist while every tile request fails (for example
      // a 403 from the Map Tiles API). Treat any recorded error - or a missing
      // tileset - as unavailable, otherwise the base globe is hidden for a
      // surface that never arrives and the world renders empty.
      const tilesetUnavailable = photorealActive && (
        !tileset ||
        window.__gevPhotoreal?.ok === false ||
        Number(window.__gevPhotoreal?.errors?.length) > 0
      );
      // A tileset that cannot fetch tiles still costs a full scene traversal
      // every frame. Switch it off entirely instead of merely covering it.
      if (tilesetUnavailable && tileset && tileset.show !== false) tileset.show = false;
      const closeSurfaceReady = photorealActive && !tilesetUnavailable &&
        photorealSurfaceReady(camHeight, tileset);
      applySurfaceVisibility({
        globe:viewer.scene.globe,tileset,imageryLayer:farLayer,far,
        near: closeSurfaceReady,
        requestRender:()=>viewer.scene.requestRender?.(),
      });
    };
    const removeFarView = viewer.scene.preRender.addEventListener(syncFarView);
    defer(() => {
      removeFarView?.();
      if (farLayer && !viewer.isDestroyed()) viewer.imageryLayers.remove(farLayer, true);
      if (nightLayer && !viewer.isDestroyed()) viewer.imageryLayers.remove(nightLayer, true);
    });
  }
  const availableStartupMap=mapStackController.isStackAvailable(startupMap)?startupMap:'caregap-earth';
  await mapStackController.setStack(availableStartupMap, {
    silent: true,
  });
  // The stack has just added its base imagery. Give the globe a photographic
  // punch - a little more light, contrast and colour - so the Earth reads as
  // photography rather than a dim base map.
  if (!viewer.isDestroyed()) {
    const boostGlobe = () => {
      // The real Earth must be present under the tiles, and steps aside only
      // when the tileset fills the frame at street level.
      const tilesetUnavailable =
        !photoreal?.tileset ||
        photoreal?.ok === false ||
        Number(photoreal?.errors?.length) > 0;
      viewer.scene.globe.show = tilesetUnavailable || !photorealSurfaceReady(
        viewer.camera.positionCartographic.height,
        tileset,
      );
      viewer.scene.globe.showGroundAtmosphere = true;
      for (let i = 0; i < viewer.imageryLayers.length; i += 1) {
        const layer = viewer.imageryLayers.get(i);
        if (!layer) continue;
        layer.brightness = 1.06;
        layer.contrast = 1.08;
        layer.saturation = 1.07;
      }
      viewer.scene.requestRender?.();
    };
    boostGlobe();
    for (const delay of [2500, 8000, 16000]) setTimeout(boostGlobe, delay);
  }

  // The launch cinematic is its own overlay: it freezes the first finished
  // frame, plays the light leaving Harmandir Sahib and the icons igniting over
  // it, then dissolves into the live globe. Because it never touches the
  // Cesium scene, the map underneath is already rendered when it lifts.
  if (!viewer.isDestroyed()) {
    // Dawn from Harmandir Sahib: the night globe lights up outward from
    // Amritsar and every icon pops in as the light reaches it. It starts by
    // itself once the loading screens are gone and removes itself afterwards.
    try {
      const intro = installGlobeIntro(viewer);
      defer(() => intro.destroy());
    } catch (e) {
      window.__gevIntroError = String((e && e.message) || e);
      document.getElementById('gev-intro')?.remove();
    }
  }

  signal.throwIfAborted();
  return { viewer, tileset, mapStackController, operations };
}

function schedulePhotorealRetry(viewer, photoreal, credentials) {
  if (!photoreal || photoreal.tileset || !photoreal.errors?.length) return;
  let attempt = 0;
  const tick = async () => {
    if (viewer?.isDestroyed?.()) return;
    if (attempt >= 3) return;
    attempt++;
    try {
      const again = await loadPhotorealisticTileset(Cesium, credentials);
      if (again?.tileset) {
        again.tileset.maximumScreenSpaceError = 20;
        again.tileset.foveatedScreenSpaceError = 0;
        again.tileset.foveatedTimeDelay = 0;
        viewer.scene.primitives.add(again.tileset);
        viewer.scene.requestRender?.();
        photoreal.tileset = again.tileset;
        window.__gevPhotoreal = { ...(window.__gevPhotoreal || {}), ok: true, route: again.route, errors: [] };
      } else {
        setTimeout(tick, 25000);
      }
    } catch {
      setTimeout(tick, 25000);
    }
  };
  setTimeout(tick, 25000);
}
