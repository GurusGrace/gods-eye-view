import * as Cesium from 'cesium';

/**
 * Camera presets for notable locations.
 * Phase 1 default: fly to Austin, TX on load.
 */
export const CAMERA_PRESETS = {
  austin: {
    destination: Cesium.Cartesian3.fromDegrees(-97.7431, 30.2672, 800),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-35),
      roll: 0.0,
    },
  },
  sf: {
    destination: Cesium.Cartesian3.fromDegrees(-122.4194, 37.7749, 1000),
    orientation: {
      heading: Cesium.Math.toRadians(30),
      pitch: Cesium.Math.toRadians(-30),
      roll: 0.0,
    },
  },
  nyc: {
    destination: Cesium.Cartesian3.fromDegrees(-73.9857, 40.7484, 1200),
    orientation: {
      heading: Cesium.Math.toRadians(-20),
      pitch: Cesium.Math.toRadians(-30),
      roll: 0.0,
    },
  },
};

/**
 * Fly the camera to a preset location with a smooth animation.
 */
export function flyToPreset(viewer, presetName, duration = 3.0) {
  const preset = CAMERA_PRESETS[presetName];
  if (!preset) return;

  viewer.camera.flyTo({
    destination: preset.destination,
    orientation: preset.orientation,
    duration,
    easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
  });
}

/**
 * Set camera to Austin on load with a cinematic fly-in.
 * @returns {Function} Cancels the pending or active startup flight.
 */
export function flyToAustin(viewer) {
  // Start close to the target octree branch so Austin 3D tiles begin streaming immediately at t=0
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(-97.7431, 30.2672, 720),
    orientation: {
      heading: Cesium.Math.toRadians(15),
      pitch: Cesium.Math.toRadians(-30),
      roll: 0.0,
    },
  });

  // Crisp settle fly-in within the exact same octree leaf branch
  const timer = setTimeout(() => {
    if (viewer.isDestroyed()) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(-97.7431, 30.2672, 600),
      orientation: {
        heading: Cesium.Math.toRadians(15),
        pitch: Cesium.Math.toRadians(-30),
        roll: 0.0,
      },
      duration: 0.5,
      easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
    });
  }, 80);
  return () => {
    clearTimeout(timer);
    if (!viewer.isDestroyed()) viewer.camera.cancelFlight();
  };
}

/**
 * Install keyboard zoom shortcuts (+ / = / PageUp to zoom in, - / _ / PageDown to zoom out)
 * when focus is not inside a text input or editable control.
 * @param {Cesium.Viewer} viewer
 * @param {Document} [doc]
 * @returns {Function} Cleanup function removing the listener.
 */
export function installCameraKeyboardZoom(viewer, doc = globalThis.document) {
  if (!viewer?.camera || !doc?.addEventListener) return () => {};
  const onKeyDown = (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target?.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = event.key;
    const isZoomIn = key === '+' || key === '=' || key === 'PageUp';
    const isZoomOut = key === '-' || key === '_' || key === 'PageDown';
    if (!isZoomIn && !isZoomOut) return;
    event.preventDefault();
    const height = Math.max(50, Number(viewer.camera.positionCartographic?.height) || 1000);
    const step = height * 0.32;
    if (isZoomIn) viewer.camera.zoomIn(step);
    else viewer.camera.zoomOut(step);
    viewer.scene?.requestRender?.();
  };
  doc.addEventListener('keydown', onKeyDown);
  return () => doc.removeEventListener('keydown', onKeyDown);
}
