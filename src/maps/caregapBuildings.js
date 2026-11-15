import * as Cesium from 'cesium';

/** Visual OSM building geometry, loaded only for close views and an existing ion token. */
export function installCaregapBuildings(viewer, controller, {token=controller?.cesiumToken, createTileset}={}) {
  token=String(token||'').trim();
  if(!token)return()=>{};
  const scene=viewer.scene;
  const create=createTileset|| (async()=>{
    const resource=await Cesium.IonResource.fromAssetId(96188,{accessToken:token});
    return Cesium.Cesium3DTileset.fromUrl(resource,{show:false,cacheBytes:128*1024*1024,maximumCacheOverflowBytes:64*1024*1024});
  });
  let tileset=null,loading=false,failed=false,dead=false;
  const mark=value=>{if(scene.canvas?.dataset)scene.canvas.dataset.caregapBuildings=value;};
  // Google Photorealistic 3D Tiles already carry real building geometry wherever
  // Google has scanned. Untextured OSM boxes laid over photogrammetry make those
  // cities look worse, so the extruded fill stays on the flat-imagery stack only.
  const wanted=()=>controller?.getActiveId?.()==='caregap-earth'&&scene.mode===Cesium.SceneMode.SCENE3D&&viewer.camera.positionCartographic?.height<100000;
  const load=async()=>{
    if(dead||loading||tileset||failed)return;
    loading=true;mark('loading');
    try{
      const result=await create();
      if(dead){result.destroy?.();return;}
      result.show=wanted();tileset=scene.primitives.add(result);
      result.tileLoadProgressEvent?.addEventListener?.(()=>scene.requestRender?.());
      mark('available');scene.requestRender?.();
    }catch{failed=true;mark('unavailable');console.warn('[CareGap Earth] OSM buildings unavailable; terrain remains active.');}
    finally{loading=false;}
  };
  const sync=()=>{
    if(dead)return;
    const show=wanted();
    if(show&&!tileset)load();
    if(tileset&&tileset.show!==show){tileset.show=show;scene.requestRender?.();}
  };
  const remove=scene.preRender.addEventListener(sync);
  const unsubscribe=controller?.subscribe?.(sync);
  sync();
  return()=>{dead=true;remove?.();unsubscribe?.();if(tileset&&!tileset.isDestroyed?.()){if(!scene.primitives.remove(tileset))tileset.destroy?.();}if(scene.canvas?.dataset)delete scene.canvas.dataset.caregapBuildings;};
}
