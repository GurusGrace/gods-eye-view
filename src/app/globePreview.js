import blueMarbleUrl from '../maps/assets/earth-blue-marble-4k.jpg';

/** Attach the built Blue Marble texture to the non-interactive intro preview. */
export function installGlobePreview(doc = globalThis.document) {
  const globe = doc?.querySelector?.('.gev-globe-preview');
  if (!globe) return false;
  globe.style.setProperty('--gev-marble-preview', `url("${blueMarbleUrl}")`);
  globe.dataset.previewOnly = 'true';
  return true;
}

if (typeof document !== 'undefined') installGlobePreview(document);
