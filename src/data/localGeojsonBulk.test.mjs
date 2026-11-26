import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCAL_BULK_POINT_THRESHOLD,
  LOCAL_BULK_GLYPH_MAX_FEATURES,
  parseGeojsonLinesYielding,
  shouldUseBulkGlyphs,
  shouldUseBulkPoints,
} from './localGeojsonCore.js';

const pt = (i) => ({ type: 'Feature', properties: { i }, geometry: { type: 'Point', coordinates: [i % 180, 0] } });

test('bulk points only above the threshold and only for all-Point layers', () => {
  assert.equal(LOCAL_BULK_POINT_THRESHOLD, 5000);
  const big = Array.from({ length: 5000 }, (_, i) => pt(i));
  assert.equal(shouldUseBulkPoints(big), true);
  assert.equal(shouldUseBulkPoints(big.slice(0, 4999)), false);
  assert.equal(shouldUseBulkPoints(big, { enabled: false }), false);
  const mixed = big.slice();
  mixed[10] = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [] } };
  assert.equal(shouldUseBulkPoints(mixed), false);
  assert.equal(shouldUseBulkPoints(null), false);
});

test('bulk points honor the runtime localStorage kill switch', () => {
  const big = Array.from({ length: 6000 }, (_, i) => pt(i));
  const prev = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => (k === 'gev.bulkPoints' ? 'off' : null) };
  try {
    assert.equal(shouldUseBulkPoints(big), false);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
});

test('semantic bulk glyphs are used for CareGap layers up to the reviewed size cap', () => {
  const features = Array.from({ length: LOCAL_BULK_GLYPH_MAX_FEATURES }, (_, i) => pt(i));
  assert.equal(shouldUseBulkGlyphs(features, { id: 'local-caregap-pop', color: '#ff6a00' }), true);
  assert.equal(shouldUseBulkGlyphs(features.concat(pt(features.length)), { id: 'local-caregap-pop', color: '#ff6a00' }), false);
  assert.equal(shouldUseBulkGlyphs(features, { id: 'local-datacenters', color: '#00ffff' }), false);
});

test('large JSONL parsing yields between batches and reports progress', async () => {
  const text = Array.from({ length: 5 }, (_, i) => JSON.stringify({ i })).join('\n');
  const progress = [];
  let yields = 0;
  const features = await parseGeojsonLinesYielding(text, {
    batchSize: 2,
    onProgress: (done, total) => progress.push([done, total]),
    yieldControl: async () => { yields += 1; },
  });
  assert.deepEqual(features.map(({ i }) => i), [0, 1, 2, 3, 4]);
  assert.equal(yields, 2);
  assert.deepEqual(progress, [[2, 5], [4, 5], [5, 5]]);
});
class Ev {
  constructor() { this.l = new Set(); }
  addEventListener(fn) { this.l.add(fn); return () => this.l.delete(fn); }
  raise(...a) { for (const fn of [...this.l]) fn(...a); }
}

test('destroy during mixed shape parsing removes the unpublished data source after parsing settles', async (t) => {
  const Cesium = await import('cesium');
  const {createLocalGeoJsonLayer} = await import('./localGeojson.js');
  let resolveShapes, started;
  const shapeStarted = new Promise(resolve => {started=resolve;});
  t.mock.method(Cesium.GeoJsonDataSource,'load',()=>{started();return new Promise(resolve=>{resolveShapes=resolve;});});
  const prevFetch=globalThis.fetch, prevWindow=globalThis.window;
  const features=Array.from({length:6000},(_,i)=>pt(i));
  features.push({type:'Feature',geometry:{type:'Polygon',coordinates:[[[0,0],[1,0],[1,1],[0,0]]]},properties:{name:'Building'}});
  globalThis.fetch=async()=>({ok:true,text:async()=>features.map(JSON.stringify).join('\n')});
  globalThis.window={dispatchEvent(){}};
  const sources=[], primitives=[];
  const viewer={
    dataSources:{add(s){sources.push(s);return s;},remove(s){const i=sources.indexOf(s);if(i<0)return false;sources.splice(i,1);return true;}},
    scene:{canvas:{},primitives:{add(p){primitives.push(p);return p;},remove(p){const i=primitives.indexOf(p);if(i<0)return false;primitives.splice(i,1);return true;}}},
  };
  const layer=createLocalGeoJsonLayer({id:'local-caregap-pop',name:'Cancel mixed',url:'/fixture',color:'#ff6a00',overlayHost:{setVisible(){},setEntries(){},clearSource(){}}});
  t.after(()=>{layer.destroy(viewer);globalThis.fetch=prevFetch;globalThis.window=prevWindow;});
  const pending=layer.enable(viewer);
  await shapeStarted;
  assert.equal(sources.length,1);
  layer.destroy(viewer);
  const parsed = new Cesium.CustomDataSource('late-shapes');
  parsed.entities.add({ id: 'late-polygon', polygon: { hierarchy: Cesium.Cartesian3.fromDegreesArray([0, 0, 1, 0, 1, 1]) } });
  const unpublished = sources[0];
  const entityAdds = t.mock.method(unpublished.entities, 'add');
  resolveShapes(parsed);
  await pending;
  assert.equal(sources.length,0);
  assert.equal(primitives.length,0);
  assert.equal(parsed.entities.values.length, 0, 'late parsed shapes are released');
  assert.equal(entityAdds.mock.callCount(), 0, 'destroyed build never copies late shapes');
  const { getContextStore } = await import('./contextStore.js');
  assert.equal(getContextStore().entities.size, 0);
  assert.deepEqual(layer.getStats(), { count: 0, lastUpdate: null, error: null, loading: false });
});

