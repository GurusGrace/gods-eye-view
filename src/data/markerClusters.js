import * as Cesium from 'cesium';
import { cameraViewVolume, pointInView } from './viewVolume.js';
import { markerHeatColor } from '../caregap/layerMarkerGlyph.js';

/**
 * Zoomed-out clustering for the dense bulk-glyph layers (tens of thousands
 * of health-facility icons).
 *
 * A precomputed, lazily-built grid pyramid (cells of 32 deg down to 0.5 deg,
 * halving per level, longitude widened by 1/cos(lat) so cells stay roughly
 * square) is cached per level. The level is chosen from the camera's
 * metres-per-pixel so clusters sit ~72 px apart on screen. Only the clusters
 * in view are drawn, as ONE BillboardCollection per layer: a golden badge
 * whose size and glow grow with the count, or the record's own glyph when a
 * cell holds one record.
 *
 * Level changes animate: zooming in, children fly out of their parent's
 * position and fade in; zooming out, children fall back into the parent and
 * fade out. Clicking a badge flies into its members.
 *
 * Below `maxClusterHeightM` the layer's normal detail path takes over again
 * (stems, labels, selection), with a short cross-fade.
 */

export const CLUSTER_MAX_HEIGHT_M = 55_000;
// On-screen spacing between cluster centres. Must exceed the largest badge
// (88 px) plus a readable gap or neighbouring counts overlap each other.
const CELL_PX = 196;
// Grid ladder, coarse to fine. The fine tail keeps the badge spacing constant
// all the way in, so the hand-off to per-record detail happens close to the
// ground instead of dumping tens of thousands of 24 px icons at 400 km.
const LEVELS = [32, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 0.0625, 0.03, 0.015];
const ANIM_MS = 420;
const REFRESH_MS = 180;
const DEG = Math.PI / 180;

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/**
 * Counts shown on cluster badges snap to human steps.
 *
 * The badge image cache is keyed by what is drawn, and the drawn text used to be
 * the exact count — so cluster regrouping during a zoom produced a "new" badge
 * for every drift in every count (2, 3, 4, … 999), each one a 512 px canvas
 * bake plus a GPU texture upload. A 6-second zoom measured 26 such bakes and
 * texSubImage2D/toDataURL together ate ~45% of the frame budget.
 *
 * Quantising the display keeps the number useful (47 reads as 45, 213 as 200)
 * and bounds the badge space to ~60 per layer, so the cache actually works.
 */
function quantizeCount(n) {
  if (n < 25) return n;
  if (n < 100) return Math.round(n / 5) * 5;
  if (n < 250) return Math.round(n / 10) * 10;
  if (n < 1000) return Math.round(n / 50) * 50;
  return n;
}

