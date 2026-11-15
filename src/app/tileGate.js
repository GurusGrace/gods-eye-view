import * as Cesium from 'cesium';

/**
 * Tile gate — keep the Google tiles on screen.
 *
 * First version cut the tiles at 400 km, which made the world visibly flatten
 * and fade as soon as you pulled back. At 400 km a city is still on screen.
 * Now the tiles stay until they are genuinely sub-pixel (2,500 km), and the
 * switch has hysteresis so a camera hovering near the line cannot thrash
 * show/hide every frame — that thrash was the stutter while panning.
 */
export function installTileGate(viewer, tileset, { maxHeight = 2_500_000, hysteresis = 250_000 } = {}) {
  if (!viewer || viewer.isDestroyed?.() || !tileset) return () => {};

  let visible = null;
  const update = () => {
    if (viewer.isDestroyed?.() || tileset.isDestroyed?.()) return;
    const h = viewer.camera.positionCartographic.height;

    if (visible === null) {
      visible = h < maxHeight;
      tileset.show = visible;
    } else if (visible && h > maxHeight + hysteresis) {
      visible = false;
      tileset.show = false;
      viewer.scene.requestRender?.();
    } else if (!visible && h < maxHeight - hysteresis) {
      visible = true;
      tileset.show = true;
      viewer.scene.requestRender?.();
    }
  };

  viewer.scene.preUpdate.addEventListener(update);
  update();

  if (typeof window !== 'undefined') {
    window.__gevTileGate = {
      maxHeight,
      get show() { return tileset.show; },
      get height() { return viewer.camera.positionCartographic.height; },
      toggles: 0,
    };
  }

  return () => {
    try { viewer.scene.preUpdate.removeEventListener(update); } catch { /* destroyed */ }
  };
}
