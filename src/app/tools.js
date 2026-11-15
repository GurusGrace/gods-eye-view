import { SceneDirector } from '../scenes/director.js';
import { initAnnotations } from '../annotations/index.js';
import { followImageryHost } from '../maps/imageryHost.js';
import { initDrawTool } from '../annotations/drawTool.js';
import { initImageryBoxTool } from '../ui/imageryBoxTool.js';
import { createRecentImageryPanel } from '../ui/recentImagery.js';
import { initGevVoiceCommands } from '../voice/gevRealtime.js';
import { installViews, isEmbeddedInline } from './embed.js';
import { sampleLayerScene } from '../performance/layerFrameSample.js';
import { installTileTraversalPump } from '../performance/tileTraversalPump.js';
import { installCameraHeightCache } from '../performance/cameraHeightCache.js';
import { installSmoothWheelZoom } from '../performance/smoothWheelZoom.js';
import { installAdaptiveResolution } from '../performance/adaptiveResolution.js';
import { installShaderCachePin } from '../performance/shaderCachePin.js';
import { installShaderPrewarm } from './shaderPrewarm.js';
import { installMotionTileBudget } from '../performance/motionTileBudget.js';
import { installTileSettleFade } from '../performance/tileSettleFade.js';
import { installFarEarth } from '../maps/farEarth.js';
import { installCaregapBuildings } from '../maps/caregapBuildings.js';
import { installCaregapEarthLighting } from '../maps/caregapEarthLighting.js';
import { installNavigationQualityView } from '../caregap/navigationQualityView.js';
import { installScopeMask, destroyScopeMask } from '../scopeMask.js';
import {
  installRenderGovernor,
  getRenderGovernorDiagnostics,
  governorRequestRender,
  holdContinuousRender,
  releaseContinuousRender,
} from '../renderGovernor.js';

