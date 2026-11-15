import test from 'node:test';
import assert from 'node:assert/strict';

function restoreGlobal(t, name, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, {configurable:true, writable:true, value});
  t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]);
}

test('realistic artwork loads once per kind and unrelated layers load nothing', async t => {
  let loads=0, draws=0;
  restoreGlobal(t, 'Image', class {
    naturalWidth=1536; naturalHeight=1024;
    set src(value) { loads++; queueMicrotask(() => this.onload?.()); }
  });
  restoreGlobal(t, 'document', {createElement:() => ({getContext:() => ({
    drawImage: () => draws++,
    // Opaque art, so the tight trim takes the real path instead of the
    // all-transparent fallback.
    getImageData: () => ({ data: new Uint8ClampedArray(192 * 192 * 4).fill(255) }),
  })})});
  const assets = await import('./markerRasterAssets.js?test=dedup');
  await assets.prepareMarkerRaster('local-datacenters');
  assert.equal(loads,0);
  await Promise.all([assets.prepareMarkerRaster('local-hospitals'), assets.prepareMarkerRaster('local-overture-healthcare')]);
  assert.equal(loads,1);
  // One bake draws three times: source onto the bake canvas, that canvas onto
  // the 192px trim probe, and the trimmed result onto its own square canvas.
  // Six would mean a second bake, which is the dedup this test exists to protect.
  assert.equal(draws,3);
  assert.ok(assets.markerRasterSprite('facility'));
  assert.equal(assets.markerRasterSprite('water'),null);
});

test('failed artwork resolves to the vector fallback without blocking layer loading', async t => {
  restoreGlobal(t, 'Image', class { set src(value) { queueMicrotask(() => this.onerror?.()); } });
  restoreGlobal(t, 'document', {});
  const assets = await import('./markerRasterAssets.js?test=failure');
  await assets.prepareMarkerRaster('local-hospitals');
  assert.equal(assets.markerRasterSprite('facility'),null);
});
