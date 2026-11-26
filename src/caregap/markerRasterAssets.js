// Generic generated artwork, never evidence of a selected site's actual design.
// Real 3D isometric art (owner-supplied set, photoreal render on transparency)
// for the seven mapped source classes; Microsoft Fluent Emoji 3D (MIT) only for
// the kinds the realistic set does not cover (fire, censor, aircraft, vessel).
// See marker-assets/3d/CREDITS.md.
const urls = {
  facility: new URL('./marker-assets/3d/healthcare-building-realistic.png', import.meta.url).href,
  water: new URL('./marker-assets/3d/dam-realistic.png', import.meta.url).href,
  network: new URL('./marker-assets/3d/network-tower-realistic.png', import.meta.url).href,
  gap: new URL('./marker-assets/3d/access-gap-realistic.png', import.meta.url).href,
  population: new URL('./marker-assets/3d/population-realistic.png', import.meta.url).href,
  travel: new URL('./marker-assets/3d/travel-time-realistic.png', import.meta.url).href,
  hazard: new URL('./marker-assets/3d/hazard-symbol-realistic.png', import.meta.url).href,
  // Hazard-specific renders. The generic hazard plate stays the fallback so an
  // unknown hazard_type still gets the same material language, never a hole.
  'hazard-fire': new URL('./marker-assets/3d/hazard-fire.png', import.meta.url).href,
  'hazard-flood': new URL('./marker-assets/3d/hazard-flood.png', import.meta.url).href,
  'hazard-quake': new URL('./marker-assets/3d/hazard-quake.png', import.meta.url).href,
  'hazard-cyclone': new URL('./marker-assets/3d/hazard-cyclone.png', import.meta.url).href,
  flame: new URL('./marker-assets/3d/fire_3d.png', import.meta.url).href,
  censor: new URL('./marker-assets/3d/eye_3d.png', import.meta.url).href,
  aircraft: new URL('./marker-assets/3d/plane_3d.png', import.meta.url).href,
  vessel: new URL('./marker-assets/3d/ship_3d.png', import.meta.url).href,
};
const sprites = new Map();
const pending = new Map();
const kinds = {
  'local-hospitals': 'facility', 'local-overture-healthcare': 'facility',
  'local-caregap-dam-downstream': 'water', 'local-caregap-netctx': 'network',
  'local-caregap-fac-netctx': 'network',
  'local-caregap': 'gap', 'local-caregap-ind-overture': 'gap',
  'local-caregap-pop': 'population', 'local-caregap-traveltime': 'travel',
  'local-caregap-hazard': 'hazard', 'local-firms': 'flame',
  'local-antarctic-censored': 'censor',
};

export function markerRasterSprite(kind) { return sprites.get(kind) || null; }

/**
 * Source artwork URL for a hazard kind, kicking the sprite bake if it is not
 * ready yet. Callers that need art synchronously (cluster badges, built on the
 * same frame a record enters view) use this when the tight sprite canvas does
 * not exist yet — otherwise they bake against null and keep a placeholder.
 */
export function hazardArtUrl(kind) {
  if (!kind || !urls[kind]) return null;
  if (!sprites.has(kind)) loadKind(kind);
  return urls[kind];
}

/**
 * Pick the hazard artwork for a record. The feed only carries wildfire,
 * "GDACS storm/flood" and earthquake, so the three real scenes cover the data
 * and anything new (volcano, drought, heat) keeps the generic hazard plate.
 */
export function hazardRasterKind(properties = {}) {
  const h = String(properties?.hazard || properties?.hazard_type || properties?.type || '')
    .trim()
    .toLowerCase();
  if (/earthquake|quake|seismic|tremor/.test(h)) return 'hazard-quake';
  if (/flood|surge|rain|inundat/.test(h)) return 'hazard-flood';
  if (/wildfire|fire|flame|burn|forest/.test(h)) return 'hazard-fire';
  if (/cyclone|hurricane|typhoon|storm|wind/.test(h)) return 'hazard-cyclone';
  return 'hazard';
}

const HAZARD_KINDS = ['hazard', 'hazard-fire', 'hazard-flood', 'hazard-quake', 'hazard-cyclone'];

