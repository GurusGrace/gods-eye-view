import { isConstrainedDevice } from './deviceProfile.js';
import * as Cesium from 'cesium';
import { applyModelAtmosphereWorkaround } from './atmosphereCompat.js';
import { installZeroSizeGuard } from './zeroSizeGuard.js';

const PINCH_ZOOM_MULTIPLIER = 8;
const MAX_PINCH_PIXEL_DELTA = 120;

function boundedPinchDelta(delta) {
  if (!Number.isFinite(delta) || delta === 0) return delta;
  return (
    Math.sign(delta) *
    Math.min(Math.abs(delta) * PINCH_ZOOM_MULTIPLIER, MAX_PINCH_PIXEL_DELTA)
  );
}

/**
 * Add browser trackpad pinch to Cesium's zoom inputs and return its disposer.
 * Browsers expose this gesture as a small pixel-mode Ctrl+wheel event.
 */
export function installTrackpadPinchZoom(
  viewer,
  { createWheelEvent = (type, init) => new WheelEvent(type, init) } = {},
) {
  const controller = viewer?.scene?.screenSpaceCameraController;
  const container = viewer?.container;
  const canvas = viewer?.canvas;
  if (!controller || !container || !canvas)
    throw new TypeError('A complete Cesium viewer is required');

  const originalZoomEventTypes = controller.zoomEventTypes;
  const zoomEventTypes = Array.isArray(originalZoomEventTypes)
    ? originalZoomEventTypes
    : originalZoomEventTypes === undefined
      ? []
      : [originalZoomEventTypes];
  const alreadyHandlesControlWheel = zoomEventTypes.some(
    (binding) =>
      binding?.eventType === Cesium.CameraEventType.WHEEL &&
      binding?.modifier === Cesium.KeyboardEventModifier.CTRL,
  );
  const configuredZoomEventTypes = alreadyHandlesControlWheel
    ? originalZoomEventTypes
    : [
        ...zoomEventTypes,
        {
          eventType: Cesium.CameraEventType.WHEEL,
          modifier: Cesium.KeyboardEventModifier.CTRL,
        },
      ];
  if (!alreadyHandlesControlWheel)
    controller.zoomEventTypes = configuredZoomEventTypes;

  const relayedEvents = new WeakSet();
  const relayPinch = (event) => {
    if (
      !event.ctrlKey ||
      relayedEvents.has(event) ||
      event.deltaMode !== 0 ||
      !Number.isFinite(event.deltaY) ||
      event.deltaY === 0
    )
      return;
    let relayed;
    try {
      relayed = createWheelEvent('wheel', {
        deltaX: event.deltaX,
        deltaY: boundedPinchDelta(event.deltaY),
        deltaZ: event.deltaZ,
        deltaMode: event.deltaMode,
        screenX: event.screenX,
        screenY: event.screenY,
        clientX: event.clientX,
        clientY: event.clientY,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
        view: globalThis.window,
      });
    } catch {
      // The registered Ctrl+wheel binding can still consume the original.
      return;
    }
    relayedEvents.add(relayed);
    event.preventDefault();
    event.stopPropagation();
    canvas.dispatchEvent(relayed);
  };
  container.addEventListener('wheel', relayPinch, {
    capture: true,
    passive: false,
  });

  let active = true;
  return () => {
    if (!active) return;
    active = false;
    container.removeEventListener('wheel', relayPinch, true);
    if (
      !alreadyHandlesControlWheel &&
      controller.zoomEventTypes === configuredZoomEventTypes
    )
      controller.zoomEventTypes = originalZoomEventTypes;
  };
}

/** Create the standard globe viewer in caller-owned, visible containers. */
export function createApplicationViewer({ container, creditContainer }) {
  if (!container || !creditContainer)
    throw new TypeError('Viewer and credit containers are required');
  // Render cost tuning: render at no more than 1.25x CSS pixels (native 1.75x/2x
  // panels cost ~2x GPU memory/fill for little visible gain), MSAA only on 1x-ish
  // displays, FXAA everywhere. preserveDrawingBuffer stays on: the voice viewport
  // capture (realtimeViewport.js) reads the canvas after an async frame wait.
  const deviceRatio = Math.max(1, Number(globalThis.window?.devicePixelRatio) || 1);
  // Phones/iOS: render at CSS-pixel resolution (a 3x iPhone otherwise pays
  // for ~1.6x the pixels); desktop keeps the 1.25 cap.
  const lowMem = isConstrainedDevice();
  const renderScale = lowMem ? 1 : Math.min(deviceRatio, 1.75);
  const viewer = new Cesium.Viewer(container, {
    timeline: false,
    animation: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    fullscreenButton: false,
    vrButton: false,
    selectionIndicator: false,
    infoBox: false,
    baseLayer: false,
    creditContainer,
    msaaSamples: lowMem || deviceRatio > 1.25 ? 1 : 2,
    contextOptions: { webgl: { preserveDrawingBuffer: true } },
  });
  try {
    viewer.targetFrameRate = 60;
    if (Cesium.RequestScheduler) {
      Cesium.RequestScheduler.maximumRequests = 64;
      Cesium.RequestScheduler.maximumRequestsPerServer = 24;
    }
    viewer.resolutionScale = renderScale;
    // Smooth, ShadowBroker-style motion: weighted inertia on spin, pan and
    // zoom so a flick glides and settles instead of snapping. Low zoom floor
    // lets you reach street level.
    const cameraControls = viewer.scene?.screenSpaceCameraController;
    if (cameraControls) {
      cameraControls.inertiaSpin = 0.88;
      cameraControls.inertiaTranslate = 0.88;
      cameraControls.inertiaZoom = 0.86;
      cameraControls.minimumZoomDistance = 15;
      cameraControls.maximumZoomDistance = 32_000_000;
    }
    // FXAA on: the owner wants everything extremely smooth — globe limb and
    // 3D items included (the earlier off-reading left pixelated edges).
    if (viewer.scene?.postProcessStages?.fxaa) {
      viewer.scene.postProcessStages.fxaa.enabled = true;
    }
    // Before any tile builds a draw command: Cesium's per-vertex model
    // atmosphere fails to LINK on Apple's Metal backend and kills the
    // render loop. See app/atmosphereCompat.js.
    applyModelAtmosphereWorkaround(viewer.scene);

    // Never render into a 0x0 buffer (minimized / hidden / collapsed); recover instead of the error panel.
    installZeroSizeGuard(viewer);
    // The real Earth stays visible underneath the 3D tiles at every zoom, so
    // zooming never swaps what the world is - it only adds detail.
    viewer.scene.globe.show = true;
    viewer.scene.globe.tileCacheSize = lowMem ? 250 : 1000;
    viewer.scene.globe.loadingDescendantLimit = 20;
    viewer.scene.globe.preloadAncestors = true;
    viewer.scene.globe.preloadSiblings = !lowMem;
    viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#07121e');
    viewer.scene.globe.tileLoadProgressEvent?.addEventListener?.(() => {
      viewer.scene?.requestRender?.();
    });
    viewer.scene.skyAtmosphere.show = true;
    viewer.scene.skyAtmosphere.atmosphereLightIntensity = 18;
    viewer.scene.skyAtmosphere.saturationShift = -0.12;
    viewer.scene.skyAtmosphere.brightnessShift = -0.08;
    return viewer;
  } catch (error) {
    viewer.destroy();
    throw error;
  }
}
