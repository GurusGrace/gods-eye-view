import test from 'node:test';
import assert from 'node:assert/strict';
import {applySurfaceVisibility, photorealSurfaceReady} from './surfaceVisibility.js';

test('photoreal tiles only own the close surface after the current view LOD is ready',()=>{
  assert.equal(photorealSurfaceReady(12_000,{tilesLoaded:false}),false);
  assert.equal(photorealSurfaceReady(12_000,{tilesLoaded:undefined}),false);
  assert.equal(photorealSurfaceReady(12_000,{tilesLoaded:true}),true);
  assert.equal(photorealSurfaceReady(12_000,{tilesLoaded:false,statistics:{numberOfTilesWithContentReady:1}}),true);
  assert.equal(photorealSurfaceReady(12_000,{tilesLoaded:false,statistics:{numberOfTilesSelected:1}}),true);
  assert.equal(photorealSurfaceReady(12_000,{tilesLoaded:false,statistics:{numberOfTilesSelected:0}}),false);
  assert.equal(photorealSurfaceReady(60_000,{tilesLoaded:true}),false);
  assert.equal(photorealSurfaceReady(Number.NaN,{tilesLoaded:true}),false);
});

test('settled surface visibility does not perpetuate the render loop',()=>{
  const globe={show:false},tileset={show:true},imageryLayer={show:false};
  let requests=0;
  const options={globe,tileset,imageryLayer,near:true,requestRender:()=>requests++};
  for(let i=0;i<100;i++)applySurfaceVisibility({...options,far:false});
  assert.equal(requests,0);
  applySurfaceVisibility({...options,far:true});
  assert.equal(requests,1);assert.equal(globe.show,true);assert.equal(tileset.show,false);
  for(let i=0;i<100;i++)applySurfaceVisibility({...options,far:true});
  assert.equal(requests,1);
  applySurfaceVisibility({...options,far:false});
  assert.equal(requests,2);assert.equal(tileset.show,true);assert.equal(imageryLayer.show,false);
});
