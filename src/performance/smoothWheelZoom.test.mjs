import test from 'node:test';
import assert from 'node:assert/strict';
import {Cartesian3,CameraEventType} from 'cesium';
import {installSmoothWheelZoom} from './smoothWheelZoom.js';
test('zoom catches up to elapsed time after a delayed animation frame',()=>{
  const f=fixture();let wallTime=0;
  f.options.now=()=>wallTime;
  const stop=installSmoothWheelZoom(f.viewer,f.options);
  f.wheel(-120);f.step();
  wallTime=600;f.step();
  const target=2000*Math.exp(-120*.0008);
  assert.ok(Math.abs(f.viewer.camera.positionWC.z-target)<1,'a 600ms frame gap must not leave the camera chasing a stale target');
  stop();
});
test('continental zoom uses a geometric anchor and falls back if it misses Earth',()=>{
  const f=fixture(1_000_000);
  f.viewer.camera.positionCartographic={height:1_000_000};
  f.viewer.camera.pickEllipsoid=()=>new Cartesian3(0,0,0);
  const stop=installSmoothWheelZoom(f.viewer,f.options);
  f.wheel(-12);f.step();
  assert.equal(f.picks(),0);
  assert.ok(f.viewer.camera.positionWC.z<1_000_000);
  stop();
  const missed=fixture(1_000_000);
  missed.viewer.camera.positionCartographic={height:1_000_000};
  missed.viewer.camera.pickEllipsoid=()=>undefined;
  const dispose=installSmoothWheelZoom(missed.viewer,missed.options);
  missed.wheel(-12);
  assert.equal(missed.picks(),1);
  dispose();
});
function fixture(height=2000){let time=0,id=0,picks=0,lastPick=null;const callbacks=new Map(),listeners=new Map();const types=[CameraEventType.WHEEL,CameraEventType.MIDDLE_DRAG,CameraEventType.PINCH];const camera={positionWC:new Cartesian3(0,0,height),move:(d,n)=>Cartesian3.add(camera.positionWC,Cartesian3.multiplyByScalar(d,n,new Cartesian3()),camera.positionWC),worldToCameraCoordinatesVector:(d,r)=>Cartesian3.clone(d,r)};const canvas={clientWidth:800,clientHeight:600,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:n=>listeners.delete(n)};const scene={pickPositionSupported:true,pickPosition:position=>{picks++;lastPick={x:position.x,y:position.y};return new Cartesian3(0,0,0);},screenSpaceCameraController:{zoomEventTypes:types},requestRender(){}};const viewer={camera,canvas,scene};const options={now:()=>time,requestFrame:f=>{callbacks.set(++id,f);return id;},cancelFrame:i=>callbacks.delete(i)};const step=()=>{time+=16;const batch=[...callbacks.values()];callbacks.clear();batch.forEach(f=>f());};const wheel=(d,pointer)=>{const e={deltaY:d,deltaMode:0,preventDefault(){this.defaultPrevented=true;},...(pointer?{clientX:pointer.x,clientY:pointer.y}:{})};listeners.get('wheel')(e);return e;};return{viewer,options,step,wheel,listeners,types,picks:()=>picks,lastPick:()=>lastPick,frames:()=>callbacks.size};}
test('the zoom anchor is picked under the pointer, not at the screen centre',()=>{const f=fixture();const stop=installSmoothWheelZoom(f.viewer,f.options);f.wheel(-12,{x:520,y:410});assert.equal(f.picks(),1);assert.deepEqual(f.lastPick(),{x:520,y:410});stop();});
test('a wheel event without pointer coordinates still anchors at the screen centre',()=>{const f=fixture();const stop=installSmoothWheelZoom(f.viewer,f.options);f.wheel(-12);assert.equal(f.picks(),1);assert.deepEqual(f.lastPick(),{x:400,y:300});stop();});
test('continental wheel zoom anchors at the screen centre even when the pointer is elsewhere',()=>{const f=fixture(1_000_000);f.viewer.camera.positionCartographic={height:1_000_000};let geo=null;f.viewer.camera.pickEllipsoid=(p)=>{geo={x:p.x,y:p.y};return undefined;};const stop=installSmoothWheelZoom(f.viewer,f.options);f.wheel(-12,{x:40,y:70});assert.deepEqual(geo,{x:400,y:300},'a pointer 40,70 must not become the anchor while the globe fills the screen');assert.equal(f.picks(),1);stop();});test('wheel motion is frame-paced and picks only once inside a gesture',()=>{const f=fixture();const stop=installSmoothWheelZoom(f.viewer,f.options);for(let i=0;i<8;i++){f.wheel(-12);for(let j=0;j<4;j++)f.step();}assert.equal(f.picks(),1);assert.ok(f.viewer.camera.positionWC.z<2000);assert.ok(f.viewer.camera.positionWC.z>1000);assert.ok(!f.viewer.scene.screenSpaceCameraController.zoomEventTypes.includes(CameraEventType.WHEEL));assert.ok(f.viewer.scene.screenSpaceCameraController.zoomEventTypes.includes(CameraEventType.PINCH));let last=f.viewer.camera.positionWC.z;for(let i=0;i<70;i++){f.step();assert.ok(f.viewer.camera.positionWC.z<=last);last=f.viewer.camera.positionWC.z;}stop();assert.equal(f.viewer.scene.screenSpaceCameraController.zoomEventTypes,f.types);assert.equal(f.frames(),0);});
test('near-ground zoom stays native and does not consume the wheel event',()=>{const f=fixture(300);const stop=installSmoothWheelZoom(f.viewer,f.options);const e=f.wheel(-12);assert.notEqual(e.defaultPrevented,true);assert.equal(f.frames(),0);assert.equal(f.viewer.scene.screenSpaceCameraController.zoomEventTypes,f.types);stop();});
test('pointer drag cancels the zoom tail and restores native bindings',()=>{const f=fixture();const stop=installSmoothWheelZoom(f.viewer,f.options);f.wheel(30);f.step();assert.ok(f.viewer.camera.positionWC.z>2000);f.listeners.get('pointerdown')();const h=f.viewer.camera.positionWC.z;f.step();assert.equal(f.viewer.camera.positionWC.z,h);assert.equal(f.viewer.scene.screenSpaceCameraController.zoomEventTypes,f.types);stop();assert.equal(f.listeners.size,0);});
test('explicit navigation cancellation stops the wheel animation and restores its API on disposal',()=>{const f=fixture();let cancelled=0;const original=()=>cancelled++;f.viewer.camera.cancelFlight=original;const stop=installSmoothWheelZoom(f.viewer,f.options);f.wheel(-20);assert.equal(cancelled,1);f.viewer.camera.cancelFlight();assert.equal(cancelled,2);assert.equal(f.frames(),0);stop();assert.equal(f.viewer.camera.cancelFlight,original);});