test('mixed bulk path preserves polygons, bounds detail entities, and materializes picked points', async (t) => {
  let nowMs = 1_000;
  let pointVisible = true;
  t.mock.method(globalThis.performance, 'now', () => nowMs);
  const Cesium = await import('cesium');
  t.mock.method(
    Cesium.EllipsoidalOccluder.prototype,
    'isPointVisible',
    () => pointVisible,
  );
  const { createLocalGeoJsonLayer } = await import('./localGeojson.js');
  const N = 6000;
  const lines = Array.from({ length: N }, (_, i) => JSON.stringify({
    type: 'Feature',
    properties: { name: `Cell ${i}`, access_band: 'gap', dist_km: 12 },
    geometry: { type: 'Point', coordinates: i===1?[-97.69999,30.2]:i===2?[-97.69998,30.2]:[-97.7 + (i % 100) * 0.01, 30.2 + Math.floor(i / 100) * 0.01] },
  })).concat(JSON.stringify({type:'Feature',id:'facility-building',properties:{name:'Facility building'},geometry:{type:'Polygon',coordinates:[[[-97.7,30.2],[-97.69,30.2],[-97.69,30.21],[-97.7,30.21],[-97.7,30.2]]]}})).join('\n');
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => lines });
  globalThis.window = { dispatchEvent() {}, location:{search:'?qaVirtualBillboards=1'} };
  const primitives = [];
  const dataSources = [];
  const preRender = new Ev();
  const moveEnd = new Ev();
  let publishedEntries = [];
  let clickAction = null;
  let pickResult = null;
  let cameraFlights = 0;
  const viewer = {
    selectedEntity: undefined,
    dataSources: {
      add(ds) { dataSources.push(ds); return ds; },
      remove(ds) { const i = dataSources.indexOf(ds); if (i >= 0) dataSources.splice(i, 1); return i >= 0; },
    },
    camera: {
      positionWC: Cesium.Cartesian3.fromDegrees(-97.2, 30.5, 200_000),
      positionCartographic: { height: 200_000 },
      frustum: { fov: Math.PI / 3 },
      moveEnd,
      flyTo() { cameraFlights += 1; },
    },
    scene: {
      canvas: { clientWidth: 800, clientHeight: 600 },
      preRender,
      primitives: {
        add(p) { primitives.push(p); return p; },
        remove(p) { const i = primitives.indexOf(p); if (i >= 0) primitives.splice(i, 1); return i >= 0; },
      },
      sampleHeightSupported: false,
      screenSpaceCameraController: { enableInputs: true },
      pick: () => pickResult,
      requestRender() {},
    },
  };
  const selected = [];
  const layer = createLocalGeoJsonLayer({
    id: 'local-caregap-pop',
    url: '/bulk.geojsonl',
    name: 'Bulk test',
    color: '#ff6a00',
    overlayHost: {
      setVisible() {},
      setEntries(_sourceId, entries) { publishedEntries = entries; },
      clearSource() {},
    },
    selectEntityContext: (e) => selected.push(e),
    projectToWindow: () => ({ x: 400, y: 300 }),
    screenSpaceEventHandlerFactory: () => ({ setInputAction(fn) { clickAction = fn; }, destroy() {} }),
  });
  t.after(() => { layer.destroy(viewer); globalThis.fetch = originalFetch; globalThis.window = originalWindow; });
  await layer.enable(viewer);

  assert.equal(primitives.length, 1, 'one batched marker collection');
  assert.ok(
    primitives[0] instanceof Cesium.BillboardCollection,
    'CareGap overview retains semantic vector glyphs',
  );
  assert.equal(primitives[0].length, N, 'nearby facilities retain separate source coordinates rather than merging in an 11m grid');
  assert.equal(primitives[0].renderSlotCount,0,'hidden source rows allocate no initial GPU slots');
  assert.match(
    String(primitives[0].get(0).image),
    /^data:image\/svg\+xml/,
    'overview markers use glyphs instead of colored dots',
  );
  assert.equal(dataSources.length, 1);
  assert.equal(dataSources[0].entities.values.length, 1, 'only the original building geometry is an entity before the LOD walk');
  const building = dataSources[0].entities.getById('facility-building');
  assert.ok(building.polygon, 'the source polygon remains polygon geometry');
  assert.equal(building.polygon.hierarchy.getValue(Cesium.JulianDate.now()).positions.length,5);
  assert.equal(layer.getStats().count,N+1);
  assert.equal(layer.getLodDiagnostics().overlayEntryCount, 1,
    'bulk activation defers popup/title construction until detail materializes');

  preRender.raise();
  const built = dataSources[0].entities.values.length;
  assert.ok(built > 0 && built < N / 4, `LOD walk materializes a bounded set (got ${built})`);
  const lod = layer.getLodDiagnostics();
  assert.ok(lod.overlayEntryCount > 0 && lod.overlayEntryCount < N / 4,
    `overlay entries are limited to materialized detail records (got ${lod.overlayEntryCount})`);
  assert.ok(publishedEntries.length > 0 && publishedEntries.every((entry) => entry.title),
    'visible detail records still publish their readable overlay cards');
  assert.equal(lod.walked, lod.active,
    'the recurring visibility walk visits only the selected cohort');
  assert.ok(lod.walked < N / 4,
    `the recurring walk skips the ${N - lod.walked} inactive bulk records`);
  const glyphEntity = dataSources[0].entities.values.find((entity) => entity.billboard && entity.id.startsWith('bulk-'));
  assert.ok(glyphEntity, 'active CareGap rows use a source-class marker glyph');
  const glyphIndex = Number(glyphEntity.id.slice('bulk-'.length));
  assert.equal(primitives[0].get(glyphIndex).show, false,
    'the matching overview glyph is hidden while its sharper detail glyph is active');

  viewer.selectedEntity = glyphEntity;
  viewer.camera.positionCartographic.height = 18_000_000;
  viewer.camera.positionWC = Cesium.Cartesian3.fromDegrees(-97.2, 30.5, 18_000_000);
  nowMs += 500; moveEnd.raise(); preRender.raise();
  nowMs += 500; preRender.raise();
  const globeImage = glyphEntity.billboard.image.getValue(Cesium.JulianDate.now());
  assert.match(decodeURIComponent(globeImage), /radialGradient id="gold"/,
    'materialized detail adopts the distant golden-field representation');
  assert.equal(primitives[0].get(glyphIndex).image, globeImage,
    'bulk and detail markers use the same zoom stage');
  viewer.selectedEntity = undefined;
  viewer.camera.positionCartographic.height = 200_000;
  viewer.camera.positionWC = Cesium.Cartesian3.fromDegrees(-97.2, 30.5, 200_000);
  nowMs += 500; moveEnd.raise(); preRender.raise();

  pointVisible = false;
  nowMs += 500;
  moveEnd.raise();
  preRender.raise();
  nowMs += 5_000;
  moveEnd.raise();
  preRender.raise();
  assert.equal(glyphEntity.show, false, 'the old detail glyph leaves after LOD eviction');
  assert.equal(dataSources[0].entities.values.length, 1, 'evicted point detail entities are released while source polygons remain');
  assert.equal(dataSources[0].entities.getById('facility-building'),building);
  assert.ok(globalThis.window.__gevContextStore.entities.has('local-caregap-pop:facility-building'), 'polygon context survives bulk-detail eviction');
  assert.equal(primitives[0].get(glyphIndex).show, false,
    'horizon-hidden records stay hidden when their detail glyph leaves');

  const target = primitives[0].get(N - 1);
  pickResult = { primitive: primitives[0], id: target.id };
  clickAction({ position: { x: 1, y: 1 } });
  const entity = viewer.selectedEntity;
  assert.ok(entity, 'click selects a materialized entity');
  assert.equal(entity.__localLayerId, 'local-caregap-pop');
  assert.equal(entity.properties.getValue(Cesium.JulianDate.now()).name, `Cell ${N - 1}`);
  assert.equal(layer.getAnalystRecords(N+1).length, N+1);
  nowMs += 5_000;
  moveEnd.raise();
  preRender.raise();
  assert.equal(viewer.selectedEntity, entity, 'selected detail survives eviction of the visible cohort');
  assert.equal(dataSources[0].entities.values.length, 2, 'source polygon and selected off-cohort detail are retained');
  assert.equal(cameraFlights, 0, 'selecting a mapped feature keeps the current camera view');

  layer.disable(viewer);
  assert.equal(primitives.length, 0, 'disable removes the bulk collection');
});
