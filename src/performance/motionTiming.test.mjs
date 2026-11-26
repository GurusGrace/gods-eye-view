import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMotionTiming} from './motionTiming.js';

test('idle render pauses do not masquerade as animation-frame stalls',()=>{
  const result=summarizeMotionTiming({animationFrameTimes:[0,16,32,48,64],renderFrames:[{t:0,height:1000},{t:1000,height:1000}],inputTimes:[]});
  assert.equal(result.animationFrameCadence.p95Ms,16);
  assert.equal(result.inputToNextCameraRender.count,0);
  assert.equal(result.inputToNextCameraRender.p95Ms,null);
});

test('delayed input presentation is measured against actual camera-change renders',()=>{
  const result=summarizeMotionTiming({animationFrameTimes:[0,16,1016],renderFrames:[{t:0,height:1000},{t:20,height:1000},{t:1016,height:900},{t:1032,height:880}],inputTimes:[100,1000,1040]});
  assert.equal(result.animationFrameCadence.maxMs,1000);
  assert.equal(result.inputToNextCameraRender.count,2);
  assert.equal(result.inputToNextCameraRender.maxMs,916);
  assert.equal(result.inputToNextCameraRender.unpresentedInputs,1);
});

test('missing or invalid timing samples remain unavailable',()=>{
  const result=summarizeMotionTiming({animationFrameTimes:[NaN,5,5],inputTimes:[NaN,10]});
  assert.equal(result.animationFrameCadence.count,0);
  assert.equal(result.inputToNextCameraRender.unpresentedInputs,1);
});
