import * as Cesium from 'cesium';

/**
 * A real planet under the photoreal tiles.
 *
 * At orbital distance the app used only flat map imagery plus the night
 * lights, which reads as "a map with a dark rim". This puts NASA's Blue
 * Marble photograph on the ellipsoid at the bottom of the imagery stack, so
 * zoomed out the world is a lit planet, and zoomed in the Google 3D tiles
 * still take over exactly as before.
 *
 * Purely presentational: no coordinates, layers, selections or measurements
 * are touched. Removing the returned handle restores the previous imagery.
 */
const BLUE_MARBLE = new URL('../maps/assets/earth-blue-marble-4k.jpg', import.meta.url).href;

export function installGlobeRealism(viewer) {
  if (!viewer || viewer.isDestroyed?.() || !viewer.imageryLayers) return null;

  let layer = null;
  try {
    layer = viewer.imageryLayers.addImageryProvider(
      new Cesium.SingleTileImageryProvider({
        url: BLUE_MARBLE,
        rectangle: Cesium.Rectangle.MAX_VALUE,
        tileWidth: 4096,
        tileHeight: 2048,
      }),
      0,
    );
    layer.brightness = 1.02;
    layer.contrast = 1.06;
    layer.saturation = 1.12;
    layer.gamma = 1.0;
    layer.dayAlpha = 1.0;
    layer.nightAlpha = 0.0;
    layer.show = true;

    const globe = viewer.scene.globe;
    globe.baseColor = Cesium.Color.fromCssColorString('#0a1622');
    globe.showGroundAtmosphere = true;
    if (viewer.scene.skyAtmosphere) {
      viewer.scene.skyAtmosphere.show = true;
      viewer.scene.skyAtmosphere.brightnessShift = 0.06;
      viewer.scene.skyAtmosphere.saturationShift = 0.08;
    }
    viewer.scene.requestRender?.();
  } catch (error) {
    layer = null;
    if (typeof console !== 'undefined') console.warn('globe realism unavailable', error);
  }

  if (typeof window !== 'undefined') {
    window.__gevRealism = {
      ok: Boolean(layer),
      layers: viewer.imageryLayers.length,
      image: BLUE_MARBLE,
    };
  }

  return {
    layer,
    destroy() {
      try { if (layer) viewer.imageryLayers.remove(layer, true); } catch { /* already gone */ }
    },
  };
}
