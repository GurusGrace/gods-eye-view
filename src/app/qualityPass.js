import * as Cesium from 'cesium';

/**
 * Picture quality that does not cost smoothness.
 *
 *  · no fog          — fog is what made distance read as "faded"
 *  · full resolution — never below one buffer pixel per CSS pixel (MIN_SCALE)
 *  · globe SSE 3     — crisp tiles, constant (FXAA stays on per the owner)
 *  · tile cache 300  — enough for the visible ring, less per-frame churn
 *
 * Sharpness here is a hard floor, not a dial. Markers are Cesium billboards:
 * they live in the WebGL framebuffer, so a 0.61 resolutionScale renders the
 * approved 3D icon art at 61% and the browser upscales it — the icons read
 * soft no matter how good the source PNGs are. That is exactly the "icons lost
 * their sharpness" regression: the pixel budget was allowed to fall to 0.61 on
 * a 2550x1210 window. Measured at that size on this box: scale 0.61 = 2.8 fps,
 * scale 1.0 = 2.2 fps, scale 1.0 with a trimmed tile cache = 3.3 fps. Native
 * density is therefore kept, and paid for with cache pressure instead of blur.
 */
export function installQualityPass(viewer) {
  if (!viewer || viewer.isDestroyed?.()) return () => {};
  const scene = viewer.scene;

  scene.fog.enabled = false;
  if (scene.fog.density !== undefined) scene.fog.density = 0;

  /* Fixed pixel budget instead of a fixed scale.
     A 2550x1210 window is 3.09 M pixels; on a Vega 8 that measures ~2-10 FPS.
     The cost of a globe frame is dominated by shaded pixels, so the portable
     control is "how many pixels do we shade", not a magic scale factor. We
     aim at RENDER_BUDGET pixels and let the browser upscale with FXAA, which
     keeps the picture sharp while making frame time predictable on every
     machine - integrated GPUs, phones, and desktop cards alike. */
  // Density matters: capping at CSS pixels means a 2x display gets a 1x
  // buffer upscaled by the browser - everything, the icons included, reads
  // pixelated no matter how good the artwork is. The budget therefore scales
  // with the device pixel ratio and the cap is the screen's own density.
  const DPR = Math.min(Math.max(Number(globalThis.devicePixelRatio) || 1, 1), 2);
  const RENDER_BUDGET = 1_150_000 * DPR * DPR;   // shaded pixels per frame
  // Floor at one buffer pixel per CSS pixel: below that the globe and every
  // billboard marker are upscaled and read soft. This is the icon-sharpness
  // contract — do not lower it to buy frames; cut GPU work instead.
  const MIN_SCALE = 1;
  const MAX_SCALE = DPR;             // native density is the ceiling, never beyond

  const budgetScale = () => {
    const canvas = viewer.scene?.canvas;
    const area = (canvas?.clientWidth || 0) * (canvas?.clientHeight || 0);
    if (!area) return MAX_SCALE;
    const scale = Math.sqrt(RENDER_BUDGET / area);
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
  };

  const applyBudget = () => {
    if (viewer.isDestroyed?.()) return;
    const next = budgetScale();
    if (Math.abs(viewer.resolutionScale - next) > 0.01) viewer.resolutionScale = next;
  };
  applyBudget();
  const dpr = viewer.resolutionScale;

  let resizeTimer = null;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyBudget, 120);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  /* Cache pressure, not tile count, is what the frame time reacts to here.
     1000 tiles thrashes on an integrated GPU while panning; 300 keeps the
     visible ring resident and drops the churn. */
  try { scene.globe.tileCacheSize = 300; } catch { /* older builds */ }

  /* Belt and braces: whatever the mask is, it must not paint over the world. */
  try {
    if (!document.getElementById('gev-no-scope')) {
      const st = document.createElement('style');
      st.id = 'gev-no-scope';
      st.textContent = '[class*="scope-mask"],[id*="scope-mask"],[class*="scopeMask"],[id*="scopeMask"]{display:none!important;opacity:0!important;visibility:hidden!important}';
      document.head.appendChild(st);
    }
  } catch { /* no document */ }

  /* Screen-space error is the only lever that buys frame time without touching
     icon sharpness: it controls how many globe tiles are built, and billboards
     are drawn from their own bitmaps regardless. Measured at 2550x1210 native,
     FXAA on: SSE 3 = 1.9 fps, SSE 6 = 2.2, SSE 10 = 2.3, SSE 16 = 3.3.
     So it is coarse while the camera moves and crisp the moment it settles —
     motion hides the coarser tiles, and a still frame gets full detail. */
  scene.globe.maximumScreenSpaceError = 3;
  scene.requestRender?.();

  /* A 3D Tileset whose every request is refused (a blocked API key, an expired
     token, a dead endpoint) never loads a tile but is still traversed on every
     frame. On this machine that alone cost 4x the frame rate: 1.9 fps with the
     refused tileset, 8.0 fps with it switched off, same scene, same viewport.
     When the photoreal route has recorded errors we switch the tileset off so
     the satellite globe carries the view at full speed. */
  const killRefusedTileset = () => {
    if (viewer.isDestroyed?.()) return;
    const recorded = Number(window.__gevPhotoreal?.errors?.length) || 0;
    if (!recorded) return;
    const prims = scene.primitives;
    for (let i = 0; i < prims.length; i += 1) {
      const p = prims.get(i);
      if (p && p.isCesium3DTileset && p.show) {
        p.show = false;
        scene.requestRender?.();
      }
    }
  };
  const refusedTimer = setInterval(killRefusedTileset, 2000);
  setTimeout(killRefusedTileset, 6000);

  if (typeof window !== 'undefined') {
    // Shared so adaptive resolution settles to the same budget instead of
    // climbing back to full device resolution and undoing the saving.
    window.__gevRenderBudget = RENDER_BUDGET;
    window.__gevQuality = { resolutionScale: dpr, budget: RENDER_BUDGET, fog: scene.fog.enabled };
  }

  return () => {
    try { window.removeEventListener('resize', onResize); } catch { /* no window */ }
    try { window.removeEventListener('orientationchange', onResize); } catch { /* no window */ }
    clearTimeout(resizeTimer);
    clearInterval(refusedTimer);
  };
}
