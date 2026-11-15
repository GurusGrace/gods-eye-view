/** Keep tile traversal progressing through Cesium's own render loop only. */
export function installTileTraversalPump(viewer,{getTileset=()=>null,clock=globalThis,now=()=>performance.now(),documentRef=globalThis.document,settleFrames=3,intervalMs=180}={}){
  if(!viewer?.scene?.postRender?.addEventListener)return()=>{};
  let frames=settleFrames,lastFrame=now();
  const request=()=>viewer.scene.requestRender?.();
  const arm=()=>{frames=Math.max(frames,settleFrames);request();};
  const busy=()=>{const tile=getTileset();return frames>0||(tile&&tile.show!==false&&tile.tilesLoaded===false)||(viewer.scene.globe?.show&&viewer.scene.globe.tilesLoaded===false);};
  const removeRender=viewer.scene.postRender.addEventListener(()=>{lastFrame=now();if(frames>0){frames--;request();}});
  const removeEnd=viewer.camera?.moveEnd?.addEventListener?.(arm);
  const removeChanged=viewer.camera?.changed?.addEventListener?.(arm);
  const timer=clock.setInterval(()=>{if(viewer.isDestroyed?.()||documentRef?.hidden||!busy())return;if(now()-lastFrame>=intervalMs)request();},intervalMs);
  return()=>{clock.clearInterval(timer);removeRender();removeEnd?.();removeChanged?.();};
}
