/**
 * Photoreal realism tuning for Google Photorealistic 3D Tiles.
 *
 * What this fixes (the gap between "a map" and Google's own 3D view):
 *   1. Screen-space error. Cesium's default is 16, which is coarse: buildings
 *      look melted. Google's own viewer streams roughly twice that linear
 *      density. We start at 20 the instant the camera moves (so panning stays
 *      fluid) and refine to 8 once the camera has been still for a moment -
 *      a full four-times-texel jump in detail exactly when the eye rests.
 *   2. Foveated coarsening. Cesium softens everything outside the screen
 *      centre. We disable it: "everything at once" means sharp edge to edge.
 *   3. Cache + preload. Panning away and back should never wait on the
 *      network. A 2 GiB tile cache with 1 GiB overflow plus hidden preload
 *      keeps the whole visited city resident.
 *   4. Depth. Skirts stay on so terrain seams close; collision stays on so
 *      street-level navigation behaves.
 *
 * All of it is adaptive and reversible: destroying the returned handle
 * restores the previous values.
 *
 * @param {object} viewer Cesium viewer owning the scene.
 * @param {object} tileset Google Photorealistic 3D Tileset.
 * @param {{ultra?: boolean}} [options] ultra=true refines to SSE 8.
 * @returns {() => void} teardown
 */

import { PostProcessStage } from 'cesium';

const GiB = 1024 * 1024 * 1024;

/**
 * Golden-hour grade. A warm key light on everything the camera draws -
 * buildings, terrain, imagery - so the world reads as a lit photograph rather
 * than a flat map. Deliberately gentle: hue-shifted highlights, a touch of
 * contrast, and a warm lift in the mid-tones. Set intensity to 0 for off.
 */
const GOLDEN_GRADE_SHADER = `
uniform sampler2D colorTexture;
uniform float intensity;
in vec2 v_textureCoordinates;

void main() {
  vec4 color = texture(colorTexture, v_textureCoordinates);
  vec3 c = color.rgb;
  vec3 warm = vec3(1.075, 1.008, 0.885);
  c *= mix(vec3(1.0), warm, intensity);
  c = (c - 0.5) * (1.0 + 0.09 * intensity) + 0.5;
  c += vec3(0.020, 0.011, 0.002) * intensity;
  out_FragColor = vec4(clamp(c, 0.0, 1.0), color.a);
}
`;

/**
 * Add the golden-hour grade to the scene. Returns a handle with `setIntensity`
 * and `destroy`.
 */
export function installGoldenGrade(viewer, { intensity = 0.55 } = {}) {
  if (!viewer || viewer.isDestroyed?.() || !viewer.scene?.postProcessStages) {
    return null;
  }
  const stages = viewer.scene.postProcessStages;
  const stage = new PostProcessStage({
    name: 'godsEyeView_goldenHour',
    fragmentShader: GOLDEN_GRADE_SHADER,
    uniforms: { intensity },
  });
  stages.add(stage);
  return {
    stage,
    setIntensity(value) {
      stage.uniforms.intensity = Math.max(0, Math.min(1, Number(value) || 0));
      viewer.scene.requestRender?.();
    },
    destroy() {
      stages.remove(stage);
    },
  };
}


export const REALISM_PRESETS = Object.freeze({
  ultra: Object.freeze({ moving: 20, still: 8, cache: 2 * GiB, overflow: 1 * GiB }),
  high: Object.freeze({ moving: 24, still: 12, cache: 1536 * 1024 * 1024, overflow: 768 * 1024 * 1024 }),
  balanced: Object.freeze({ moving: 32, still: 16, cache: GiB, overflow: 512 * 1024 * 1024 }),
});

/** Pick a preset from the URL hash or the given name, defaulting to ultra. */
export function resolveRealismPreset(name) {
  const key = String(name || '').toLowerCase();
  return REALISM_PRESETS[key] || REALISM_PRESETS.ultra;
}

