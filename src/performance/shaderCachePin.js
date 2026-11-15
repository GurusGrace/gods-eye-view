/**
 * Keep released shader programs cached instead of destroying them.
 *
 * Cesium's `Scene.initializeFrame` calls `shaderCache.destroyReleasedShaderPrograms()`
 * every 120 frames. A program whose refcount drops to zero for even one frame —
 * a cluster collection rebuilt across a zoom step, a marker-phase image swap, a
 * transient effect — lands in the release list, and if that 120-frame tick
 * happens to fire while it is there, the GL program is deleted. The next frame
 * that needs the same shader variant pays a full compile+link, which on this
 * box measures ~268 ms of pipeline stall each — the difference between a
 * gesture feeling alive and a slideshow.
 *
 * `getShaderProgram` re-acquires released-but-undestroyed programs as cache
 * hits (`delete this._shadersToRelease[keyword]`), so retention is free at
 * reuse time. Shader variants are bounded (globe surface imagery-count
 * variants, billboard/polyline/material programs), so keeping them for the
 * session costs a few MB at most. Under pressure — more than MAX_CACHED
 * programs — the original destroyer runs so one-off derived variants cannot
 * accumulate forever.
 */
export function installShaderCachePin(viewer) {
  const cache = viewer?.scene?.context?.shaderCache;
  if (!cache || cache.__gevShaderPin) return () => {};
  cache.__gevShaderPin = true;

  const original = cache.destroyReleasedShaderPrograms.bind(cache);
  const MAX_CACHED = 96;

  cache.destroyReleasedShaderPrograms = function pinnedDestroy() {
    if (this._numberOfShaders <= MAX_CACHED) return;
    original();
  };

  return () => {
    try { cache.destroyReleasedShaderPrograms = original; } catch { /* context gone */ }
    delete cache.__gevShaderPin;
  };
}
