/** Bound repeated camera-only terrain queries while far above the surface.
 * Near-ground, unrelated positions, missing data and large moves stay exact.
 * Uses the pinned SDK's feature-detected scene height bridge.
 */
export function installCameraHeightCache(viewer,{now=()=>performance.now(),ttlMs=500,highAltitudeM=10000,maxDriftRadians=.00005}={}){
  const scene=viewer?.scene,original=scene?.getHeight;
  if(typeof original!=='function')return()=>{};
  let cached=null,moving=false;
  const stats={queries:0,hits:0,native:0,deferredHits:0};
  const reset=()=>{cached=null;moving=false;};
  const wrapped=function(point,...args){
    stats.queries++;
    const camera=viewer.camera?.positionCartographic;
    const cameraPoint=point&&point===camera;
    const eligible=cameraPoint&&args.length===0&&Number.isFinite(camera.height)&&camera.height>highAltitudeM;
    const t=now();
    if(eligible&&moving&&cached&&camera.height-cached.height>2000){stats.hits++;stats.deferredHits++;return cached.height;}
    if(eligible&&cached&&t-cached.at<ttlMs&&camera.height-cached.height>2000&&Math.abs(point.latitude-cached.lat)<maxDriftRadians&&Math.abs(point.longitude-cached.lon)<maxDriftRadians){stats.hits++;return cached.height;}
    stats.native++;
    const height=original.call(this,point,...args);
    if(cameraPoint&&args.length===0&&Number.isFinite(height))cached={height,lat:point.latitude,lon:point.longitude,at:t};
    else if(cameraPoint)cached=null;
    return height;
  };
  scene.getHeight=wrapped;
  const removeStart=viewer.camera?.moveStart?.addEventListener?.(()=>{moving=true;});
  const removeEnd=viewer.camera?.moveEnd?.addEventListener?.(reset);
  const dispose=()=>{removeStart?.();removeEnd?.();if(scene.getHeight===wrapped)scene.getHeight=original;cached=null;};
  dispose.stats=stats;
  return dispose;
}
