import test from 'node:test';
import assert from 'node:assert/strict';
import {
  caregapLayerMarkerColor,
  caregapLayerMarkerImage,
  caregapLayerOverviewImage,
} from './layerMarkerGlyph.js';

test('CareGap layer classes have distinct cached detail glyphs', () => {
  const facility = caregapLayerMarkerImage('local-hospitals', '#ff3b6b');
  assert.equal(facility, caregapLayerMarkerImage('local-hospitals', '#ff3b6b'));
  assert.match(decodeURIComponent(facility), /M12 22H43V50H12Z/);
  assert.notEqual(
    facility,
    caregapLayerMarkerImage('local-caregap-traveltime', '#9b59ff'),
  );
  assert.match(
    decodeURIComponent(
      caregapLayerMarkerImage('local-caregap-hazard', '#dc2626'),
    ),
    /M30 25H34/,
  );
});

test('non-CareGap infrastructure keeps its existing marker treatment', () => {
  assert.equal(caregapLayerMarkerImage('local-datacenters', '#00ffff'), null);
});

test('marker accent input is restricted to six-digit hex colors', () => {
  const image = caregapLayerMarkerImage(
    'local-caregap-pop',
    'url(javascript:alert(1))',
  );
  assert.match(decodeURIComponent(image), /stroke="#55d6ff"/);
});

test('modelled access bands use their published legend colors', () => {
  assert.equal(
    caregapLayerMarkerColor(
      'local-caregap-pop',
      { access_band: 'served' },
      '#ff6a00',
    ),
    '#3fb950',
  );
  assert.equal(
    caregapLayerMarkerColor(
      'local-caregap-pop',
      { access_band: 'limited' },
      '#ff6a00',
    ),
    '#d29922',
  );
  assert.equal(
    caregapLayerMarkerColor(
      'local-caregap-pop',
      { access_band: 'gap' },
      '#ff6a00',
    ),
    '#f0883e',
  );
  assert.equal(
    caregapLayerMarkerColor(
      'local-caregap-pop',
      { access_band: 'desert' },
      '#ff6a00',
    ),
    '#f85149',
  );
  assert.equal(
    caregapLayerMarkerColor(
      'local-overture-healthcare',
      { access_band: 'desert' },
      '#22c55e',
    ),
    '#22c55e',
  );
});

test('co-located cluster badge embeds modern count pill when clusterCount > 1', () => {
  const single = caregapLayerMarkerImage('local-overture-healthcare', '#22c55e', 1);
  const clustered = caregapLayerMarkerImage('local-overture-healthcare', '#22c55e', 4);
  assert.notEqual(single, clustered);
  assert.match(decodeURIComponent(clustered), />4<\/text>/);
});

test('wide-view lighting is uniformly golden, cached and retains cluster count',()=>{
  const image=caregapLayerOverviewImage('local-hospitals','#22c55e',4);
  assert.equal(image,caregapLayerOverviewImage('local-hospitals','#22c55e',4));
  const svg=decodeURIComponent(image);
  assert.match(svg,/radialGradient/);
  assert.match(svg,/#ffc65c/);
  assert.match(svg,/linearGradient id="plume"/);
  assert.notEqual(image,caregapLayerOverviewImage('local-caregap-netctx','#22c55e',4));
  assert.match(svg,/>4<\/text>/);
  const field=caregapLayerOverviewImage('local-hospitals','#22c55e',4,true);
  assert.doesNotMatch(decodeURIComponent(field),/id="plume"/);
  assert.equal(field,caregapLayerOverviewImage('local-caregap-netctx','#0088ff',4,true));
  assert.match(decodeURIComponent(field),/stop-color="#ffd18a" stop-opacity="0"/);
  assert.equal(caregapLayerOverviewImage('local-datacenters','#22c55e'),null);
});

test('hazard markers use WFIGS containment-style 4-color ramp by severity and risk band', () => {
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { severity: 0.65 }, '#dc2626'), '#ff3b30');
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { severity: 0.30 }, '#dc2626'), '#ff7a00');
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { severity: 0.15 }, '#dc2626'), '#ffb300');
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { severity: 0.05 }, '#dc2626'), '#8bc34a');
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { risk_band: 'high' }, '#dc2626'), '#ff3b30');
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { risk_band: 'medium' }, '#dc2626'), '#ff7a00');
  assert.equal(caregapLayerMarkerColor('local-caregap-hazard', { risk_band: 'low' }, '#dc2626'), '#ffb300');
});