/** Attach scene tools, rendering listeners and the application debug handle. */
export function createApplicationTools({
  scene,
  controls,
  data,
  loadingScreen,
  placeSearch,
  voice = {},
  startChrome,
  onSceneDirector,
  sceneDataPacks,
  signal,
  defer,
}) {
  const { viewer, tileset, mapStackController, operations } = scene;
  const { styleManager, weatherEffects, cockpitCloudEffects } = controls;
  const { dataManager } = data;
  defer(installNavigationQualityView(viewer));
  const sceneDirector = new SceneDirector(viewer, styleManager, dataManager, {
    dataPacks: sceneDataPacks,
    isMapStackAvailable: (id) =>
      mapStackController?.isStackAvailable(id) === true,
  });
  dataManager.layers
    .get('bhote-koshi-2026')
    ?.module.attachSceneController(sceneDirector);
  defer(() => sceneDirector.destroy());
  onSceneDirector?.(sceneDirector);
  const annotations = initAnnotations({
    viewer,
    tileset,
    placeSearch,
    resolver: operations.annotationResolver,
  });
  defer(() => {
    if (window.__gevAnnotations === annotations) delete window.__gevAnnotations;
    annotations.destroy();
  });
  // DISPLAY ▸ Draw: the same whiteboard, drawn by hand. It claims the pointer
  // while a session is open, so its teardown belongs to the application
  // lifetime rather than to whoever last pressed the button.
  const drawTool = initDrawTool({ viewer, annotations });
  defer(() => drawTool?.destroy());
  // DATA ▸ Recent Imagery: the box tool claims the pointer like Draw and the
  // panel lives on the right rail, so both belong to the application
  // lifetime. The tileset lets the layer drape while the globe is hidden.
  const recentImagery = dataManager.layers.get('recent-imagery')?.module;
  if (recentImagery) {
    defer(followImageryHost(recentImagery, mapStackController, tileset));
    const imageryBoxTool = initImageryBoxTool({
      viewer,
      onBox: (box) => recentImagery.setBox(box),
      onCancel: (reason, message, box) => {
        if (message) recentImagery.reportBoxRefusal(message, box);
      },
      onActive: (active) => recentImagery.setToolActive(active),
      // The tool takes Escape in a capture listener, so the panel's order
      // (clear a preview before cancelling the tool) is applied here.
      onEscape: () => recentImagery.clearPreview(),
    });
    // The readout mounts in its rail body through the layer panel, like the
    // weather readout.
    data.presentation.attachRecentImagery((container) =>
      createRecentImageryPanel({
        container,
        viewer,
        layer: recentImagery,
        tool: imageryBoxTool,
      }),
    );
    // The live gate's handle (scripts/qa-recent-imagery.mjs).
    const recentImageryHandle = { layer: recentImagery, tool: imageryBoxTool };
    window.__gevRecentImagery = recentImageryHandle;
    defer(() => {
      if (window.__gevRecentImagery === recentImageryHandle)
        delete window.__gevRecentImagery;
      data.presentation.attachRecentImagery(null);
      imageryBoxTool?.destroy();
    });
  }
  if (startChrome)
    defer(startChrome({ loadingScreen, styleManager, dataManager, signal }));
  // Idle render governor: flips the scene into requestRenderMode whenever
  // nothing animates per frame. Installed AFTER every module above has had
  // its chance to register pre-install holds. (perf wave 2)
  installRenderGovernor(viewer);
  defer(installCaregapEarthLighting(viewer, mapStackController));
  defer(installCaregapBuildings(viewer, mapStackController));
  // Keep one geographic surface throughout normal zoom. The dated orbital
  // model remains available for explicit preview rather than swapping in-flight.
  if(new URLSearchParams(window.location.search).has('orbitalPreview'))defer(installFarEarth(viewer, {
    controller: mapStackController,
    hasDrapedImagery: () => ['weather-radar','weather-satellite','recent-imagery']
      .some(id => dataManager.layers.get(id)?.enabled),
  }));
  defer(installTileTraversalPump(viewer, {
    getTileset: () => mapStackController?.getImageryHostTileset?.() || tileset,
  }));
  if (!(import.meta.env.DEV && new URLSearchParams(window.location.search).has('qaMotion'))) {
    defer(installCameraHeightCache(viewer));
    defer(installSmoothWheelZoom(viewer));
    defer(installAdaptiveResolution(viewer));
    // Shader programs must survive the 120-frame release sweep, or every
    // gesture that crosses a cluster/marker phase rebuild pays ~268 ms link
    // stalls per evicted variant. See performance/shaderCachePin.js.
    defer(installShaderCachePin(viewer));
    // Compile lazy shader variants off the gesture path (~230 ms per first-time
    // link otherwise). See app/shaderPrewarm.js.
    defer(installShaderPrewarm(viewer));
    // Motion-only detail budget (opt-in with ?motionbudget). Off by default now:
    // installPhotorealRealism already coarsens the tileset while the camera
    // moves, and stacking a 2x multiplier on top of that made the ground step
    // blur -> sharper -> sharp for every wheel tick.
    if (new URLSearchParams(window.location.search).has('motionbudget')) {
      defer(installMotionTileBudget(viewer));
    }
    // Marker/ground sync only. The tileset detail budget is already owned by
    // installPhotorealRealism and the globe's by qualityPass; a third writer on
    // the same knobs is what made the map morph between blurry and sharp.
    if (!new URLSearchParams(window.location.search).has('nofade')) {
      defer(installTileSettleFade(viewer));
    }
  }

  // Install the explicit scope mask used by the DISPLAY controls.
  // scope mask retired: the keyhole vignette darkened the world as the camera
  // pulled back, which read as "the map fades". Crisp edge to edge now.
  // installScopeMask(viewer);
  defer(() => destroyScopeMask());

  // The follow camera recomputes the tracked target's dead-reckon position
  // every frame — tracking anything is a per-frame animation. (perf wave 2)
  const removeTrackingListener = viewer.trackedEntityChanged.addEventListener(
    () => {
      if (viewer.trackedEntity) holdContinuousRender('tracked-entity');
      else releaseContinuousRender('tracked-entity');
    },
  );

  // Hidden-state suspension (perf wave 2): when the window/tab is hidden,
  // stop the default render loop outright — a hidden canvas repaints for
  // nobody, and browser rAF throttling still lets throttled frames burn
  // GPU. Holder/data state is untouched, so return is seamless: restore
  // the loop, refresh the one DOM surface we gated, render a frame.
  const syncVisibilitySuspension = () => {
    // A panel's host may report it hidden while it is on screen; the panel
    // keeps drawing itself (see keepPanelRendering in embed.js).
    const hidden = document.hidden && !isEmbeddedInline();
    viewer.useDefaultRenderLoop = !hidden;
    cockpitCloudEffects?.setSuspended?.(hidden);
    if (!hidden) {
      data.presentation.flushVisible();
      governorRequestRender('visibility-restore');
    }
  };
  document.addEventListener('visibilitychange', syncVisibilitySuspension);
  defer(() =>
    document.removeEventListener('visibilitychange', syncVisibilitySuspension),
  );
  defer(() => {
    removeTrackingListener();
    releaseContinuousRender('tracked-entity');
  });
  // Apply the CURRENT state too — bootstrap can complete while the tab is
  // already hidden, and waiting for the next transition would leave the
  // loop burning behind a hidden tab. (perf wave 2 fix)
  syncVisibilitySuspension();

  const debug = {
    viewer,
    styleManager,
    tileset,
    dataManager,
    sceneDirector,
    mapStackController,
    annotations,
    weatherEffects,
    cockpitCloudEffects,
    getRenderGovernorDiagnostics,
    surfaceServices: operations.surface,
    requestRender: governorRequestRender,
  };
  if (import.meta.env.DEV) {
    debug.sampleLayerPerformance = (options = {}) =>
      sampleLayerScene({
        ...options,
        viewer,
        dataManager,
        getRenderDiagnostics: getRenderGovernorDiagnostics,
      });
    if (new URLSearchParams(window.location.search).has('qaMotion')) {
      import('../performance/motionProbe.js').then(({installMotionProbe}) => {
        if (signal?.aborted) return;
        defer(installMotionProbe({viewer, sample:debug.sampleLayerPerformance}));
      });
    }
  }
  window.__godsEyeView = debug;
  defer(() => {
    if (window.__godsEyeView === debug) delete window.__godsEyeView;
  });
  const voiceCommands = initGevVoiceCommands({
    ...voice,
    floorServices: operations.surface.groundFloor,
    annotationResolver: operations.annotationResolver,
    searchNavigation: operations.searchAndFlyTo,
    signal,
    placeSearch,
    viewer,
    styleManager,
    dataManager,
    sceneDirector,
    annotations,
  });
  defer(() => viewer.__gevViewTargetPrewarmDispose?.());
  defer(() => {
    voiceCommands.stop({ removeUi: true });
    if (window.__gevVoiceCommands === voiceCommands)
      delete window.__gevVoiceCommands;
  });
  debug.voiceCommands = voiceCommands;
  defer(
    installViews({
      shell: styleManager,
      viewer,
      dataManager,
      run: (name, args) => voiceCommands.runner(name, args, { signal }),
      signal,
    }),
  );
  return { sceneDirector, annotations, voiceCommands };
}
