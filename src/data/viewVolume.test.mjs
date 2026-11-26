import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveFrustum,Cartesian3} from 'cesium';
import {cameraViewVolume,pointInView} from './viewVolume.js';
test('off-screen points are culled with a padded edge while indexed records need not change',()=>{
  const f=new PerspectiveFrustum({fov:Math.PI/3,aspectRatio:1,near:1,far:10000});
  const v=cameraViewVolume({frustum:f,positionWC:new Cartesian3(0,0,1000),directionWC:new Cartesian3(0,0,-1),upWC:new Cartesian3(0,1,0),positionCartographic:{height:1000}});
  assert.equal(pointInView(v,new Cartesian3(0,0,0)),true);
  assert.equal(pointInView(v,new Cartesian3(590,0,0)),true);
  assert.equal(pointInView(v,new Cartesian3(2000,0,0)),false);
  assert.equal(pointInView(v,new Cartesian3(0,0,2000)),false);
});
test('unsupported cameras preserve visibility rather than guessing a field of view',()=>{
  assert.equal(cameraViewVolume({frustum:{}}),null);
  assert.equal(pointInView(null,new Cartesian3(9,9,9)),true);
});
