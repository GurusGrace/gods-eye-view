/** Public Cesium camera planes; unavailable mock/2D cameras retain native behavior. */
export function cameraViewVolume(camera){
  if(typeof camera?.frustum?.computeCullingVolume!=='function'||!camera.positionWC||!camera.directionWC||!camera.upWC)return null;
  const height=camera.positionCartographic?.height;
  const margin=Number.isFinite(height)?Math.max(100,height*.06):100;
  return {planes:camera.frustum.computeCullingVolume(camera.positionWC,camera.directionWC,camera.upWC).planes,margin};
}
export function pointInView(volume,point){
  if(!volume)return true;
  for(const p of volume.planes)if(p.x*point.x+p.y*point.y+p.z*point.z+p.w < -volume.margin)return false;
  return true;
}