/** Load the artwork for one kind, once, with a bounded vector fallback. */
function loadKind(kind) {
  if (!kind || typeof Image !== 'function' || typeof document === 'undefined') return Promise.resolve();
  if (sprites.has(kind)) return Promise.resolve();
  if (pending.has(kind)) return pending.get(kind);
  const promise = new Promise((resolve) => {
    const image = new Image();
    let finished = false;
    let attempts = 0;
    const finish = (clearHandlers = true) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearTimeout(retryTimer);
      if (clearHandlers) {
        image.onload = image.onerror = null;
      }
      // If the sprite never baked, drop the pending entry so a later caller retries.
      if (!sprites.has(kind)) pending.delete(kind);
      resolve();
    };
    // 5s timer: retry the download, but do not cancel onload — a late decode
    // must still be allowed to bake.
    let retryTimer = null;
    const timer = setTimeout(() => {
      if (sprites.has(kind) || finished) return;
      attempts += 1;
      const retry = new Image();
      retry.crossOrigin = 'anonymous';
      retry.onload = image.onload;
      retry.onerror = image.onerror;
      retry.src = urls[kind];
      if (attempts < 3) {
        retryTimer = setTimeout(() => {
          if (sprites.has(kind) || finished) return;
          attempts += 1;
          const again = new Image();
          again.crossOrigin = 'anonymous';
          again.onload = image.onload;
          again.onerror = image.onerror;
          again.src = urls[kind];
        }, 5000);
      }
    }, 5000);
    // Do not leave prepareAllMarkerRasters hanging forever, but leave onload
    // in place so a late success still writes the sprite.
    setTimeout(() => { if (!finished) finish(false); }, 20000);
    image.onload = () => {
      try {
        if (image.naturalWidth && image.naturalHeight) {
          // Supersampled bake, then a TIGHT TRIM. The source art carries a lot
          // of empty margin; left in, that margin is drawn at 64 px and the
          // actual artwork ends up ~30 px — which is what reads as pixelated on
          // a high-DPI screen. Trimming to the art means the same billboard
          // spends every one of its pixels on the icon.
          const ratio = Math.min(900 / image.naturalWidth, 860 / image.naturalHeight);
          const width = Math.round(image.naturalWidth * ratio);
          const height = Math.round(image.naturalHeight * ratio);
          const padX = Math.round(width * 0.08);
          const padTop = Math.round(height * 0.08);
          const canvas = document.createElement('canvas');
          canvas.width = width + padX * 2;
          canvas.height = height + padTop;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.imageSmoothingEnabled = true;
          if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
          // Sharp edge, no baked halo: a glow painted into the texture is what
          // made the icons read soft and pixelated once the GPU sampled them
          // down to 64 px. The light now lives inside the art itself.
          ctx.drawImage(image, padX, padTop, width, height);

          // --- tight trim: find where the icon actually is.
          const probe = document.createElement('canvas');
          probe.width = probe.height = 192;
          const pctx = probe.getContext('2d', { willReadFrequently: true });
          pctx.imageSmoothingEnabled = true;
          pctx.drawImage(canvas, 0, 0, 192, 192);
          const px = pctx.getImageData(0, 0, 192, 192).data;
          let x0 = 192, y0 = 192, x1 = -1, y1 = -1;
          for (let y = 0; y < 192; y += 1) {
            for (let x = 0; x < 192; x += 1) {
              if (px[(y * 192 + x) * 4 + 3] > 40) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
              }
            }
          }
          // The grace flame keeps its own margin: the King wants that one icon
          // a step smaller than the rest, and the margin is what makes it
          // smaller inside the same billboard. Every other kind is trimmed so
          // the art fills the texture.
          if (x1 > x0 && y1 > y0) {
            const sx = canvas.width / 192;
            const sy = canvas.height / 192;
            const m = Math.max(2, Math.round((x1 - x0) * sx * 0.035));
            const cx0 = Math.max(0, Math.round(x0 * sx) - m);
            const cy0 = Math.max(0, Math.round(y0 * sy) - m);
            const cx1 = Math.min(canvas.width, Math.round((x1 + 1) * sx) + m);
            const cy1 = Math.min(canvas.height, Math.round((y1 + 1) * sy) + m);
            const trimmed = document.createElement('canvas');
            const side = Math.max(cx1 - cx0, cy1 - cy0);
            trimmed.width = side;
            trimmed.height = side;
            const tctx = trimmed.getContext('2d', { willReadFrequently: true });
            tctx.imageSmoothingEnabled = true;
            if ('imageSmoothingQuality' in tctx) tctx.imageSmoothingQuality = 'high';
            // Square, bottom-flush: the billboard is drawn 64x64, so a square
            // canvas keeps the art undistorted and still standing on the ground
            // point.
            tctx.drawImage(
              canvas,
              cx0, cy0, cx1 - cx0, cy1 - cy0,
              Math.round((side - (cx1 - cx0)) / 2), side - (cy1 - cy0),
              cx1 - cx0, cy1 - cy0,
            );
            sprites.set(kind, trimmed);
            return finish();
          }
          sprites.set(kind, canvas);
        }
      } catch { sprites.delete(kind); }
      finally { finish(); }
    };
    image.onerror = () => {
      if (sprites.has(kind)) return finish();
      // Leave handlers in place; the 5s retry timer will try again.
    };
    image.crossOrigin = 'anonymous';
    image.src = urls[kind];
  });
  pending.set(kind, promise);
  return promise;
}

/**
 * Artwork URL for a whole layer, by layer id.
 *
 * Cluster badges and any other "one icon per cell" surface need the same 3D
 * scene the markers themselves use. Without this they can only reach the layer
 * glyph (a coloured plate), which is why every non-hazard layer's bubbles read
 * as plain yellow/green discs instead of the approved building / water / tower
 * / flame art.
 * @param {string} layerId
 * @param {object} [properties] hazard records carry their own scene variant
 * @returns {string|null}
 */
export function layerArtUrl(layerId, properties) {
  if (layerId === 'local-caregap-hazard') {
    return hazardArtUrl(hazardRasterKind(properties || {}));
  }
  const kind = kinds[layerId];
  if (!kind || !urls[kind]) return null;
  if (!sprites.has(kind)) loadKind(kind);
  return urls[kind];
}

/** Load only the requested artwork, once, with a bounded vector fallback. */
export function prepareMarkerRaster(layerId) {
  const kind = kinds[layerId];
  if (!kind) return Promise.resolve();
  // The hazard layer can draw four different scenes, so its first load also
  // warms every variant: a cluster may pick any of them and the first bake
  // happens before a per-record load could finish.
  if (layerId === 'local-caregap-hazard') {
    return Promise.all(HAZARD_KINDS.map(loadKind)).then(() => undefined);
  }
  return loadKind(kind);
}

/**
 * Decode every kind of artwork up front. The intro reveals markers as the dawn
 * front passes them, so anything still in flight at that moment fell back to the
 * vector stand-in and the realistic PNGs never appeared. All of them must be
 * ready before the first pulse fires.
 * @returns {Promise<void>}
 */
export function prepareAllMarkerRasters() {
  if (typeof Image !== 'function' || typeof document === 'undefined') return Promise.resolve();
  return Promise.all(Object.keys(kinds).map((layerId) => prepareMarkerRaster(layerId))).then(
    () => undefined,
  );
}
