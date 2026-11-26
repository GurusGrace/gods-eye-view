/**
 * Zero-size render guard.
 *
 * Cesium throws `DeveloperError: Expected width to be greater than 0`
 * (Check.typeOf.number.greaterThan <- new Texture <- FramebufferManager.update
 * <- GlobeDepth.update <- Scene.updateAndExecuteCommands) when the scene
 * renders into a 0x0 drawing buffer. That happens when the window is
 * minimized, the tab is hidden, or the container collapses (display:none or
 * 0 height). Direct `scene.render()` calls (the tile pump in tools.js, panel
 * keep-alive) skip CesiumWidget's own size check. The widget's render loop
 * then stops and shows its error panel.
 *
 * This guard:
 *  - skips scene.render while the canvas or its drawing buffer is 0 in either
 *    dimension, or the page is hidden (inline embeds keep drawing);
 *  - keeps resolutionScale finite and big enough for a drawing buffer of at
 *    least 1x1;
 *  - replaces Cesium's error panel with a console warning and restarts the
 *    default render loop once the canvas has a valid size again
 *    (ResizeObserver, visibilitychange and a slow poll as fallback).
 */
export function installZeroSizeGuard(viewer, {
  windowRef = globalThis.window,
  documentRef = globalThis.document,
  logger = globalThis.console,
} = {}) {
  const scene = viewer?.scene;
  const canvas = scene?.canvas;
  if (!scene || !canvas || typeof scene.render !== 'function') return () => {};
  const widget = viewer.cesiumWidget || viewer;
  try { widget.showRenderLoopErrors = false; } catch {}

  const stats = { skipped: 0, errors: 0, recoveries: 0, contextLost: 0, lastError: null };
  const hiddenBlocks = () => documentRef?.hidden === true && globalThis.GEV_EMBED_INLINE !== true;
  const hasClientSize = () => canvas.clientWidth > 0 && canvas.clientHeight > 0;
  const gl = () => scene.context?._gl;
  // drawingBufferWidth/Height read 0 when the WebGL context is lost (GPU reset,
  // GPU memory pressure, driver update) - the same 0-size texture path.
  const hasBuffer = () => {
    if (!(canvas.width > 0 && canvas.height > 0)) return false;
    const g = gl();
    if (!g) return true;
    if (g.isContextLost?.()) return false;
    return g.drawingBufferWidth > 0 && g.drawingBufferHeight > 0;
  };
  const dpr = () => Math.max(Number(windowRef?.devicePixelRatio) || 1, 1e-3);

  function clampResolution() {
    let rs = Number(viewer.resolutionScale);
    if (!(Number.isFinite(rs) && rs > 0)) rs = 1;
    const minSide = Math.min(canvas.clientWidth, canvas.clientHeight);
    // Cesium multiplies by devicePixelRatio only when browser-recommended resolution is off.
    const k = widget.useBrowserRecommendedResolution === false ? dpr() : 1;
    if (minSide > 0 && Math.floor(minSide * rs * k) < 1) rs = Math.ceil(100 / (minSide * k)) / 100;
    if (rs !== viewer.resolutionScale) { try { viewer.resolutionScale = rs; } catch {} }
  }

  const originalRender = scene.render;
  scene.render = function guardedRender(...args) {
    if (!hasClientSize() || !hasBuffer() || hiddenBlocks()) { stats.skipped++; return undefined; }
    return originalRender.apply(this, args);
  };

  let recoverTimer = null;
  let recoverPending = false;
  let recentErrors = [];
  function tryRecover() {
    recoverTimer = null;
    if (viewer.isDestroyed?.() || !recoverPending) return;
    if (hasClientSize() && !hiddenBlocks()) {
      clampResolution();
      try { viewer.resize?.(); } catch {}
      if (hasBuffer()) {
        recoverPending = false;
        stats.recoveries++;
        viewer.useDefaultRenderLoop = true;
        scene.requestRender?.();
        logger?.info?.('[GEV] render loop resumed after', stats.lastError);
        return;
      }
    }
    scheduleRecover(500);
  }
  function scheduleRecover(ms) {
    if (recoverTimer || !windowRef?.setTimeout) return;
    recoverTimer = windowRef.setTimeout(tryRecover, ms);
  }
  const removeErrorListener = scene.renderError?.addEventListener?.((_scene, error) => {
    stats.errors++;
    stats.lastError = String(error?.name || 'Error') + ': ' + String(error?.message || error).slice(0, 200);
    logger?.warn?.('[GEV] render error (auto-recovering):', stats.lastError);
    const now = Date.now();
    recentErrors = recentErrors.filter((t) => now - t < 10000).concat(now);
    recoverPending = true;
    // A persistent error (not size-related) should not spin: back off.
    scheduleRecover(recentErrors.length > 5 ? 5000 : 100);
  });

  const onChange = () => {
    if (viewer.isDestroyed?.()) return;
    clampResolution();
    if (recoverPending) scheduleRecover(50);
    else if (hasClientSize() && !hiddenBlocks()) scene.requestRender?.();
  };
  let observer = null;
  if (typeof windowRef?.ResizeObserver === 'function') {
    observer = new windowRef.ResizeObserver(onChange);
    observer.observe(canvas);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
  }
  // Context loss: let the browser restore it, then reload once the page is
  // visible - Cesium cannot rebuild its GPU resources on a restored context.
  // Guarded against reload loops (at most 2 per 5 minutes).
  const onContextLost = (e) => {
    e.preventDefault?.();
    stats.contextLost++;
    stats.lastError = 'WebGL context lost';
    logger?.warn?.('[GEV] WebGL context lost; rendering paused until it is restored.');
  };
  const reloadWhenVisible = () => {
    if (globalThis.GEV_EMBED_INLINE === true) { logger?.warn?.('[GEV] WebGL context restored; reload the panel to resume.'); return; }
    let log = [];
    try { log = JSON.parse(windowRef.sessionStorage.getItem('gev.ctxReloads') || '[]').filter((t) => Date.now() - t < 300000); } catch {}
    if (log.length >= 2) { logger?.warn?.('[GEV] WebGL context restored again; not reloading (loop guard). Reload the page to resume.'); return; }
    const go = () => {
      if (documentRef?.hidden) return;
      documentRef?.removeEventListener?.('visibilitychange', go);
      try { windowRef.sessionStorage.setItem('gev.ctxReloads', JSON.stringify(log.concat(Date.now()))); } catch {}
      logger?.info?.('[GEV] WebGL context restored; reloading to rebuild the globe.');
      windowRef.location.reload();
    };
    if (documentRef?.hidden) documentRef.addEventListener('visibilitychange', go); else windowRef.setTimeout(go, 250);
  };
  canvas.addEventListener?.('webglcontextlost', onContextLost, false);
  canvas.addEventListener?.('webglcontextrestored', reloadWhenVisible, false);
  documentRef?.addEventListener?.('visibilitychange', onChange);
  windowRef?.addEventListener?.('resize', onChange);
  clampResolution();
  if (windowRef) windowRef.__gevRenderGuard = stats;

  const dispose = () => {
    observer?.disconnect();
    canvas.removeEventListener?.('webglcontextlost', onContextLost, false);
    canvas.removeEventListener?.('webglcontextrestored', reloadWhenVisible, false);
    documentRef?.removeEventListener?.('visibilitychange', onChange);
    windowRef?.removeEventListener?.('resize', onChange);
    if (recoverTimer) windowRef?.clearTimeout?.(recoverTimer);
    removeErrorListener?.();
    if (scene.render !== originalRender && !viewer.isDestroyed?.()) scene.render = originalRender;
  };
  const destroy = viewer.destroy;
  if (typeof destroy === 'function') viewer.destroy = function (...a) { dispose(); return destroy.apply(this, a); };
  return dispose;
}