import test from 'node:test';
import assert from 'node:assert/strict';
import {nightLightOpacity} from './caregapEarthLighting.js';

test('global night appearance cannot cover street or regional detail',()=>{
  for(const height of [-1,0,850,10_000,100_000,120_000,NaN,Infinity])
    assert.equal(nightLightOpacity(height),0);
});

test('orbital night appearance fades continuously and remains bounded',()=>{
  let previous=0;
  for(let height=120_000;height<=2_000_000;height+=10_000){
    const alpha=nightLightOpacity(height);
    assert.ok(alpha>=previous&&alpha<=.8);
    assert.ok(alpha-previous<.02,'no abrupt altitude boundary');
    previous=alpha;
  }
  assert.equal(nightLightOpacity(18_000_000),.8);
});