function shortCount(n) {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${Math.round(n / 1000)}k`;
}

function hexToRgb(hex) {
  const n = Number.parseInt(String(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Chip face colour: severity steps (moss -> green -> gold -> ember -> red) as
 * deep enamel, not the neon glyph ramp. The number has to stay legible and the
 * hue has to survive the shading multipliers below.
 */
const CHIP_STEPS = [
  [0, [104, 150, 96]],
  [8, [92, 148, 80]],
  [18, [176, 146, 50]],
  [40, [186, 100, 44]],
  [110, [170, 62, 44]],
];
function chipHeat(count) {
  let out = CHIP_STEPS[0][1];
  for (const [at, rgb] of CHIP_STEPS) if (count >= at) out = rgb;
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const canvasUrls = new WeakMap();
function atlasImage(img) {
  if (!img || typeof img === 'string') return img || null;
  if (typeof img.toDataURL === 'function') {
    let url = canvasUrls.get(img);
    if (!url) { url = img.toDataURL('image/png'); canvasUrls.set(img, url); }
    return url;
  }
  return img;
}

const badgeCache = new Map();
// Artwork is a data URL produced by the glyph module. Decode once, then let the
// waiting badge re-bake as soon as the pixels exist: a cluster can appear on the
// first frame after a zoom step, long before an image would have finished.
let artSeq = 0;
const artStore = new Map(); // url -> { id, img, ready, waiters }
function loadArt(url) {
  let entry = artStore.get(url);
  if (entry) return entry;
  entry = { id: ++artSeq, img: null, ready: false, waiters: [] };
  artStore.set(url, entry);
  if (typeof Image === 'function') {
    const img = new Image();
    entry.img = img;
    img.onload = () => {
      entry.ready = true;
      const waiters = entry.waiters.splice(0);
      for (const w of waiters) w();
    };
    img.src = url;
  }
  return entry;
}

/**
 * Cluster badge: the hazard's own photoreal icon held inside a turned-metal
 * ring, with the volume count stamped on top of it as an embossed enamel chip.
 * The icon says WHAT, the number says HOW MANY, the ring colour says SEVERITY
 * (green -> yellow -> red, never black). Drawn on a 128 grid at 4x and reduced
 * once to 160 px: that reduction is the anti-aliasing.
 */
function badgeImage(count, tint, artUrl, onReady) {
  const q = quantizeCount(count);
  const label = shortCount(q);
  const heat = markerHeatColor(q);
  const chipHex = chipHeat(q);
  const art = artUrl ? loadArt(artUrl) : null;
  if (art && !art.ready && onReady) {
    art.waiters.push(() => onReady(badgeImage(count, tint, artUrl)));
  }
  // Readiness is part of the key: a bake that happened while the art was still
  // decoding is the placeholder dome and must not be served once art exists.
  const key = `${label}|${heat}|${tint}|${art && art.ready ? art.id : 0}|icon-stack-v48`;
  const cached = badgeCache.get(key);
  if (cached) return cached;
  const L = 128;           // logical grid
  const K = 4;             // supersample
  const c = document.createElement('canvas');
  c.width = c.height = L * K;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(K, K);
  const [r, gg, b] = hexToRgb(chipHex);
  const ink = (a) => `rgba(${r}, ${gg}, ${b}, ${a})`;
  const cx = L / 2;

  // Small ground pool in the chip's own severity hue: the object carries the
  // look, the pool only lifts it off the imagery.
  const pool = g.createRadialGradient(cx, 100, 3, cx, 100, 62);
  pool.addColorStop(0, 'rgba(255, 249, 232, 0.26)');
  pool.addColorStop(0.2, ink(0.13));
  pool.addColorStop(0.5, ink(0.05));
  pool.addColorStop(1, ink(0));
  g.fillStyle = pool;
  g.beginPath();
  g.ellipse(cx, 104, 32, 19, 0, 0, Math.PI * 2);
  g.fill();

  // The icon is the SAME bitmap the detail marker uses at zoom-in — whole
  // canvas, untouched, just scaled and stood on the bottom edge. Its own
  // pool, contact shadow and glow come along with it, so the badge and the
  // zoomed marker are one object seen at two distances.
  if (art && art.ready) {
    const aw = art.img.naturalWidth || 128;
    const ah = art.img.naturalHeight || 128;
    // Fine, fully antialiased art: it must stay small so the chip owns the
    // top of the badge and the icon still reads as one quiet object.
    const box = 74;
    const side = Math.min(aw, ah) * 1.0;
    const dw = box;
    const dh = box;
    const dx = cx - dw / 2;
    const dy = 128 - dh - 6;
    g.save();
    // Minimal colour: the art is toned down to a quiet, almost neutral object
    // so a wall of them does not shout. The count chip is the only thing that
    // keeps its severity colour.
    if ('filter' in g) g.filter = 'saturate(0.72) brightness(1.0) contrast(1.03)';
    g.shadowColor = 'rgba(4, 12, 20, 0.32)';
    g.shadowBlur = 4;
    g.shadowOffsetY = 2;
    g.drawImage(art.img, (aw - side) / 2, (ah - side) / 2, side, side, dx, dy, dw, dh);
    g.restore();
  } else {
    // Placeholder dome so the first frames are never an empty hole.
    const cy = 80;
    const R = 26;
    const enamel = g.createRadialGradient(cx - 8, cy - 10, 2, cx + 4, cy + 6, R * 1.4);
    enamel.addColorStop(0, `rgb(${Math.min(255, r + 78)}, ${Math.min(255, gg + 66)}, ${Math.min(255, b + 50)})`);
    enamel.addColorStop(0.34, heat);
    enamel.addColorStop(1, `rgb(${Math.round(r * 0.55)}, ${Math.round(gg * 0.55)}, ${Math.round(b * 0.55)})`);
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fillStyle = enamel;
    g.fill();
  }

  // ---- count chip, stamped ON TOP of the icon ------------------------------
  if (count > 1) {
    const chipHex = chipHeat(count);
    const [cr, cgg, cb] = hexToRgb(chipHex);
    const cw = label.length > 3 ? 56 : label.length > 2 ? 46 : label.length > 1 ? 38 : 32;
    const chH = 27;
    const chipY = 54 - chH / 2;
    const chipX = cx - cw / 2;
    const chip = () => {
      g.beginPath();
      g.roundRect(chipX, chipY, cw, chH, chH / 2);
    };
    g.save();
    g.shadowColor = 'rgba(255, 236, 196, 0.6)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 1.6;
    chip();
    g.fillStyle = chipHex;
    g.fill();
    g.restore();
    const chipGrad = g.createLinearGradient(chipX, chipY, chipX, chipY + chH);
    chipGrad.addColorStop(0, `rgb(${Math.round(cr * 1.06)}, ${Math.round(cgg * 1.05)}, ${Math.round(cb * 1.02)})`);
    chipGrad.addColorStop(0.5, `rgb(${cr}, ${cgg}, ${cb})`);
    chipGrad.addColorStop(1, `rgb(${Math.round(cr * 0.66)}, ${Math.round(cgg * 0.64)}, ${Math.round(cb * 0.6)})`);
    chip();
    g.fillStyle = chipGrad;
    g.fill();
    chip();
    g.strokeStyle = 'rgba(255, 252, 238, 0.95)';
    g.lineWidth = 1.3;
    g.stroke();
    // Domed glass edge + tiny top-left glint.
    chip();
    g.save();
    g.clip();
    const chipGloss = g.createLinearGradient(chipX, chipY, chipX, chipY + chH * 0.7);
    chipGloss.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    chipGloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = chipGloss;
    g.fillRect(chipX, chipY, cw, chH);
    g.restore();

    // Embossed digits: dark cut, white face, hairline highlight above.
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${label.length > 3 ? 14 : label.length > 2 ? 15.5 : label.length > 1 ? 18 : 20}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    g.lineJoin = 'round';
    g.lineWidth = 3.2;
    g.strokeStyle = 'rgba(40, 20, 2, 0.6)';
    g.strokeText(label, cx, 54.6);
    g.fillStyle = 'rgba(56, 30, 4, 0.55)';
    g.fillText(label, cx, 55.4);
    g.fillStyle = '#fffdf5';
    g.fillText(label, cx, 54.4);
    g.lineWidth = 0.7;
    g.strokeStyle = 'rgba(255, 252, 240, 0.55)';
    g.strokeText(label, cx, 53.2);
  }

  // Hand back the full 512 px bake, not a 160 px copy. The billboard draws at
  // 84-128 CSS px; on a 2x display that is 168-256 device pixels, so a 160 px
  // texture is upscaled and the badge reads pixelated. The 512 px bake is
  // always downsampled - tight pixels at every density.
  const url = c.toDataURL('image/png');
  badgeCache.set(key, url);
  return url;
}

/**
 * @param {object} o
 * @param {Cesium.Viewer} o.viewer
 * @param {string} o.layerId
 * @param {string} [o.color] layer accent (CSS colour) for the inner ring
 * @param {Array} o.records layer stem records ({index, base, carto, properties})
 * @param {(record:object)=>string|null} o.singleImage glyph for a lone record
 * @param {(record:object)=>string|null} [o.clusterArt] bare icon art for a cluster face
 * @param {()=>boolean} [o.canClick]
 */
export function createMarkerClusters({ viewer, layerId, color, records, singleImage, clusterArt, canClick = () => true, maxClusterHeightM = CLUSTER_MAX_HEIGHT_M }) {
  const scene = viewer.scene;
  const collection = scene.primitives.add(new Cesium.BillboardCollection({ scene }));
  collection.__gevClusterLayer = layerId;
  collection.__flush = () => { for (const s of live.values()) s.animating = true; };
  collection.__probe = () => {
    const s = [...live.values()][0];
    if (!s) return 'empty';
    const t = (performance.now() - s.t0) / ANIM_MS;
    return { t: Math.round(t * 100) / 100, e: easeOutCubic(clamp01(t)), animating: s.animating, alpha0: s.alpha0, a: s.bb.color.alpha, sc: s.bb.scale };
  };
  collection.__dbg = () => {
    const first = [...live.values()][0];
    return {
      active, visible, live: live.size, dying: dying.length, cell: levelCell, destroyed,
      animating: [...live.values()].filter((s) => s.animating).length,      sample: first ? { a: first.alpha0, t0: Math.round(first.t0), t: first.bb.color?.alpha, sc: first.bb.scale } : null,
      now: Math.round(performance.now()),
      added: stats.added || 0,
    };
  };
  const levels = new Map(); // cell size -> { list, byKey }
  const live = new Map(); // key -> drawn cluster state
  const dying = []; // billboards animating out
  let levelCell = 0; // 0 = not in cluster mode
  let lastRefresh = -Infinity;
  let lastCam = new Cesium.Cartesian3();
  let active = false;
  let destroyed = false;
  let visible = true;
  const stats = { level: 0, drawn: 0, rebuilds: 0, lastRefreshMs: 0 };

  const keyFor = (latDeg, lonDeg, cell) => {
    const latK = Math.floor(latDeg / cell);
    const cosBand = Math.max(0.2, Math.cos(Math.min(89.9, Math.abs((latK + 0.5) * cell)) * DEG));
    const lonK = Math.floor((lonDeg + 180) / (cell / cosBand));
    return `${cell}/${latK}:${lonK}`;
  };

  function buildLevel(cell) {
    let lvl = levels.get(cell);
    if (lvl) return lvl;
    const t0 = performance.now();
    const byKey = new Map();
    for (const r of records) {
      if (r.index == null || !r.carto || !r.base) continue;
      const lat = r.carto.latitude / DEG;
      const lon = r.carto.longitude / DEG;
      const key = keyFor(lat, lon, cell);
      let c = byKey.get(key);
      if (!c) { c = { key, x: 0, y: 0, z: 0, count: 0, members: [] }; byKey.set(key, c); }
      const n = 1 + (r.properties?.__coLocatedRecords?.length || 0);
      c.x += r.base.x; c.y += r.base.y; c.z += r.base.z;
      c.count += n;
      c.members.push(r);
    }
    const list = [];
    for (const c of byKey.values()) {
      if (c.members.length === 1) {
        c.position = c.members[0].base;
      } else {
        const p = new Cesium.Cartesian3(c.x, c.y, c.z);
        c.position = Cesium.Ellipsoid.WGS84.scaleToGeodeticSurface(p, new Cesium.Cartesian3()) || c.members[0].base;
      }
      const carto = Cesium.Cartographic.fromCartesian(c.position);
      c.lat = carto.latitude / DEG;
      c.lon = carto.longitude / DEG;
      list.push(c);
    }
    lvl = { list, byKey };
    levels.set(cell, lvl);
    stats.rebuilds += 1;
    stats.lastBuildMs = Math.round(performance.now() - t0);
    return lvl;
  }

  function desiredCell(heightM) {
    const f = viewer.camera.frustum;
    const fovy = f.fovy ?? f.fov ?? Math.PI / 3;
    const px = Math.max(1, scene.canvas.clientHeight || scene.drawingBufferHeight || 720);
    const mPerPx = (heightM * 2 * Math.tan(fovy / 2)) / px;
    const wantDeg = (CELL_PX * mPerPx) / 111_320;
    // Smallest level that is still at least the wanted size, with hysteresis.
    let pick = LEVELS[0];
    for (const cell of LEVELS) {
      const slack = cell === levelCell ? 0.8 : 1.0;
      if (cell >= wantDeg * slack) pick = cell; else break;
    }
    return pick;
  }

  /** Most severe member: its scene becomes the cluster's face. */
  function leadRecord(c) {
    let best = c.members[0];
    let bestScore = -Infinity;
    for (const r of c.members) {
      const sev = Number(r.properties?.severity);
      const n = 1 + (r.properties?.__coLocatedRecords?.length || 0);
      const score = (Number.isFinite(sev) ? sev : 0) * 100 + n;
      if (score > bestScore) { bestScore = score; best = r; }
    }
    return best;
  }

  function addBillboard(c, from, now, alpha0 = 0) {
    stats.added = (stats.added || 0) + 1;
    const single = c.members.length === 1 && c.count === 1;
    const rec = c.members[0];
    // Every cell is the same object: ring, the icon you get at zoom-in, count on
    // top. A lone record keeps its own index so it still clicks through.
    const sizePx = single ? 72 : Math.round(Math.min(112, 72 + 9 * Math.log10(c.count)));
    const bb = collection.add({
      position: from ? Cesium.Cartesian3.clone(from) : c.position,
      image: badgeImage(c.count, color, null),
      width: sizePx,
      height: sizePx,
      color: new Cesium.Color(1, 1, 1, alpha0),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      id: single
        ? { __localBulkLayerId: layerId, index: rec.index }
        : { __gevCluster: true, layerId, key: c.key, count: c.count },
    });
    bb.image = badgeImage(c.count, color, clusterArt?.(leadRecord(c)) || null, (url) => {
      if (collection.contains?.(bb)) bb.image = url;
    });
    const s = { c, bb, from: from ? Cesium.Cartesian3.clone(from) : null, t0: now, alpha0, animating: true };
    live.set(c.key, s);
    return s;
  }

  function retire(s, to, now) {
    dying.push({ bb: s.bb, from: Cesium.Cartesian3.clone(s.bb.position), to: to ? Cesium.Cartesian3.clone(to) : null, t0: now, a0: s.bb.color.alpha });
  }

  function inView(volume, occluder, p) {
    return pointInView(volume, p) && occluder.isPointVisible(p);
  }

  function refresh(cell, now, levelChanged, prevCell) {
    try {
    const t0 = performance.now();
    const lvl = buildLevel(cell);
    const prev = levelChanged && prevCell ? levels.get(prevCell) : null;
    const volume = cameraViewVolume(viewer.camera);
    const occluder = new Cesium.EllipsoidalOccluder(Cesium.Ellipsoid.WGS84, viewer.camera.positionWC);
    if (levelChanged) {
      // Every old billboard leaves; when zooming out it falls into its parent.
      for (const s of live.values()) {
        let to = null;
        if (prevCell && cell > prevCell) {
          const parent = lvl.byKey.get(keyFor(s.c.lat, s.c.lon, cell));
          if (parent) to = parent.position;
        }
        retire(s, to, now);
      }
      live.clear();
    }
    const want = new Set();
    for (const c of lvl.list) {
      if (!inView(volume, occluder, c.position)) continue;
      want.add(c.key);
      if (live.has(c.key)) continue;
      let from = null;
      if (prev && cell < prevCell) {
        // Zooming in: children fly out of the parent's position.
        const parent = prev.byKey.get(keyFor(c.lat, c.lon, prevCell));
        if (parent) from = parent.position;
      }
      addBillboard(c, from, now);
    }
    if (!levelChanged) {
      for (const [key, s] of [...live.entries()]) {
        if (want.has(key)) continue;
        collection.remove(s.bb);
        live.delete(key);
      }
    }
    stats.drawn = live.size;
    stats.lastRefreshMs = +(performance.now() - t0).toFixed(2);
    } catch (error) {
      if (typeof window !== 'undefined') {
        window.__gevClusterLastError = `${Date.now()}: ${error?.message || error}`;
      }
      throw error;
    }
  }

  function animate(now) {
    let busy = false;
    if (typeof window !== 'undefined') window.__gevAnimCalls = (window.__gevAnimCalls || 0) + 1;
    for (const s of live.values()) {
      const t = clamp01((now - s.t0) / ANIM_MS);
      if (typeof window !== 'undefined') {
        window.__gevAnimTrace = window.__gevAnimTrace || [];
        if (window.__gevAnimTrace.length < 60) window.__gevAnimTrace.push([layerId, Math.round(t * 100) / 100, s.alpha0, s.bb.color && s.bb.color.alpha, s.animating ? 1 : 0]);
      }
      if (t >= 1 && s.animating === false && (s.bb.color?.alpha ?? 0) > 0.995) continue;
      const e = easeOutCubic(t);
      if (s.from) s.bb.position = Cesium.Cartesian3.lerp(s.from, s.c.position, e, new Cesium.Cartesian3());
      const col = s.bb.color.clone();
      col.alpha = s.alpha0 + (1 - s.alpha0) * e;
      s.bb.color = col;
      s.bb.scale = 0.7 + 0.3 * e;
      s.animating = t < 1;
      if (t < 1) busy = true;
    }
    for (let i = dying.length - 1; i >= 0; i -= 1) {
      const d = dying[i];
      const t = clamp01((now - d.t0) / (d.to ? ANIM_MS : ANIM_MS * 0.6));
      if (t >= 1) { collection.remove(d.bb); dying.splice(i, 1); continue; }
      const e = easeOutCubic(t);
      if (d.to) d.bb.position = Cesium.Cartesian3.lerp(d.from, d.to, e, new Cesium.Cartesian3());
      const col = d.bb.color.clone();
      col.alpha = d.a0 * (1 - e);
      d.bb.color = col;
      d.bb.scale = 1 - 0.3 * e;
      busy = true;
    }
    return busy;
  }

  function clearAll(now, fade) {
    for (const s of live.values()) {
      if (fade) retire(s, null, now); else collection.remove(s.bb);
    }
    live.clear();
    if (!fade) { for (const d of dying) collection.remove(d.bb); dying.length = 0; }
    stats.drawn = 0;
  }

  /**
   * Call every rendered frame. Returns true while the layer is clustered
   * (the caller then skips its own per-record walk).
   */
  function update(heightM) {
    if (destroyed) return false;
    if (typeof window !== 'undefined') {
      window.__gevClusterDebug = { layerId, heightM: Math.round(heightM || 0), visible, max: maxClusterHeightM };
    }
    const now = performance.now();
    const want = visible && Number.isFinite(heightM) && heightM > maxClusterHeightM;
    if (!want) {
      if (active) {
        active = false;
        levelCell = 0;
        clearAll(now, true);
      }
      if (animate(now)) scene.requestRender();
      stats.level = 0;
      return false;
    }
    const cell = desiredCell(heightM);
    const levelChanged = cell !== levelCell;
    const cam = viewer.camera.positionWC;
    const moved = Cesium.Cartesian3.distanceSquared(cam, lastCam) > Math.pow(heightM * 0.01, 2);
    if (!active || levelChanged || (moved && now - lastRefresh > REFRESH_MS)) {
      const prevCell = active ? levelCell : 0;
      active = true;
      levelCell = cell;
      refresh(cell, now, levelChanged && prevCell !== 0, prevCell);
      lastRefresh = now;
      Cesium.Cartesian3.clone(cam, lastCam);
    }
    stats.level = cell;
    if (typeof window !== 'undefined') {
      window.__gevClusterStats = { layerId, level: cell, drawn: live.size, dying: dying.length, active };
    }
    if (animate(now)) scene.requestRender();
    return true;
  }

  // Click a badge: fly into its members.
  const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
  handler.setInputAction((click) => {
    if (!active || !canClick()) return;
    const picked = scene.pick(click.position);
    const id = picked?.id;
    if (!id?.__gevCluster || id.layerId !== layerId) return;
    const c = levels.get(levelCell)?.byKey.get(id.key);
    if (!c) return;
    const sphere = Cesium.BoundingSphere.fromPoints(c.members.map((r) => r.base));
    const range = Math.max(sphere.radius * 3.2, 60_000);
    viewer.camera.flyToBoundingSphere(sphere, {
      duration: 1.3,
      offset: new Cesium.HeadingPitchRange(0, -Math.PI / 2, range),
      easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT,
    });
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  return {
    update,
    get active() { return active; },
    stats,
    setVisible(v) {
      visible = Boolean(v);
      collection.show = visible;
      if (!visible) { clearAll(performance.now(), false); active = false; levelCell = 0; }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      try { handler.destroy(); } catch { /* gone */ }
      try { if (!viewer.isDestroyed?.()) scene.primitives.remove(collection); } catch { /* gone */ }
      levels.clear();
      live.clear();
      dying.length = 0;
    },
  };
}

/** Layers smaller than this keep drawing every icon. */
export const CLUSTER_MIN_RECORDS = 400;

/** `?clusters=0` / `#clusters=0` / localStorage gev.clusters=off restore the old overview. */
export function useMarkerClusters() {
  try {
    if (globalThis.window?.localStorage?.getItem('gev.clusters') === 'off') return false;
  } catch { /* storage unavailable */ }
  const loc = globalThis.window?.location;
  return !/(^|[?#&])clusters=0/.test(String(loc?.search || '') + String(loc?.hash || ''));
}