/** Read `#quality=high` (or `?quality=`) without disturbing other hash state. */
export function requestedQuality(hash = '') {
  const match = String(hash).match(/quality=([a-z]+)/i);
  return match ? match[1].toLowerCase() : 'ultra';
}

export function installPhotorealRealism(
  viewer,
  tileset,
  { ultra = true, quality = '' } = {},
) {
  if (!viewer || !tileset || viewer.isDestroyed?.() || tileset.isDestroyed?.()) {
    return () => {};
  }
  const preset =
    REALISM_PRESETS[String(quality).toLowerCase()] ||
    (ultra ? REALISM_PRESETS.ultra : REALISM_PRESETS.high);
  const scene = viewer.scene;
  const previous = {
    maximumScreenSpaceError: tileset.maximumScreenSpaceError,
    foveatedScreenSpaceError: tileset.foveatedScreenSpaceError,
    dynamicScreenSpaceError: tileset.dynamicScreenSpaceError,
    skipLevelOfDetail: tileset.skipLevelOfDetail,
    preloadWhenHidden: tileset.preloadWhenHidden,
    preloadFlightDestinations: tileset.preloadFlightDestinations,
    cacheBytes: tileset.cacheBytes,
    maximumCacheOverflowBytes: tileset.maximumCacheOverflowBytes,
  };

  // Motion first: coarser while the camera is flying, so input never lags.
  tileset.maximumScreenSpaceError = preset.moving;
  tileset.foveatedScreenSpaceError = false; // sharp corner-to-corner
  tileset.dynamicScreenSpaceError = false; // never coarsen behind our back
  tileset.skipLevelOfDetail = true; // skip empty interior levels while travelling
  tileset.preloadWhenHidden = true;
  tileset.preloadFlightDestinations = true;
  if (Number.isFinite(tileset.cacheBytes)) {
    tileset.cacheBytes = Math.max(tileset.cacheBytes, preset.cache);
  }
  if (Number.isFinite(tileset.maximumCacheOverflowBytes)) {
    tileset.maximumCacheOverflowBytes = Math.max(
      tileset.maximumCacheOverflowBytes,
      preset.overflow,
    );
  }

  let settle = null;
  let destroyed = false;

  const refine = () => {
    if (destroyed || tileset.isDestroyed?.()) return;
    if (tileset.maximumScreenSpaceError !== preset.still) {
      tileset.maximumScreenSpaceError = preset.still;
      scene.requestRender?.();
    }
  };

  const coarsen = () => {
    if (destroyed || tileset.isDestroyed?.()) return;
    if (tileset.maximumScreenSpaceError !== preset.moving) {
      tileset.maximumScreenSpaceError = preset.moving;
    }
    if (settle !== null) clearTimeout(settle);
    // 420 ms after the last camera movement the eye is resting: go crisp. Long
    // enough that a wheel gesture is ONE step, not a blur/sharp flicker per tick.
    settle = setTimeout(refine, 420);
  };

  const offMoveStart = scene.camera.moveStart?.addEventListener?.(coarsen);
  const offMoveEnd = scene.camera.moveEnd?.addEventListener?.(coarsen);
  // First frame is already sharp once the initial view lands.
  settle = setTimeout(refine, 400);

  // The globe imagery the far view uses: qualityPass owns this knob (a second
  // writer made the ground breathe between blurry and sharp), so realism only
  // takes care of the tileset above.
  const previousGlobeSse = scene.globe?.maximumScreenSpaceError;

  return () => {
    if (destroyed) return;
    destroyed = true;
    if (settle !== null) clearTimeout(settle);
    offMoveStart?.();
    offMoveEnd?.();
    if (tileset.isDestroyed?.()) return;
    for (const [key, value] of Object.entries(previous)) {
      if (value !== undefined) tileset[key] = value;
    }
    if (
      Number.isFinite(previousGlobeSse) &&
      scene.globe &&
      !scene.isDestroyed?.()
    ) {
      scene.globe.maximumScreenSpaceError = previousGlobeSse;
    }
  };
}

