import * as Cesium from 'cesium';

export const HARMADIR_STARTUP_DESTINATION = Object.freeze({
  longitude: 74.8765,
  latitude: 31.6199,
  height: 12_000,
  heading: 0,
  pitch: Cesium.Math.toRadians(-42),
  roll: 0,
});

export function setHarmandirStartupView(camera) {
  camera?.setView?.({
    destination: Cesium.Cartesian3.fromDegrees(
      HARMADIR_STARTUP_DESTINATION.longitude,
      HARMADIR_STARTUP_DESTINATION.latitude,
      HARMADIR_STARTUP_DESTINATION.height,
    ),
    orientation: {
      heading: HARMADIR_STARTUP_DESTINATION.heading,
      pitch: HARMADIR_STARTUP_DESTINATION.pitch,
      roll: HARMADIR_STARTUP_DESTINATION.roll,
    },
  });
}
