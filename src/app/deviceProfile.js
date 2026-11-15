/**
 * Device memory profile.
 *
 * Phones and tablets (iOS Safari above all) kill a WebGL tab long before a
 * desktop would, so a "constrained" device gets smaller caches, a 1x render
 * scale and fewer layers switched on at startup. Desktop behaviour is unchanged.
 * Pure read of navigator/window; returns false where there is no window (tests).
 */
let cached = null;
export function isConstrainedDevice() {
  if (cached !== null) return cached;
  try {
    const w = globalThis.window;
    const nav = globalThis.navigator;
    if (!w || !nav) return (cached = false);
    const forced = /[#&?]lowmem=([01])/.exec(String(w.location?.hash || '') + String(w.location?.search || ''));
    if (forced) return (cached = forced[1] === '1');
    const ua = String(nav.userAgent || '');
    const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
    const coarse = w.matchMedia?.('(pointer: coarse)')?.matches === true;
    const small = Math.min(w.screen?.width || 9999, w.screen?.height || 9999) < 900;
    const lowRam = Number(nav.deviceMemory) > 0 && Number(nav.deviceMemory) <= 4;
    cached = iOS || (coarse && small) || lowRam;
  } catch {
    cached = false;
  }
  return cached;
}

/** Google Photorealistic 3D Tiles cache budget. */
export function photorealCacheOptions() {
  return isConstrainedDevice()
    ? { cacheBytes: 256 * 1024 * 1024, maximumCacheOverflowBytes: 128 * 1024 * 1024 }
    : { cacheBytes: 1536 * 1024 * 1024, maximumCacheOverflowBytes: 1024 * 1024 * 1024 };
}