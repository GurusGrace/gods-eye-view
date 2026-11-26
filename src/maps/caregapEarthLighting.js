import * as Cesium from 'cesium';
const NIGHT_URL=new URL('./assets/earth-night-4k.jpg',import.meta.url).href;

// This global texture is an orbital appearance asset, not street imagery.
// Fade it away before its coarse pixels can cover detailed provider tiles.
export function nightLightOpacity(height){
  if(!Number.isFinite(height))return 0;
  const t=Math.max(0,Math.min(1,(height-120_000)/880_000));
  return .8*t*t*(3-2*t);
}

/** Static surface appearance; never evidence of current power or facility activity. */
export function installCaregapEarthLighting(viewer,controller){
  let layer=null,loading=false,failed=false,dead=false;
  const wanted=()=>controller?.getActiveId?.()==='caregap-earth';
  const updateAppearance=()=>{
    if(!layer||dead)return;
    const alpha=nightLightOpacity(viewer.camera?.positionCartographic?.height);
    if(Math.abs(layer.alpha-alpha)>.001)layer.alpha=alpha;
    layer.show=wanted()&&alpha>0;
  };
  const sync=()=>{
    if(dead)return;
    if(layer){updateAppearance();viewer.scene.requestRender?.();return;}
    if(!wanted()||loading||failed)return;
    loading=true;
    Cesium.SingleTileImageryProvider.fromUrl(NIGHT_URL,{
      rectangle:Cesium.Rectangle.MAX_VALUE,
      credit:'Solar System Scope / INOVE · CC BY 4.0 · static night-light appearance',
    }).then(provider=>{
      if(dead)return;
      layer=new Cesium.ImageryLayer(provider,{show:wanted(),alpha:.8,dayAlpha:0,nightAlpha:1,colorToAlpha:Cesium.Color.BLACK,colorToAlphaThreshold:.08});
      viewer.imageryLayers.add(layer,Math.min(1,viewer.imageryLayers.length));
      updateAppearance();
      viewer.scene.requestRender?.();
    }).catch(()=>{failed=true;console.warn('[CareGap Earth] Night-light appearance unavailable; satellite imagery retained.');}).finally(()=>loading=false);
  };
  const unsubscribe=controller?.subscribe?.(sync);sync();
  const removeFrame=viewer.scene.preRender.addEventListener(updateAppearance);
  return()=>{dead=true;unsubscribe?.();removeFrame?.();if(layer)viewer.imageryLayers.remove(layer,true);};
}
