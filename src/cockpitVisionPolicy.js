/**
 * Selectable Cockpit looks. Cockpit's own Normal look was removed: there is
 * always an active look while Cockpit is open.
 */
export const COCKPIT_VISION_MODES = Object.freeze([
  'crt',
  'nvg',
  'thermal',
  'anime',
  'noir',
  'snow',
]);

/** Look used whenever a request (old Normal, share link, voice) has no valid look. */
export const DEFAULT_COCKPIT_VISION_MODE = 'crt';

/**
 * Internal "no Cockpit override" sentinel. It is never selectable or shown; it
 * only releases every temporary stage when Cockpit is closed.
 */
export const COCKPIT_VISION_RELEASED = 'optical';

const TARGET_STYLE_BY_MODE = Object.freeze({
  crt: 'retro',
  nvg: 'surveillance',
  thermal: 'thermal',
  anime: 'anime',
  noir: 'noir',
  snow: 'snow',
});

const COCKPIT_MODE_BY_STYLE = Object.freeze({
  retro: 'crt',
  surveillance: 'nvg',
  thermal: 'thermal',
  anime: 'anime',
  noir: 'noir',
  snow: 'snow',
});

/** Normalize a requested Cockpit vision mode; removed Normal/unknown values coerce to the default look. */
export function normalizeCockpitVisionMode(mode) {
  return COCKPIT_VISION_MODES.includes(mode) ? mode : DEFAULT_COCKPIT_VISION_MODE;
}

/** Start Cockpit on the equivalent supported map preset. */
export function cockpitVisionModeForStyle(style) {
  return COCKPIT_MODE_BY_STYLE[String(style || '').toLowerCase()] ||
    DEFAULT_COCKPIT_VISION_MODE
}

/** Settle pending map-style crossfades and return their intended final intensities. */
export function captureCockpitVisionBaseline(stages, transitions) {
  const baseline = {};
  for (const [name, stage] of Object.entries(stages)) {
    const intensity = transitions?.get(name)?.to ?? stage.uniforms.intensity;
    stage.uniforms.intensity = intensity;
    transitions?.delete(name);
    baseline[name] = intensity;
  }
  return baseline;
}

/**
 * Apply Cockpit-only stage intensities without changing any shader parameters.
 * Returns the temporary style whose parameters should be shown, or null.
 */
export function applyCockpitVisionStageIntensities(stages, mode) {
  if (mode === COCKPIT_VISION_RELEASED) {
    for (const stage of Object.values(stages)) stage.uniforms.intensity = 0;
    return null;
  }
  const next = normalizeCockpitVisionMode(mode);

  for (const stage of Object.values(stages)) stage.uniforms.intensity = 0;
  const target = TARGET_STYLE_BY_MODE[next] || null;
  if (target && stages[target]) stages[target].uniforms.intensity = 1;
  return target;
}
