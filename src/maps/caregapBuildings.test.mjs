import test from 'node:test';
import assert from 'node:assert/strict';
import {Event,SceneMode} from 'cesium';
import {installCaregapBuildings} from './caregapBuildings.js';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
  const preRender=new Event(),models=[];let id='caregap-earth',listener,loads=0,destroyed=0;
  const scene={mode:SceneMode.SCENE3D,canvas:{dataset:{}},preRender,requestRender(){},primitives:{add:x=>(models.push(x),x),remove:x=>{models.splice(models.indexOf(x),1);x.destroy();return true;}}};
  const viewer={scene,camera:{positionCartographic:{height:200000}}};
  const controller={getActiveId:()=>id,subscribe:fn=>(listener=fn,()=>listener=null)};
  const tile={show:false,isDestroyed:()=>destroyed>0,destroy:()=>destroyed++};
  return {viewer,controller,scene,tile,models,frame:()=>preRender.raiseEvent(),source:v=>{id=v;listener?.();},loads:()=>loads,destroyed:()=>destroyed,create:async()=>{loads++;return tile;}};
}
test('buildings load once near the CareGap globe and hide when another map is selected',async()=>{
  const f=fixture(),stop=installCaregapBuildings(f.viewer,f.controller,{token:'test-token',createTileset:f.create});
  assert.equal(f.loads(),0);f.viewer.camera.positionCartographic.height=1000;f.frame();await tick();
  assert.equal(f.loads(),1);assert.equal(f.tile.show,true);f.source('photoreal');assert.equal(f.tile.show,false);
  f.source('caregap-earth');assert.equal(f.tile.show,true);assert.equal(f.loads(),1);stop();assert.equal(f.models.length,0);
});
test('late building acquisition is released after disposal',async()=>{
  const f=fixture();f.viewer.camera.positionCartographic.height=1000;let resolve;
  const stop=installCaregapBuildings(f.viewer,f.controller,{token:'test-token',createTileset:()=>new Promise(r=>resolve=r)});
  stop();resolve(f.tile);await tick();assert.equal(f.destroyed(),1);assert.equal(f.models.length,0);
});
test('no token leaves the globe operational without fetching building tiles',()=>{
  const f=fixture();f.viewer.camera.positionCartographic.height=1000;
  installCaregapBuildings(f.viewer,f.controller,{token:'',createTileset:f.create});f.frame();assert.equal(f.loads(),0);
});
