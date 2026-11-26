/**
 * Surface visibility.
 *
 * The old rule swapped surfaces: 3D tiles near, satellite globe far. That swap
 * is the visible "pop" - the world changes identity as you cross one altitude.
 *
 * Seamless mode keeps the satellite globe underneath the photoreal tiles until
 * the visible close-range tiles have met their current-view LOD. This avoids
 * revealing an empty/partially loaded tile surface as a black gap. At global
 * scale the globe/imagery remains the fallback while Google streams.
 *
 * `seamless: false` restores the old exclusive swap.
 */
export const PHOTOREAL_NEAR_SURFACE_HEIGHT_M = 60_000;

/** True only when the visible Google tiles have produced a first rendered tile. */
export function photorealHasRenderedTiles(tileset) {
  const statistics = tileset?.statistics;
  if (!statistics) return false;
  return Number(statistics.numberOfTilesWithContentReady) > 0 ||
    Number(statistics.numberOfTilesSelected) > 0;
}

/** Keep the true globe visible until close-range photoreal content is drawable. */
export function photorealSurfaceReady(cameraHeight, tileset, { allowLoaded = true } = {}) {
  return Number.isFinite(cameraHeight) &&
    cameraHeight < PHOTOREAL_NEAR_SURFACE_HEIGHT_M &&
    tileset?.isDestroyed?.() !== true &&
    (photorealHasRenderedTiles(tileset) || (allowLoaded && tileset?.tilesLoaded === true));
}

export function applySurfaceVisibility({
  globe,
  tileset,
  imageryLayer,
  far,
  near = false,
  requestRender,
  seamless = true,
}) {
  let changed = false;
  const desired = seamless
    ? [
        // Keep the real Earth behind Google until the close view's requested
        // LOD is complete; this prevents black/unloaded holes during descent.
        [globe, far || !near],
        [tileset, !far],
        [imageryLayer, far],
      ]
    : [
        [globe, far],
        [tileset, !far],
        [imageryLayer, far],
      ];
  for (const [object, show] of desired) {
    if (object && object.show !== show) {
      object.show = show;
      changed = true;
    }
  }
  if (changed) requestRender?.();
  return changed;
}
