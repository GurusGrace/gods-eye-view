import test from 'node:test';
import assert from 'node:assert/strict';
import {Event,SceneMode} from 'cesium';
import {installFarEarth} from './farEarth.js';

function fixture(){
  const preRender=new Event(),host={show:true},models=[],credits=new Set();
  let id='photoreal',subscriber,draped=false,calls=0,destroyed=0;
  const scene={mode:SceneMode.SCENE3D,canvas:{dataset:{}},globe:{show:false},preRender,
    frameState:{creditDisplay:{addStaticCredit:c=>credits.add(c),removeStaticCredit:c=>credits.delete(c)}},
    primitives:{add:m=>(models.push(m),m),remove:m=>{models.splice(models.indexOf(m),1);m.destroy();return true;}},requestRender(){}};
  const viewer={scene,camera:{positionCartographic:{height:8_000_000}}};
  const controller={getActiveId:()=>id,getImageryHostTileset:()=>host.show?host:null,subscribe:fn=>(subscriber=fn,()=>subscriber=null)};
  const model={show:false,ready:true,isDestroyed:()=>destroyed>0,destroy:()=>destroyed++};
  const options={controller,hasDrapedImagery:()=>draped,createMaterial:()=>null,createModel:async()=>{calls++;return model;}};
  return {viewer,scene,host,models,credits,model,options,calls:()=>calls,destroyed:()=>destroyed,
    drape:v=>draped=v,source:v=>{id=v;subscriber?.();},frame:()=>preRender.raiseEvent()};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('orbital model is lazy, hysteretic, cached and restores the original Google host',async()=>{
  const f=fixture();f.viewer.camera.positionCartographic.height=1000;
  const stop=installFarEarth(f.viewer,f.options);assert.equal(f.calls(),0);
  f.viewer.camera.positionCartographic.height=8_000_000;f.frame();await settle();f.frame();
  assert.equal(f.model.show,true);assert.equal(f.host.show,false);assert.equal(f.credits.size,1);
  assert.equal(f.scene.canvas.dataset.farEarthSource,'nasa-2023-static');
  f.viewer.camera.positionCartographic.height=5_000_000;f.frame();assert.equal(f.model.show,true);
  f.viewer.camera.positionCartographic.height=4_000_000;f.frame();assert.equal(f.host.show,true);assert.equal(f.model.show,false);
  f.viewer.camera.positionCartographic.height=8_000_000;f.frame();assert.equal(f.calls(),1);
  stop();assert.equal(f.host.show,true);assert.equal(f.models.length,0);assert.equal(f.credits.size,0);
});
test('live draped imagery and manual alternate sources retain their actual rendering hosts',async()=>{
  const f=fixture(),stop=installFarEarth(f.viewer,f.options);await settle();f.frame();
  f.drape(true);f.frame();assert.equal(f.host.show,true);assert.equal(f.model.show,false);
  f.drape(false);f.frame();assert.equal(f.model.show,true);
  f.scene.globe.show=true;f.host.show=false;f.source('esri-imagery');
  assert.equal(f.scene.globe.show,true);assert.equal(f.host.show,false);assert.equal(f.model.show,false);stop();
});
test('failed or unfinished model loading never hides the current map',async()=>{
  const f=fixture(),stop=installFarEarth(f.viewer,{...f.options,createModel:async()=>{throw Error('offline');}});
  await settle();f.frame();assert.equal(f.host.show,true);assert.equal(f.models.length,0);stop();
});
test('a model arriving after disposal is released without touching the scene',async()=>{
  const f=fixture();let resolve;
  const stop=installFarEarth(f.viewer,{...f.options,createModel:()=>new Promise(r=>resolve=r)});
  await settle();
  stop();resolve(f.model);await settle();assert.equal(f.models.length,0);assert.equal(f.destroyed(),1);assert.equal(f.host.show,true);
});
