import {Cartesian3} from 'cesium';

/** Reuse the zoom anchor inside a wheel gesture instead of synchronizing the GPU
 * on every wheel tick. Native controller motion and collision handling remain.
 * Feature-detected because this bridge is specific to the pinned Cesium SDK.
 */
export function installWheelPickCache(viewer, {now=()=>performance.now(), gestureGapMs=1000, nearGroundM=500}={}) {
  const scene=viewer?.scene, canvas=viewer?.canvas;
  const original=scene?.pickPositionWorldCoordinates;
  if(typeof original!=='function'||!canvas?.addEventListener)return ()=>{};
  const cache=new Map();let lastWheel=-Infinity;
  const invalidate=()=>{cache.clear();lastWheel=-Infinity;};
  const wheel=()=>{const t=now();if(t-lastWheel>gestureGapMs)cache.clear();lastWheel=t;};
  const wrapped=function(point,result){
    const height=viewer.camera?.positionCartographic?.height;
    const active=now()-lastWheel<=gestureGapMs&&Number.isFinite(height)&&height>nearGroundM;
    // Ordinary zoom uses the viewport centre. Leave unrelated picking alone.
    const centre=point&&Math.abs(point.x-canvas.clientWidth/2)<1&&Math.abs(point.y-canvas.clientHeight/2)<1;
    if(!active||!centre)return original.call(this,point,result);
    const key=`${point.x}:${point.y}`;
    if(cache.has(key)){
      const anchor=cache.get(key);
      if(!viewer.camera.positionWC||Cartesian3.distance(viewer.camera.positionWC,anchor)>nearGroundM)return Cartesian3.clone(anchor,result);
      cache.delete(key);
    }
    const picked=original.call(this,point,result);
    if(picked&&Number.isFinite(picked.x)&&Number.isFinite(picked.y)&&Number.isFinite(picked.z))cache.set(key,Cartesian3.clone(picked));
    return picked;
  };
  scene.pickPositionWorldCoordinates=wrapped;
  canvas.addEventListener('wheel',wheel,{capture:true,passive:true});
  canvas.addEventListener('pointerdown',invalidate,{capture:true,passive:true});
  const removeEnd=viewer.camera?.moveEnd?.addEventListener?.(invalidate);
  return ()=>{canvas.removeEventListener('wheel',wheel,true);canvas.removeEventListener('pointerdown',invalidate,true);removeEnd?.();if(scene.pickPositionWorldCoordinates===wrapped)scene.pickPositionWorldCoordinates=original;cache.clear();};
}
