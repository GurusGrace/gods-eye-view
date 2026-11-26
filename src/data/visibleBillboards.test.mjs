import test from 'node:test';
import assert from 'node:assert/strict';
import * as Cesium from 'cesium';
import {VisibleBillboardCollection} from './visibleBillboards.js';

test('all source identities remain indexed while only visible records allocate GPU billboards',()=>{
  const collection=new VisibleBillboardCollection();
  for(let i=0;i<10000;i++)collection.add({id:{index:i},position:Cesium.Cartesian3.fromDegrees(0,0),image:'marker.png',show:false,width:40,height:40});
  assert.equal(collection.length,10000);assert.equal(collection.renderSlotCount,0);
  collection.get(9).show=true;assert.equal(collection.renderSlotCount,1);assert.equal(collection.visibleCount,1);
  const slot=collection.get(9).slot;
  collection.get(9).show=false;collection.get(9999).show=true;
  assert.equal(collection.get(9999).slot,slot);assert.equal(slot.id.index,9999);assert.equal(collection.get(9).id.index,9);
  assert.equal(collection.renderSlotCount,1);collection.destroy();
});
test('hidden marker changes survive slot reuse and release never displays the old identity',()=>{
  const collection=new VisibleBillboardCollection();
  const a=collection.add({id:'a',image:'a.png',show:false}),b=collection.add({id:'b',image:'b.png',show:false});
  a.show=true;a.width=56;assert.equal(a.slot.width,56);
  a.show=false;b.image='gold.png';b.width=40;b.show=true;
  assert.equal(b.slot.image,'gold.png');assert.equal(b.slot.width,40);assert.equal(b.slot.id,'b');
  collection.removeAll();assert.equal(collection.length,0);assert.equal(collection.renderSlotCount,0);assert.equal(collection.visibleCount,0);
  a.show=true;assert.equal(collection.renderSlotCount,0);collection.destroy();
});
