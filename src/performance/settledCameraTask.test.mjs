import test from 'node:test';
import assert from 'node:assert/strict';
import {Event} from 'cesium';
import {installSettledCameraTask} from './settledCameraTask.js';

function fixture(){
  const timers=new Map(),idle=new Map();let id=0,calls=0,destroyed=false;
  const clock={setTimeout:fn=>(timers.set(++id,fn),id),clearTimeout:id=>timers.delete(id),requestIdleCallback:fn=>(idle.set(++id,fn),id),cancelIdleCallback:id=>idle.delete(id)};
  const viewer={camera:{moveStart:new Event(),moveEnd:new Event()},isDestroyed:()=>destroyed};
  const stop=installSettledCameraTask(viewer,()=>calls++,{clock});
  const drain=map=>{const jobs=[...map.values()];map.clear();jobs.forEach(fn=>fn());};
  return {viewer,stop,timers,idle,calls:()=>calls,timeout:()=>drain(timers),runIdle:()=>drain(idle),destroy:()=>destroyed=true};
}
test('optional picking runs only after settling and an idle opportunity',()=>{
  const f=fixture();f.viewer.camera.moveEnd.raiseEvent();assert.equal(f.calls(),0);
  f.timeout();assert.equal(f.calls(),0);f.runIdle();assert.equal(f.calls(),1);f.stop();
});
test('new camera motion cancels both the settle timer and queued idle picking',()=>{
  const f=fixture();f.viewer.camera.moveEnd.raiseEvent();f.viewer.camera.moveStart.raiseEvent();f.timeout();f.runIdle();assert.equal(f.calls(),0);
  f.viewer.camera.moveEnd.raiseEvent();f.timeout();const stale=[...f.idle.values()][0];f.viewer.camera.moveStart.raiseEvent();stale();assert.equal(f.calls(),0);f.stop();
});
test('disposal or viewer destruction prevents late optional work',()=>{
  const f=fixture();f.viewer.camera.moveEnd.raiseEvent();f.timeout();const stale=[...f.idle.values()][0];f.stop();stale();assert.equal(f.calls(),0);
  const g=fixture();g.viewer.camera.moveEnd.raiseEvent();g.timeout();g.destroy();g.runIdle();assert.equal(g.calls(),0);g.stop();
});
