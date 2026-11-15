/**
 * tileSettleFade.js Ã¢â‚¬â€ stop markers from "leading" the ground while it streams.
 *
 * Symptom the King reports: during a zoom the icons and count badges stay razor
 * sharp in place while the photoreal ground underneath is still refining, so the
 * markers look like they slide/distort against the map and the map looks like it
 * is lagging behind them. Three things cause that together:
 *
 *  1. Billboards are drawn at the exact ellipsoid point every frame, while the
 *     tile skin they are supposed to sit on arrives later. The two disagree
 *     until the tiles settle.
 *  2. The globe's own level of detail reacts to motion (qualityPass), so the
 *     skin under the markers is mid-swap exactly when the camera stops.
 *  3. Nothing ties marker visibility to ground readiness.
 *
 * So markers drop to a held-back alpha while the camera moves; on settle they
 * only return once the tiles report loaded, then ease in over ~150 ms. The
 * mismatch is never shown at full contrast, and by the time markers are back at
 * full strength the ground under them is the real one.
 *
 * The globe screen-space error is deliberately NOT touched here: qualityPass
 * already owns it, and a second writer made the ground breathe between blurry
 * and sharp as the values fought each other. One owner per knob.
 *
 * Cheap by construction: only VISIBLE render slots are touched, only while the
 * camera is moving or settling, and every write is skipped when the multiplier
 * has not actually changed the alpha.
 */
import * as Cesium from 'cesium';

const MOVE_ALPHA = 0.72;
const FADE_MS = 150;
const TILES_READY_CAP_MS = 900;

const isBillboardCollection = (p) =>
  p && typeof p.add === 'function' && Array.isArray(p._billboards);

/** Every visible billboard in the scene, across every collection. */
function* visibleBillboards(scene) {
  const prims = scene?.primitives;
  if (!prims) return;
  for (let i = 0; i < prims.length; i++) {
    const p = prims.get(i);
    if (!isBillboardCollection(p) || p.show === false) continue;
    const list = p._billboards;
    for (let j = 0; j < list.length; j++) {
      const b = list[j];
      if (!b || b.show === false) continue;
      yield b;
    }
  }
}

function applyAlpha(scene, mult) {
  for (const b of visibleBillboards(scene)) {
    const base = b.__gevBaseColor ?? (b.__gevBaseColor = Cesium.Color.clone(b.color ?? Cesium.Color.WHITE));
    if (Math.abs((b.color?.alpha ?? 1) - base.alpha * mult) < 0.004) continue;
    const out = Cesium.Color.clone(base);
    out.alpha = base.alpha * mult;
    b.color = out;
  }
}

/** First photoreal tileset in the scene, duck-typed by `tilesLoaded`. */
function tilesetIn(scene) {
  const prims = scene?.primitives;
  if (!prims) return null;
  for (let i = 0; i < prims.length; i++) {
    const p = prims.get(i);
    if (p && p.show !== false && typeof p.tilesLoaded === 'boolean') return p;
  }
  return null;
}

/**
 * @param {Cesium.Viewer} viewer
 * @param {{restMs?: number}} [options]
 * @returns {() => void} dispose
 */
export function installTileSettleFade(viewer, { restMs = 0 } = {}) {
  const scene = viewer?.scene;
  if (!scene) return () => {};

  let raf = 0;
  let disposed = false;
  let moving = false;
  let mult = 1;
  let from = 1;
  let to = 1;
  let started = 0;

  const tick = (now) => {
    raf = 0;
    if (disposed) return;
    const t = Math.min(1, (now - started) / FADE_MS);
    const eased = 1 - (1 - t) * (1 - t);
    mult = from + (to - from) * eased;
    applyAlpha(scene, mult);
    scene.requestRender?.();
    if (t < 1) raf = requestAnimationFrame(tick);
  };

  const easeTo = (target) => {
    from = mult;
    to = target;
    started = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const onMoveStart = () => {
    if (moving) return;
    moving = true;
    easeTo(MOVE_ALPHA);
  };

  const settle = () => {
    moving = false;
    const ts = tilesetIn(scene);
    const t0 = performance.now();
    const wait = () => {
      if (disposed) return;
      const ready = !ts || ts.isDestroyed?.() || ts.tilesLoaded !== false;
      if (!ready && performance.now() - t0 < TILES_READY_CAP_MS) {
        requestAnimationFrame(wait);
        return;
      }
      window.setTimeout(() => {
        if (disposed) return;
        easeTo(1);
      }, restMs);
    };
    requestAnimationFrame(wait);
  };

  const removeStart = viewer.camera.moveStart.addEventListener(onMoveStart);
  const removeEnd = viewer.camera.moveEnd.addEventListener(settle);
  // A collection can be added after the last frame we touched; re-assert on the
  // next moveStart only, so there is no standing per-frame cost at rest.

  return () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    removeStart();
    removeEnd();
    applyAlpha(scene, 1);
  };
}
